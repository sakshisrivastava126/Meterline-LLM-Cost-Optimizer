import { describe, expect, it } from "vitest";
import { providerSchema, workloadLineSchemaFor } from "@/engine/schema";
import type { ModelTierLevel, WorkloadLine } from "@/engine/types";
import { getModel, getModelsByProvider, MODELS, PROVIDERS_WITHOUT_MID } from "./pricing";

const PROVIDERS = providerSchema.options;

/** True if `s` is "YYYY-MM-DD" and a real calendar date (rejects 2026-02-30). */
const isIsoDate = (s: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

/** Every price-like number on a model, including long-context rates, with a label for failure messages. */
const pricesOf = (m: (typeof MODELS)[number]): [string, number | null | undefined][] => [
  ["input", m.inputPerMTok],
  ["output", m.outputPerMTok],
  ["cacheWrite", m.cacheWritePerMTok],
  ["cacheRead", m.cacheReadPerMTok],
  ["cacheStorage", m.cacheStoragePerMTokHour],
  ["longInput", m.longContext?.inputPerMTok],
  ["longOutput", m.longContext?.outputPerMTok],
  ["longCacheRead", m.longContext?.cacheReadPerMTok],
  ["offPeakInput", m.offPeak?.inputPerMTok],
  ["offPeakOutput", m.offPeak?.outputPerMTok],
  ["offPeakCacheRead", m.offPeak?.cacheReadPerMTok],
];

describe("pricing catalog", () => {
  it("has exactly one flagship, one mid and one small model per provider (no mid where documented)", () => {
    for (const provider of PROVIDERS) {
      const tiers = getModelsByProvider(provider).map((m) => m.tierLevel);
      const count = (tier: ModelTierLevel) => tiers.filter((t) => t === tier).length;
      const expectedMid = PROVIDERS_WITHOUT_MID.includes(provider) ? 0 : 1;
      expect({
        provider,
        flagship: count("flagship"),
        mid: count("mid"),
        small: count("small"),
      }).toEqual({
        provider,
        flagship: 1,
        mid: expectedMid,
        small: 1,
      });
    }
  });

  it("has unique model ids", () => {
    const ids = MODELS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every model an https source URL and a valid checked date", () => {
    for (const m of MODELS) {
      expect(new URL(m.sourceUrl).protocol, m.id).toBe("https:");
      expect(isIsoDate(m.checkedOn), `${m.id} checkedOn=${m.checkedOn}`).toBe(true);
    }
  });

  it("has only positive, finite prices", () => {
    for (const m of MODELS) {
      for (const [label, value] of pricesOf(m)) {
        if (value === null || value === undefined) continue;
        expect(Number.isFinite(value) && value > 0, `${m.id} ${label}=${value}`).toBe(true);
      }
    }
  });

  it("prices cache reads below standard input", () => {
    for (const m of MODELS) {
      if (m.cacheReadPerMTok !== null) {
        expect(m.cacheReadPerMTok, m.id).toBeLessThan(m.inputPerMTok);
      }
      if (m.longContext && m.longContext.cacheReadPerMTok !== null) {
        expect(m.longContext.cacheReadPerMTok, m.id).toBeLessThan(m.longContext.inputPerMTok);
      }
    }
  });

  it("keeps batch discounts in (0, 1)", () => {
    for (const m of MODELS) {
      if (m.batchDiscount === null) continue;
      expect(m.batchDiscount, m.id).toBeGreaterThan(0);
      expect(m.batchDiscount, m.id).toBeLessThan(1);
    }
  });

  it("only lists a field as unverified when its value is null", () => {
    // An unverified field holding a number would mean a guessed value slipped in.
    for (const m of MODELS) {
      for (const field of m.unverified ?? []) {
        expect(m[field], `${m.id}.${field}`).toBeNull();
      }
    }
  });

  it("prices every off-peak rate below its peak rate", () => {
    const withOffPeak = MODELS.flatMap((m) => (m.offPeak ? [{ m, off: m.offPeak }] : []));
    expect(withOffPeak.length).toBeGreaterThan(0); // guard: the test must actually check something
    for (const { m, off } of withOffPeak) {
      expect(off.inputPerMTok, `${m.id} input`).toBeLessThan(m.inputPerMTok);
      expect(off.outputPerMTok, `${m.id} output`).toBeLessThan(m.outputPerMTok);
      if (off.cacheReadPerMTok !== null) {
        // An off-peak cache price only makes sense if there is a peak one to compare with.
        expect(m.cacheReadPerMTok, `${m.id} peak cacheRead`).not.toBeNull();
        expect(off.cacheReadPerMTok, `${m.id} cacheRead`).toBeLessThan(m.cacheReadPerMTok ?? 0);
      }
    }
  });

  it("only marks batch as non-stacking on models that have a batch discount", () => {
    const nonStacking = MODELS.filter((m) => m.batchStacksWithCache === false);
    expect(nonStacking.length).toBeGreaterThan(0); // guard: the test must actually check something
    for (const m of nonStacking) {
      expect(m.batchDiscount, m.id).not.toBeNull();
    }
  });

  it("puts long-context rates above standard rates", () => {
    for (const m of MODELS) {
      if (!m.longContext) continue;
      expect(m.longContext.inputPerMTok, m.id).toBeGreaterThan(m.inputPerMTok);
      expect(m.longContext.outputPerMTok, m.id).toBeGreaterThan(m.outputPerMTok);
    }
  });
});

describe("lookup helpers", () => {
  it("getModel returns the matching model, and undefined for an unknown id", () => {
    expect(getModel("claude-haiku-5-5")?.provider).toBe("anthropic");
    expect(getModel("not-a-model")).toBeUndefined();
  });

  it("getModelsByProvider returns only that provider's models", () => {
    const google = getModelsByProvider("google");
    expect(google.length).toBeGreaterThan(0);
    expect(google.every((m) => m.provider === "google")).toBe(true);
  });
});

describe("workloadLineSchemaFor(MODELS)", () => {
  const schema = workloadLineSchemaFor(MODELS);
  const line: WorkloadLine = {
    id: "line-1",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 300,
    taskType: "chat",
    quality: "good_enough",
    repeatedPrefixShare: 0.6,
    deferrableShare: 0,
  };

  it("accepts a model that belongs to the line's provider", () => {
    expect(schema.safeParse(line).success).toBe(true);
  });

  it("rejects a real model under the wrong provider, flagging modelId", () => {
    const result = schema.safeParse({ ...line, modelId: "claude-sonnet-5-5" });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path.join("."))).toEqual(["modelId"]);
  });
});
