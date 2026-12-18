import type { ModelPrice } from "@/engine/types";
import type { LlmUsage } from "./llm";

/*
 * Daily spend cap for the intake LLM. All amounts are USD.
 *
 * The counter is reserved before the call and settled after it, rather than "read, compare, then
 * add": with read-then-add, two requests arriving together could both see room under the cap and
 * both spend. Reserving with one atomic increment means the cap holds under concurrency.
 */

/** Rough characters-per-token for English, used only for the pre-call worst-case estimate. */
export const CHARS_PER_TOKEN = 4;

/** Keys expire after 48h so yesterday's counter is gone without a cleanup job. */
export const SPEND_KEY_TTL_SECONDS = 48 * 60 * 60;

/** Redis key for one UTC day's spend, e.g. "llmco:intake:spend:2026-12-18". */
export const spendKey = (now: Date) => `llmco:intake:spend:${now.toISOString().slice(0, 10)}`;

const tokensFor = (chars: number) => Math.ceil(chars / CHARS_PER_TOKEN);

/**
 * Worst-case cost of one call: input ≈ (user text + everything else we send) / 4 tokens, and
 * output at the max_output_tokens cap. Thinking tokens are inside that cap (Gemini's cap covers
 * thinking + visible output together) and billed at the output price, so the worst case already
 * includes them: no separate thinking allowance is needed for the intake model.
 */
export function estimateWorstCaseUsd(args: {
  textChars: number;
  promptChars: number;
  maxOutputTokens: number;
  model: Pick<ModelPrice, "inputPerMTok" | "outputPerMTok">;
}): number {
  const input = tokensFor(args.textChars) + tokensFor(args.promptChars);
  return (input * args.model.inputPerMTok + args.maxOutputTokens * args.model.outputPerMTok) / 1e6;
}

/** Cost of a finished call from the usage the provider reported. */
export function actualCostUsd(
  usage: LlmUsage,
  model: Pick<ModelPrice, "inputPerMTok" | "outputPerMTok">,
): number {
  return (usage.inputTokens * model.inputPerMTok + usage.outputTokens * model.outputPerMTok) / 1e6;
}

/** Storage for the counter: an atomic add that returns the new total (Redis INCRBYFLOAT). */
export interface SpendCounter {
  add(key: string, usd: number): Promise<number>;
}

/**
 * Reserves `estimateUsd` under `capUsd` for today. Returns false (and gives the reservation back)
 * if it would take the day over the cap.
 */
export async function reserveSpend(
  counter: SpendCounter,
  key: string,
  estimateUsd: number,
  capUsd: number,
): Promise<boolean> {
  const total = await counter.add(key, estimateUsd);
  if (total > capUsd) {
    await counter.add(key, -estimateUsd);
    return false;
  }
  return true;
}

/**
 * Replaces the reservation with the real cost. Without usage (missing from the response, or the
 * call timed out or failed) the estimate stays counted: Google may still bill an aborted request,
 * so over-counting is the safe direction for a cap.
 */
export async function settleSpend(
  counter: SpendCounter,
  key: string,
  estimateUsd: number,
  actualUsd: number | undefined,
): Promise<void> {
  if (actualUsd === undefined) return;
  const delta = actualUsd - estimateUsd;
  if (delta !== 0) await counter.add(key, delta);
}
