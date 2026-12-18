import { describe, expect, it } from "vitest";
import { MODELS } from "@/data/pricing";
import { defaultLine, exampleLines } from "./defaults";
import {
  modelKey,
  parseModelKey,
  parseNumberInput,
  toWorkloadLines,
  type FormLine,
} from "./formValues";

const line = (patch: Partial<FormLine> = {}): FormLine => ({ ...defaultLine("l1"), ...patch });

describe("toWorkloadLines", () => {
  it("turns typed strings into numbers and percentages into fractions", () => {
    const result = toWorkloadLines(
      [
        line({
          requestsPerMonth: " 1,200,000 ",
          avgInputTokens: "2 500",
          avgOutputTokens: "300",
          repeatedPrefixPct: "60",
          deferrablePct: "12.5%",
        }),
      ],
      MODELS,
    );
    expect(result).toEqual({
      ok: true,
      lines: [
        {
          id: "l1",
          provider: "openai",
          modelId: "gpt-6.2-sol",
          taskType: "chat",
          quality: "good_enough",
          requestsPerMonth: 1_200_000,
          avgInputTokens: 2500,
          avgOutputTokens: 300,
          repeatedPrefixShare: 0.6,
          deferrableShare: 0.125,
        },
      ],
    });
  });

  it("accepts 0% and 100% as the ends of the range", () => {
    const result = toWorkloadLines(
      [line({ repeatedPrefixPct: "0", deferrablePct: "100" })],
      MODELS,
    );
    expect(result.ok && result.lines[0]).toMatchObject({
      repeatedPrefixShare: 0,
      deferrableShare: 1,
    });
  });

  it("rejects empty, non-numeric and out-of-range values with a message per field", () => {
    const result = toWorkloadLines(
      [
        line({
          requestsPerMonth: "",
          avgInputTokens: "lots",
          avgOutputTokens: "-5",
          repeatedPrefixPct: "150",
          deferrablePct: "1e2",
        }),
      ],
      MODELS,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.l1).toEqual({
      requestsPerMonth: "Required.",
      avgInputTokens: "Enter a whole number of tokens from 0 to 2,000,000.",
      avgOutputTokens: "Enter a whole number of tokens from 0 to 2,000,000.",
      repeatedPrefixPct: "Enter a percentage from 0 to 100.",
      deferrablePct: "Enter a percentage from 0 to 100.",
    });
  });

  it("rejects fractional counts and requests over the cap", () => {
    const result = toWorkloadLines(
      [line({ avgInputTokens: "1000.5", requestsPerMonth: "2,000,000,000" })],
      MODELS,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors.l1 ?? {}).sort()).toEqual([
      "avgInputTokens",
      "requestsPerMonth",
    ]);
  });

  it("rejects a model that doesn't exist for the chosen provider", () => {
    const result = toWorkloadLines([line({ provider: "google", modelId: "gpt-6.2-sol" })], MODELS);
    expect(result).toEqual({
      ok: false,
      errors: { l1: { model: "Pick a model from the list." } },
    });
  });

  it("only reports the lines that have errors", () => {
    const result = toWorkloadLines(
      [line({ id: "good" }), line({ id: "bad", requestsPerMonth: "x" })],
      MODELS,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors)).toEqual(["bad"]);
  });

  it("rejects an empty workload and more than 10 lines", () => {
    expect(toWorkloadLines([], MODELS)).toMatchObject({ ok: false });
    const eleven = Array.from({ length: 11 }, (_, i) => line({ id: `l${i}` }));
    expect(toWorkloadLines(eleven, MODELS)).toMatchObject({
      ok: false,
      formError: "Add between 1 and 10 workloads.",
    });
  });

  it("accepts the default line and the example workload as they are", () => {
    expect(toWorkloadLines([defaultLine()], MODELS).ok).toBe(true);
    expect(toWorkloadLines(exampleLines(), MODELS).ok).toBe(true);
  });
});

describe("parseNumberInput", () => {
  it("returns null for blank input and NaN for anything that isn't a plain number", () => {
    expect(parseNumberInput("   ")).toBeNull();
    expect(parseNumberInput("12abc")).toBeNaN();
    expect(parseNumberInput("0x10")).toBeNaN();
    expect(parseNumberInput("1,000")).toBe(1000);
  });
});

describe("modelKey / parseModelKey", () => {
  it("round-trips ids that contain a slash", () => {
    const key = modelKey("groq", "openai/gpt-oss-120b");
    expect(parseModelKey(key)).toEqual({ provider: "groq", modelId: "openai/gpt-oss-120b" });
    expect(parseModelKey("nope:x")).toBeNull();
    expect(parseModelKey("openai")).toBeNull();
  });
});
