import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { MODELS } from "@/data/pricing";
import type { IntakeLlm } from "./llm";
import { INTAKE_SYSTEM_PROMPT, buildUserMessage } from "./prompt";
import { intakeJsonSchema } from "./schema";

/** The intake model. Must be in src/data/pricing.ts: the spend cap uses its prices. */
export const INTAKE_MODEL_ID = "gemini-3.5-flash-lite";

/**
 * Output cap per call, thinking included: Google's docs say max_output_tokens "applies to the
 * combined total of thinking tokens and output tokens" (https://aistudio.google.com/docs/thinking,
 * checked 2026-12-18). So this is also the worst-case output in the spend estimate.
 */
export const MAX_OUTPUT_TOKENS = 1000;

/** Sent with every request; part of the prompt size in the spend estimate. */
export const INTAKE_RESPONSE_SCHEMA = intakeJsonSchema(MODELS);

/**
 * Gemini implementation. JSON mode with `responseJsonSchema` constrains the output to the catalog
 * ids and enums; temperature 0 keeps the same text giving the same lines.
 *
 * Thinking: extraction doesn't need reasoning, so thinking is pinned to "minimal". That is the
 * lowest level gemini-3.5-flash-lite offers: Google's thinking page lists it as "On (minimal)" with
 * levels "minimal, low, medium, high" and describes minimal as "Near-off thinking, lowest latency".
 * It can't be switched fully off, and thinking_budget isn't documented for this model, so it isn't
 * used. Minimal is also the default; setting it explicitly keeps a future default change from
 * silently adding cost. Source: https://aistudio.google.com/docs/thinking (checked 2026-12-18).
 *
 * Usage: thinking tokens are billed at the output price ("Output price (including thinking
 * tokens)" on the model page), so they're added to the candidate tokens.
 */
export function createGeminiIntakeLlm(apiKey: string): IntakeLlm {
  const ai = new GoogleGenAI({ apiKey });
  return {
    async extract(text, { signal }) {
      const response = await ai.models.generateContent({
        model: INTAKE_MODEL_ID,
        contents: buildUserMessage(text),
        config: {
          systemInstruction: INTAKE_SYSTEM_PROMPT,
          temperature: 0,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: "application/json",
          responseJsonSchema: INTAKE_RESPONSE_SCHEMA,
          abortSignal: signal,
        },
      });
      const usage = response.usageMetadata;
      const finishReason = response.candidates?.[0]?.finishReason;
      return {
        output: response.text ?? "",
        ...(finishReason ? { finishReason } : {}),
        ...(usage?.promptTokenCount !== undefined
          ? {
              usage: {
                inputTokens: usage.promptTokenCount,
                outputTokens: (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0),
              },
            }
          : {}),
      };
    },
  };
}
