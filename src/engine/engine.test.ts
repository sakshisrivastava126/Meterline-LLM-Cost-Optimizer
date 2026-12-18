import { describe, expect, it } from "vitest";
import { baseMonthlyCost, calculateReport } from "./engine";
import { formatUsd } from "./format";
import type {
  EngineAssumptions,
  EngineContext,
  LeverName,
  LineReport,
  ModelPrice,
  QualityRequirement,
  TaskType,
  WorkloadLine,
} from "./types";

/*
 * Fixture catalog with round, made-up prices (USD per 1M tokens) so the expected numbers can be
 * worked out by hand and the tests don't change when real prices do.
 */
const fixture = (m: Omit<ModelPrice, "sourceUrl" | "checkedOn">): ModelPrice => ({
  ...m,
  sourceUrl: "https://example.test/pricing",
  checkedOn: "2026-12-17",
});

const BIG = fixture({
  id: "o-big",
  provider: "openai",
  displayName: "Big",
  tierLevel: "flagship",
  inputPerMTok: 10,
  outputPerMTok: 30,
  cacheWritePerMTok: 12.5,
  cacheReadPerMTok: 1,
  batchDiscount: 0.5,
});
const MID = fixture({
  id: "o-mid",
  provider: "openai",
  displayName: "Mid",
  tierLevel: "mid",
  inputPerMTok: 2,
  outputPerMTok: 6,
  cacheWritePerMTok: 2.5,
  cacheReadPerMTok: 0.2,
  batchDiscount: 0.5,
});
const SMALL = fixture({
  id: "o-small",
  provider: "openai",
  displayName: "Small",
  tierLevel: "small",
  inputPerMTok: 0.5,
  outputPerMTok: 1.5,
  cacheWritePerMTok: 0.625,
  cacheReadPerMTok: 0.05,
  batchDiscount: 0.5,
});
/** Cheaper than everything, but never listed as eligible. */
const BARGAIN = fixture({
  id: "a-bargain",
  provider: "anthropic",
  displayName: "Bargain",
  tierLevel: "small",
  inputPerMTok: 0.01,
  outputPerMTok: 0.01,
  cacheWritePerMTok: null,
  cacheReadPerMTok: null,
  batchDiscount: null,
});
const GEM = fixture({
  id: "g-gem",
  provider: "google",
  displayName: "Gem",
  tierLevel: "mid",
  inputPerMTok: 1,
  outputPerMTok: 2,
  cacheWritePerMTok: null,
  cacheReadPerMTok: 0.1,
  batchDiscount: 0.5,
});
const GROQ = fixture({
  id: "q-groq",
  provider: "groq",
  displayName: "Groq Model",
  tierLevel: "flagship",
  inputPerMTok: 1,
  outputPerMTok: 2,
  cacheWritePerMTok: null,
  cacheReadPerMTok: 0.5,
  batchDiscount: 0.5,
  batchStacksWithCache: false,
});
const DEEP = fixture({
  id: "d-deep",
  provider: "deepseek",
  displayName: "Deep",
  tierLevel: "flagship",
  inputPerMTok: 2,
  outputPerMTok: 4,
  cacheWritePerMTok: null,
  cacheReadPerMTok: 0.2,
  batchDiscount: null,
  offPeak: { inputPerMTok: 1, outputPerMTok: 2, cacheReadPerMTok: 0.1 },
});
const LONG = fixture({
  id: "o-long",
  provider: "openai",
  displayName: "Long",
  tierLevel: "mid",
  inputPerMTok: 1,
  outputPerMTok: 2,
  cacheWritePerMTok: 1.25,
  cacheReadPerMTok: 0.1,
  batchDiscount: 0.5,
  longContext: { aboveInputTokens: 1000, inputPerMTok: 2, outputPerMTok: 4, cacheReadPerMTok: 0.2 },
});

/** Same prices as SMALL, but from another provider and earlier in the catalog (tie-break tests). */
const TWIN = fixture({
  id: "a-twin",
  provider: "anthropic",
  displayName: "Twin",
  tierLevel: "small",
  inputPerMTok: 0.5,
  outputPerMTok: 1.5,
  cacheWritePerMTok: null,
  cacheReadPerMTok: null,
  batchDiscount: null,
});

const CATALOG = [TWIN, BIG, MID, SMALL, BARGAIN, GEM, GROQ, DEEP, LONG];

/** Test assumptions: round numbers, independent of DEFAULT_ASSUMPTIONS. */
const ASSUMPTIONS: EngineAssumptions = {
  committedDiscount: 0.2,
  routingEasyShare: {
    chat: 0.3,
    classification_extraction: 0.3,
    summarisation: 0.3,
    rag_qa: 0.3,
    code_generation: 0.3,
    agentic: 0.3,
  },
  deepseekPeakShare: 0.25,
  // 60 minutes → 43,200 / 60 = 720 cache windows (writes) per month.
  cacheTtlMinutes: { openai: 60, anthropic: 60, google: 60, mistral: 60, deepseek: 60, groq: 60 },
  minCacheablePrefixTokens: {
    openai: 0,
    anthropic: 0,
    google: 4096,
    mistral: 0,
    deepseek: 0,
    groq: 0,
  },
  batchStacksWithCacheDefault: true,
  minMeaningfulSavingsUsd: 50,
  highSavingsUsd: 1000,
};

type Eligibility = Partial<Record<QualityRequirement, readonly string[]>>;

const ctxWith = (eligible: Eligibility = {}, overrides: Partial<EngineAssumptions> = {}) =>
  ({
    catalog: CATALOG,
    eligibleModels: (_task: TaskType, quality: QualityRequirement) => eligible[quality] ?? [],
    assumptions: { ...ASSUMPTIONS, ...overrides },
  }) satisfies EngineContext;

const line = (over: Partial<WorkloadLine> = {}): WorkloadLine => ({
  id: "line-1",
  provider: "openai",
  modelId: "o-mid",
  requestsPerMonth: 100_000,
  avgInputTokens: 1000,
  avgOutputTokens: 200,
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixShare: 0,
  deferrableShare: 0,
  ...over,
});

const lever = (l: LineReport, name: LeverName) => {
  const found = l.levers.find((r) => r.lever === name);
  if (!found) throw new Error(`missing lever ${name}`);
  return found;
};

const only = (report: { lines: readonly LineReport[] }) => {
  const first = report.lines[0];
  if (!first) throw new Error("no lines");
  return first;
};

describe("calculateReport", () => {
  it("base cost matches a hand-calculated example", () => {
    // Mid: $2 in / $6 out per 1M. Per request: 1000 × 2 + 200 × 6 = 3,200 token-dollars per 1M,
    // so 100,000 requests × 3,200 / 1,000,000 = $320.00 a month.
    const l = only(calculateReport([line()], ctxWith({}, { committedDiscount: 0 })));
    expect(l.currentMonthly).toBeCloseTo(320, 10);
    expect(l.optimisedMonthly).toBeCloseTo(320, 10);
    // With the 20% committed discount: 320 × 0.8 = $256.00.
    expect(only(calculateReport([line()], ctxWith())).optimisedMonthly).toBeCloseTo(256, 10);
  });

  it("downgrade picks the cheapest ELIGIBLE model, ignoring a cheaper ineligible one", () => {
    const l = only(
      calculateReport(
        [line({ modelId: "o-big" })],
        ctxWith({ good_enough: ["o-big", "o-mid", "o-small"] }),
      ),
    );
    expect(l.recommendedModel.id).toBe("o-small"); // Not "a-bargain", which is cheaper but ineligible.
    // Big = 100k × (1000×10 + 200×30)/1M = $1,600; Small = 100k × (1000×0.5 + 200×1.5)/1M = $80.
    expect(lever(l, "downgrade").savings).toBeCloseTo(1600 - 80, 10);
    expect(l.options.map((o) => o.id)).toEqual(["o-small", "o-mid", "o-big"]);
    expect(l.options[0]?.monthlyCost).toBeCloseTo(80, 10);
  });

  it("does not downgrade when the current model is already the cheapest eligible", () => {
    const l = only(
      calculateReport(
        [line({ modelId: "o-small" })],
        ctxWith({ good_enough: ["o-mid", "o-small"] }),
      ),
    );
    expect(l.recommendedModel.id).toBe("o-small");
    expect(lever(l, "downgrade").savings).toBe(0);
    expect(lever(l, "downgrade").reason).toMatch(/already the cheapest/);
  });

  it("never double counts: lever savings add up to current − optimised, to the cent", () => {
    const lines = [
      // Downgrade + caching + batch + committed.
      line({ id: "a", modelId: "o-big", repeatedPrefixShare: 0.6, deferrableShare: 0.3 }),
      // Routing (frontier keeps Big, easy share goes to Small) + caching + batch + committed.
      line({
        id: "b",
        modelId: "o-big",
        quality: "frontier",
        repeatedPrefixShare: 0.5,
        deferrableShare: 0.5,
      }),
      // Groq: caching + non-stacking batch + committed.
      line({
        id: "c",
        provider: "groq",
        modelId: "q-groq",
        repeatedPrefixShare: 0.5,
        deferrableShare: 0.4,
      }),
      // Off-peak blended model, caching, no batch.
      line({ id: "d", provider: "deepseek", modelId: "d-deep", repeatedPrefixShare: 0.4 }),
    ];
    const report = calculateReport(
      lines,
      ctxWith({ good_enough: ["o-big", "o-small"], frontier: ["o-big"], cheapest: ["o-small"] }),
    );
    for (const l of report.lines) {
      const sum = l.levers.reduce((s, r) => s + r.savings, 0);
      expect(Math.abs(sum - (l.currentMonthly - l.optimisedMonthly))).toBeLessThan(0.005);
      for (const r of l.levers) expect(r.savings).toBeGreaterThanOrEqual(0);
    }
    const byLever = Object.values(report.totals.savingsByLever).reduce((s, v) => s + v, 0);
    const {
      currentMonthly,
      optimisedMonthly,
      selfServeMonthlySavings,
      committedMonthlySavings,
      monthlySavings,
      annualSavings,
      selfServeAnnualSavings,
    } = report.totals;
    expect(Math.abs(byLever - (currentMonthly - optimisedMonthly))).toBeLessThan(0.005);
    expect(
      Math.abs(
        selfServeMonthlySavings + committedMonthlySavings - (currentMonthly - optimisedMonthly),
      ),
    ).toBeLessThan(0.005);
    expect(committedMonthlySavings).toBeCloseTo(report.totals.savingsByLever.committed, 10);
    expect(monthlySavings).toBeCloseTo(currentMonthly - optimisedMonthly, 10);
    expect(annualSavings).toBeCloseTo(monthlySavings * 12, 10);
    // The yearly figure shown to users leaves out the committed discount.
    expect(selfServeAnnualSavings).toBeCloseTo(selfServeMonthlySavings * 12, 10);
    expect(selfServeAnnualSavings).toBeLessThan(annualSavings);
    // Each lever fired somewhere, so the test really exercises all five.
    for (const v of Object.values(report.totals.savingsByLever)) expect(v).toBeGreaterThan(0);
  });

  it("applies caching to the recommended model, not the replaced one", () => {
    const l = only(
      calculateReport(
        [
          line({
            modelId: "o-big",
            avgInputTokens: 2000,
            avgOutputTokens: 100,
            repeatedPrefixShare: 0.5,
          }),
        ],
        ctxWith({ good_enough: ["o-small"] }),
      ),
    );
    expect(l.recommendedModel.id).toBe("o-small");
    // After downgrade, on Small: 100k × (2000×0.5 + 100×1.5)/1M = $115.
    // Caching on Small: prefix 1,000 tokens, 720 writes, 99,280 reads.
    //   writes 720 × 1000 × 0.625   =    450,000
    //   reads  99,280 × 1000 × 0.05 =  4,964,000
    //   rest   100,000 × (1000×0.5 + 100×1.5) = 65,000,000
    //   total 70,414,000 / 1M = $70.414 → savings $44.586.
    // (With Big's rates the savings would be about $892, so this proves Small's rates were used.)
    const caching = lever(l, "caching");
    expect(caching.costBefore).toBeCloseTo(115, 10);
    expect(caching.costAfter).toBeCloseTo(70.414, 10);
    expect(caching.savings).toBeCloseTo(44.586, 10);
  });

  it("skips routing when the line was downgraded, and routes when it wasn't", () => {
    const eligible = { good_enough: ["o-small"], frontier: ["o-big"], cheapest: ["o-small"] };
    const downgraded = only(calculateReport([line({ modelId: "o-big" })], ctxWith(eligible)));
    expect(lever(downgraded, "downgrade").savings).toBeGreaterThan(0);
    expect(lever(downgraded, "routing").savings).toBe(0);
    expect(lever(downgraded, "routing").reason).toMatch(/double-count/);
    expect(downgraded.routedTo).toBeUndefined();

    // Frontier quality keeps Big, but 30% of easy requests can go to Small.
    // Big $1,600 → 70% × 1,600 + 30% × 80 = 1,120 + 24 = $1,144; savings $456.
    const routed = only(
      calculateReport([line({ modelId: "o-big", quality: "frontier" })], ctxWith(eligible)),
    );
    expect(routed.recommendedModel.id).toBe("o-big");
    expect(routed.routedTo).toMatchObject({ id: "o-small", share: 0.3 });
    expect(lever(routed, "routing").savings).toBeCloseTo(456, 10);
    expect(lever(routed, "routing").reason).toBe(
      "Routed 30% of easy chat requests to Small; the rest stays on Big.",
    );
  });

  it("gives no caching savings when the prefix is below the provider minimum", () => {
    // Prefix 5,000 × 0.5 = 2,500 tokens < Google's 4,096 minimum.
    const l = only(
      calculateReport(
        [
          line({
            provider: "google",
            modelId: "g-gem",
            avgInputTokens: 5000,
            repeatedPrefixShare: 0.5,
          }),
        ],
        ctxWith(),
      ),
    );
    expect(lever(l, "caching").savings).toBe(0);
    expect(lever(l, "caching").reason).toMatch(/4,096-token caching minimum/);
  });

  it("bills batched requests at the batch rate on the UNCACHED price when batch doesn't stack", () => {
    // Groq Model: $1 in / $2 out, cached read $0.50, no write price (writes billed as input).
    // 10,000 requests × (1000 in, 100 out), prefix 500 tokens, 40% deferrable, 720 writes/month.
    // Uncached per request: (1000×1 + 100×2)/1M = $0.0012.
    // Caching (all 10,000): writes 720×500×1 + reads 9,280×500×0.5 + 10,000×(500×1 + 100×2)
    //   = 360,000 + 2,320,000 + 7,000,000 = $9.68.
    // Batch, not stacking: 4,000 batched at 0.5 × $0.0012 = $2.40; the 6,000 interactive stay
    //   cached: 360,000 + 5,280×250 + 6,000×700 = 360,000 + 1,320,000 + 4,200,000 = $5.88.
    //   Total $8.28 (stacking would have given 9.68 × (1 − 0.4×0.5) = $7.744).
    const l = only(
      calculateReport(
        [
          line({
            provider: "groq",
            modelId: "q-groq",
            requestsPerMonth: 10_000,
            avgOutputTokens: 100,
            repeatedPrefixShare: 0.5,
            deferrableShare: 0.4,
          }),
        ],
        ctxWith(),
      ),
    );
    expect(lever(l, "caching").costAfter).toBeCloseTo(9.68, 10);
    expect(lever(l, "batch").costAfter).toBeCloseTo(8.28, 10);
    expect(lever(l, "batch").reason).toMatch(/lose the caching discount/);
  });

  it("uses the blended peak/off-peak rate for models with off-peak pricing", () => {
    // Peak share 0.25: input 0.25×2 + 0.75×1 = $1.25, output 0.25×4 + 0.75×2 = $2.50.
    // 1,000 requests × (1000×1.25 + 1000×2.5)/1M = $3.75 (pure peak would be $6.00).
    const l = line({
      provider: "deepseek",
      modelId: "d-deep",
      requestsPerMonth: 1000,
      avgOutputTokens: 1000,
    });
    expect(baseMonthlyCost(l, DEEP, ASSUMPTIONS)).toBeCloseTo(3.75, 10);
    expect(only(calculateReport([l], ctxWith())).currentMonthly).toBeCloseTo(3.75, 10);
  });

  it("switches to long-context rates above the threshold", () => {
    const at = line({
      modelId: "o-long",
      requestsPerMonth: 1000,
      avgInputTokens: 1000,
      avgOutputTokens: 100,
    });
    const above = { ...at, avgInputTokens: 2000 };
    // At the threshold (not above): 1,000 × (1000×1 + 100×2)/1M = $1.20.
    expect(baseMonthlyCost(at, LONG, ASSUMPTIONS)).toBeCloseTo(1.2, 10);
    // Above: 1,000 × (2000×2 + 100×4)/1M = $4.40.
    expect(baseMonthlyCost(above, LONG, ASSUMPTIONS)).toBeCloseTo(4.4, 10);
  });

  it("sets alreadyEfficient and highSavings from self-serve savings at the right totals", () => {
    // Downgrade Mid → Small is the only self-serve lever. Per request: Mid (1000×2 + 200×6)/1M =
    // $0.0032, Small (1000×0.5 + 200×1.5)/1M = $0.0008, so self-serve savings = requests × $0.0024.
    // The 20% committed discount also applies but must not count towards either flag.
    const withRequests = (requestsPerMonth: number) => {
      const report = calculateReport(
        [line({ requestsPerMonth })],
        ctxWith({ good_enough: ["o-small"] }),
      );
      return { ...report.flags, selfServe: report.totals.selfServeMonthlySavings };
    };
    // 20,000 → $48 self-serve < $50: already efficient (total incl. committed would be $51.20).
    expect(withRequests(20_000)).toMatchObject({ alreadyEfficient: true, highSavings: false });
    expect(withRequests(20_000).selfServe).toBeCloseTo(48, 10);
    // 25,000 → $60: neither flag.
    expect(withRequests(25_000)).toMatchObject({ alreadyEfficient: false, highSavings: false });
    // 400,000 → $960: not high yet (total incl. committed would be $1,024).
    expect(withRequests(400_000)).toMatchObject({ alreadyEfficient: false, highSavings: false });
    // 500,000 → $1,200 > $1,000: high savings.
    expect(withRequests(500_000)).toMatchObject({ alreadyEfficient: false, highSavings: true });
  });

  it("flags a large workload with no self-serve savings as already efficient", () => {
    // Small is already the cheapest eligible model, no repeated prefix, nothing deferrable.
    // 1,000,000 × $0.0008 = $800/month; only the committed lever saves: 20% = $160 > $50.
    const report = calculateReport(
      [line({ modelId: "o-small", requestsPerMonth: 1_000_000 })],
      ctxWith({ good_enough: ["o-mid", "o-small"] }),
    );
    expect(report.totals.selfServeMonthlySavings).toBe(0);
    expect(report.totals.committedMonthlySavings).toBeCloseTo(160, 10);
    expect(report.totals.monthlySavings).toBeCloseTo(160, 10);
    expect(report.flags).toEqual({ alreadyEfficient: true, highSavings: false });
  });

  it("returns the five levers in order and the assumptions it used", () => {
    const report = calculateReport([line()], ctxWith());
    expect(only(report).levers.map((r) => r.lever)).toEqual([
      "downgrade",
      "routing",
      "caching",
      "batch",
      "committed",
    ]);
    expect(report.assumptions.committedDiscount).toBe(0.2);
  });

  it("breaks a cost tie in favour of the current provider, even if it comes later in the catalog", () => {
    // Twin (Anthropic) and Small (OpenAI) cost exactly the same; the line is on OpenAI's Big.
    const l = only(
      calculateReport(
        [line({ modelId: "o-big" })],
        ctxWith({ good_enough: ["a-twin", "o-small"] }),
      ),
    );
    expect(l.recommendedModel.id).toBe("o-small");
    expect(l.providerSwitch).toBe(false);
    expect(l.options.map((o) => o.id)).toEqual(["o-small", "a-twin"]);
  });

  it("breaks a same-provider cost tie by the higher quality tier", () => {
    // Line on Groq, so neither twin is the current provider: the higher tier decides.
    const ctx = {
      ...ctxWith({ good_enough: ["a-twin", "o-small"] }),
      tierInfo: (id: string) =>
        id === "o-small" ? { tier: "frontier" as const } : { tier: "strong" as const },
    };
    const l = only(calculateReport([line({ provider: "groq", modelId: "q-groq" })], ctx));
    expect(l.options[0]?.id).toBe("o-small");
  });

  it("flags a provider switch on the line and the options, not in the reason text", () => {
    const ctx = {
      ...ctxWith({ good_enough: ["o-small", "d-deep"] }),
      tierInfo: (id: string) =>
        id === "d-deep"
          ? { tier: "strong" as const, evidence: "Example board: #3 of 50" }
          : { tier: "strong" as const },
    };
    // Gem (Google) → Small (OpenAI) is the cheapest eligible.
    const l = only(calculateReport([line({ provider: "google", modelId: "g-gem" })], ctx));
    expect(l.recommendedModel.id).toBe("o-small");
    expect(l.providerSwitch).toBe(true);
    // The UI shows its own provider-switch note, so the reason doesn't say it a second time.
    expect(lever(l, "downgrade").reason).not.toMatch(/Switches from|API key/);
    const small = l.options.find((o) => o.id === "o-small");
    const deep = l.options.find((o) => o.id === "d-deep");
    expect(small?.providerSwitch).toBe(true);
    expect(small?.tradeOff).toBe("Different provider (OpenAI), same tier for chat.");
    expect(deep?.tradeOff).toBe(
      "Different provider (DeepSeek), same tier for chat; independent evidence: Example board: #3 of 50. Hosted in China; check data-residency requirements.",
    );
  });

  it("does not flag a same-provider downgrade as a switch", () => {
    const l = only(
      calculateReport([line({ modelId: "o-big" })], ctxWith({ good_enough: ["o-small"] })),
    );
    expect(l.providerSwitch).toBe(false);
    expect(lever(l, "downgrade").reason).not.toContain("Switches from");
    expect(l.options[0]).toMatchObject({ providerSwitch: false, tradeOff: "Same provider." });
  });

  it("throws on a model that isn't in the catalog", () => {
    expect(() => calculateReport([line({ modelId: "nope" })], ctxWith())).toThrow(/Unknown model/);
  });
});

describe("formatUsd", () => {
  it("rounds to cents only for display", () => {
    expect(formatUsd(1234.5)).toBe("$1,234.50");
    expect(formatUsd(70.414)).toBe("$70.41");
    expect(formatUsd(-0.000001)).toBe("$0.00");
  });
});
