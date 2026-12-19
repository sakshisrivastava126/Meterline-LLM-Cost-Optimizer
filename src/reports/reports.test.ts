import { describe, expect, it } from "vitest";
import { MODELS } from "@/data/pricing";
import { DEFAULT_ASSUMPTIONS } from "@/engine/assumptions";
import { defaultContext } from "@/engine/defaultContext";
import { calculateReport } from "@/engine/engine";
import type { Report, WorkloadLine } from "@/engine/types";
import type { RateLimiter } from "@/intake/limits";
import { handleSaveReport, MAX_BODY_BYTES, type SaveReportDeps } from "./handle";
import { isReportId, newReportId, REPORT_ID_LENGTH } from "./id";
import { ogText } from "./og";
import { shareLinks } from "./share";
import type { NewReport, ReportStore } from "./store";

const sol = MODELS.find((m) => m.id === "gpt-6.2-sol");
if (!sol) throw new Error("fixture model missing from pricing data");

const line = (overrides: Partial<WorkloadLine> = {}): WorkloadLine => ({
  id: "client-id-1",
  provider: sol.provider,
  modelId: sol.id,
  requestsPerMonth: 150_000,
  avgInputTokens: 1200,
  avgOutputTokens: 40,
  taskType: "classification_extraction",
  quality: "cheapest",
  repeatedPrefixShare: 0.5,
  deferrableShare: 1,
  ...overrides,
});

function fakeStore(results: ("ok" | "duplicate_id")[] = ["ok"]) {
  const inserted: NewReport[] = [];
  const store: ReportStore = {
    async insert(r) {
      inserted.push(r);
      return results.shift() ?? "ok";
    },
  };
  return { store, inserted };
}

const allowAll: RateLimiter = { allow: async () => true };
const denyAll: RateLimiter = { allow: async () => false };

function deps(overrides: Partial<SaveReportDeps> = {}): SaveReportDeps {
  let n = 0;
  return {
    store: fakeStore().store,
    limiter: allowAll,
    ctx: defaultContext,
    newId: () => `testid${String(++n).padStart(6, "0")}`,
    engineVersion: "engine-test",
    pricingCheckedOn: "2026-12-16",
    siteUrl: "https://example.test",
    log: () => {},
    ...overrides,
  };
}

const post = (body: unknown) =>
  new Request("https://example.test/api/reports", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("POST /api/reports", () => {
  it("saves valid lines and returns the id and public URL", async () => {
    const { store, inserted } = fakeStore();
    const res = await handleSaveReport(post({ lines: [line()] }), deps({ store }));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      ok: true,
      id: "testid000001",
      url: "https://example.test/r/testid000001",
    });
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      id: "testid000001",
      engineVersion: "engine-test",
      pricingCheckedOn: "2026-12-16",
      promptVersion: null,
    });
  });

  it("rejects invalid lines", async () => {
    const { store, inserted } = fakeStore();
    for (const body of [
      { lines: [] },
      { lines: [line({ requestsPerMonth: -1 })] },
      { lines: [line({ modelId: "not-a-model" })] },
      { text: "no lines" },
      "not json",
    ]) {
      const res = await handleSaveReport(post(body), deps({ store }));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ ok: false, reason: "invalid_input" });
    }
    expect(inserted).toHaveLength(0);
  });

  it("rejects an oversize body", async () => {
    const { store, inserted } = fakeStore();
    const padding = "x".repeat(MAX_BODY_BYTES);
    const res = await handleSaveReport(post({ lines: [line()], padding }), deps({ store }));
    expect(await res.json()).toEqual({ ok: false, reason: "invalid_input" });
    expect(inserted).toHaveLength(0);
  });

  it("answers rate_limited when the per-IP limit is used up", async () => {
    const { store, inserted } = fakeStore();
    const res = await handleSaveReport(
      post({ lines: [line()] }),
      deps({ store, limiter: denyAll }),
    );
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ ok: false, reason: "rate_limited" });
    expect(inserted).toHaveLength(0);
  });

  it("fails closed when the store or limiter is unavailable", async () => {
    for (const d of [deps({ store: null }), deps({ limiter: null })]) {
      const res = await handleSaveReport(post({ lines: [line()] }), d);
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ ok: false, reason: "disabled" });
    }
  });

  it("stores the server-computed report, ignoring numbers and extra fields from the client", async () => {
    const { store, inserted } = fakeStore();
    const fake = { totals: { selfServeMonthlySavings: 9_999_999 } };
    const body = {
      lines: [{ ...line(), currentMonthly: 1, headline: "fake" }],
      report: fake,
      totals: fake.totals,
    };
    const res = await handleSaveReport(post(body), deps({ store }));
    expect(res.status).toBe(201);
    const expectedLines = [{ ...line(), id: "line-1" }];
    expect(inserted[0]?.lines).toEqual(expectedLines);
    expect(inserted[0]?.report).toEqual(calculateReport(expectedLines, defaultContext));
    expect(inserted[0]?.report.totals.selfServeMonthlySavings).not.toBe(9_999_999);
  });

  it("retries once with a new id if the first id is taken", async () => {
    const { store, inserted } = fakeStore(["duplicate_id", "ok"]);
    const res = await handleSaveReport(post({ lines: [line()] }), deps({ store }));
    expect(await res.json()).toMatchObject({ ok: true, id: "testid000002" });
    expect(inserted.map((r) => r.id)).toEqual(["testid000001", "testid000002"]);
  });
});

describe("newReportId", () => {
  it("is 12 URL-safe characters", () => {
    const id = newReportId();
    expect(id).toHaveLength(REPORT_ID_LENGTH);
    expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(encodeURIComponent(id)).toBe(id);
    expect(isReportId(id)).toBe(true);
  });

  it("has no collisions across 10,000 ids", () => {
    const ids = new Set(Array.from({ length: 10_000 }, newReportId));
    expect(ids.size).toBe(10_000);
    for (const id of ids) expect(isReportId(id)).toBe(true);
  });

  it("isReportId rejects malformed ids", () => {
    for (const bad of [undefined, "", "short", "has space 12", "../../etc/pw", "abcdefghijklm"]) {
      expect(isReportId(bad)).toBe(false);
    }
  });
});

describe("ogText", () => {
  const report = (selfServe: number, current: number, alreadyEfficient: boolean): Report => ({
    lines: [],
    totals: {
      currentMonthly: current,
      optimisedMonthly: current - selfServe,
      selfServeMonthlySavings: selfServe,
      committedMonthlySavings: 0,
      monthlySavings: selfServe,
      annualSavings: selfServe * 12,
      selfServeAnnualSavings: selfServe * 12,
      savingsByLever: { downgrade: selfServe, routing: 0, caching: 0, batch: 0, committed: 0 },
    },
    flags: { alreadyEfficient, highSavings: selfServe > 1000 },
    assumptions: DEFAULT_ASSUMPTIONS,
  });

  it("leads with the annual self-serve savings", () => {
    const text = ogText(report(2359.5, 2820, false));
    expect(text.headline).toBe("Could save $28,314/yr on LLM APIs");
    expect(text.detail).toBe("$2,820/mo → $461/mo");
    expect(text.title).toBe("Could save $28,314 a year on LLM APIs");
    expect(text.description).toContain("$28,314 a year");
  });

  it("says an efficient setup is efficient, with no savings figure", () => {
    const text = ogText(report(0.02, 0.1, true));
    expect(text.headline).toBe("This LLM setup is already efficient");
    expect(text.detail).toBe("$0.10/mo · savings under $50/mo");
    expect(`${text.headline} ${text.title} ${text.description}`).not.toMatch(/could save/i);
  });
});

describe("shareLinks", () => {
  it("builds plain X and LinkedIn intent URLs with the report URL encoded", () => {
    const links = shareLinks("https://example.test/r/abcDEF123_-x", "Could save $1,200 a year");
    const x = new URL(links.x);
    expect(x.origin + x.pathname).toBe("https://x.com/intent/tweet");
    expect(x.searchParams.get("url")).toBe("https://example.test/r/abcDEF123_-x");
    expect(x.searchParams.get("text")).toBe("Could save $1,200 a year");
    expect(new URL(links.linkedin).searchParams.get("url")).toBe(
      "https://example.test/r/abcDEF123_-x",
    );
  });
});
