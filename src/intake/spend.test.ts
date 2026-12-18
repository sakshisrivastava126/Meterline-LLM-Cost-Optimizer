import { describe, expect, it } from "vitest";
import { memorySpendCounter } from "./limits";
import { actualCostUsd, estimateWorstCaseUsd, reserveSpend, settleSpend, spendKey } from "./spend";

// Gemini 3.5 Flash-Lite's list prices from pricing.ts, written out so the arithmetic is visible.
const model = { inputPerMTok: 0.3, outputPerMTok: 2.5 };

describe("spend estimate and accounting", () => {
  it("estimates worst case as (text + prompt chars) / 4 input tokens plus max output tokens", () => {
    // ceil(2000/4) + ceil(10001/4) = 500 + 2501 = 3001 input tokens; 1000 output tokens.
    const usd = estimateWorstCaseUsd({
      textChars: 2000,
      promptChars: 10_001,
      maxOutputTokens: 1000,
      model,
    });
    expect(usd).toBeCloseTo((3001 * 0.3 + 1000 * 2.5) / 1e6, 12);
  });

  it("covers thinking: a call that uses the whole output cap on thinking + answer costs no more than the estimate", () => {
    const promptChars = 8000;
    const textChars = 2000;
    const estimate = estimateWorstCaseUsd({ textChars, promptChars, maxOutputTokens: 1000, model });
    // Gemini's max_output_tokens bounds thinking + visible output together; worst case both fill it.
    const thinking = 700;
    const answer = 1000 - thinking;
    const actual = actualCostUsd(
      { inputTokens: (promptChars + textChars) / 4, outputTokens: answer + thinking },
      model,
    );
    expect(actual).toBeLessThanOrEqual(estimate);
  });

  it("prices actual usage", () => {
    expect(actualCostUsd({ inputTokens: 3000, outputTokens: 400 }, model)).toBeCloseTo(
      (3000 * 0.3 + 400 * 2.5) / 1e6,
      12,
    );
  });

  it("reserves the estimate, then replaces it with the actual cost", async () => {
    const counter = memorySpendCounter();
    const key = spendKey(new Date("2026-12-18T23:59:00Z"));
    expect(await reserveSpend(counter, key, 0.004, 2)).toBe(true);
    await settleSpend(counter, key, 0.004, 0.001);
    expect(await counter.add(key, 0)).toBeCloseTo(0.001, 12);
  });

  it("keeps the estimate counted when there's no usage (timeout or error)", async () => {
    const counter = memorySpendCounter();
    await reserveSpend(counter, "k", 0.004, 2);
    await settleSpend(counter, "k", 0.004, undefined);
    expect(await counter.add("k", 0)).toBeCloseTo(0.004, 12);
  });

  it("refuses a reservation that would go over the cap, and gives it back", async () => {
    const counter = memorySpendCounter();
    await counter.add("k", 1.5);
    expect(await reserveSpend(counter, "k", 0.75, 2)).toBe(false);
    expect(await counter.add("k", 0)).toBe(1.5);
    expect(await reserveSpend(counter, "k", 0.5, 2)).toBe(true); // exactly at the cap is allowed
  });

  it("keys the counter by UTC day", () => {
    expect(spendKey(new Date("2026-12-18T23:59:59Z"))).toBe("llmco:intake:spend:2026-12-18");
    expect(spendKey(new Date("2026-12-19T00:00:00Z"))).toBe("llmco:intake:spend:2026-12-19");
  });
});
