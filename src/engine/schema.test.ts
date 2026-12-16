import { describe, expect, it } from "vitest";
import { MAX_WORKLOAD_LINES, workloadLineSchema, workloadSchema } from "./schema";
import type { WorkloadLine } from "./types";

/** A realistic valid line; each test overrides only the field it is about. */
const validLine: WorkloadLine = {
  id: "line-1",
  provider: "openai",
  modelId: "example-model-id", // placeholder: model ids are validated against pricing data, not by this schema
  requestsPerMonth: 40_000,
  avgInputTokens: 1_500,
  avgOutputTokens: 300,
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixShare: 0.6,
  deferrableShare: 0,
};

const withOverride = (override: Record<string, unknown>): unknown => ({
  ...validLine,
  ...override,
});

/** Returns the dotted paths of every validation issue, so tests assert *why* parsing failed. */
const issuePaths = (input: unknown): string[] => {
  const result = workloadLineSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
};

describe("workloadLineSchema", () => {
  it("accepts a valid line and returns it unchanged", () => {
    const result = workloadLineSchema.safeParse(validLine);
    expect(result.success).toBe(true);
    expect(result.data).toEqual(validLine);
  });

  it("rejects negative avgInputTokens", () => {
    expect(issuePaths(withOverride({ avgInputTokens: -1 }))).toEqual(["avgInputTokens"]);
  });

  it("rejects repeatedPrefixShare above 1", () => {
    expect(issuePaths(withOverride({ repeatedPrefixShare: 1.2 }))).toEqual(["repeatedPrefixShare"]);
  });

  it("rejects an unknown taskType", () => {
    expect(issuePaths(withOverride({ taskType: "translation" }))).toEqual(["taskType"]);
  });

  it("accepts shares at the inclusive bounds 0 and 1", () => {
    expect(issuePaths(withOverride({ repeatedPrefixShare: 0, deferrableShare: 1 }))).toEqual([]);
  });

  it("rejects fractional, NaN and non-numeric counts", () => {
    expect(issuePaths(withOverride({ requestsPerMonth: 10.5 }))).toEqual(["requestsPerMonth"]);
    expect(issuePaths(withOverride({ avgOutputTokens: Number.NaN }))).toEqual(["avgOutputTokens"]);
    // Form inputs and LLM output often produce numeric strings; the schema must not coerce silently.
    expect(issuePaths(withOverride({ requestsPerMonth: "40000" }))).toEqual(["requestsPerMonth"]);
  });

  it("rejects an unknown provider and an empty modelId", () => {
    expect(issuePaths(withOverride({ provider: "cohere", modelId: "" })).sort()).toEqual([
      "modelId",
      "provider",
    ]);
  });
});

describe("workloadSchema", () => {
  const lines = (count: number): WorkloadLine[] =>
    Array.from({ length: count }, (_, i) => ({ ...validLine, id: `line-${i + 1}` }));

  it("rejects an empty workload and one with more than 10 lines", () => {
    expect(workloadSchema.safeParse([]).success).toBe(false);
    expect(workloadSchema.safeParse(lines(MAX_WORKLOAD_LINES + 1)).success).toBe(false);
  });

  it("accepts 1 and 10 lines", () => {
    expect(workloadSchema.safeParse(lines(1)).success).toBe(true);
    expect(workloadSchema.safeParse(lines(MAX_WORKLOAD_LINES)).success).toBe(true);
  });
});
