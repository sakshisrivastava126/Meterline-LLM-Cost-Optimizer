import { GoogleGenAI } from "@google/genai";
import { MODELS } from "@/data/pricing";
import type { IntakeLlm } from "./llm";
import { INTAKE_SYSTEM_PROMPT, buildUserMessage } from "./prompt";
import { intakeJsonSchema } from "./schema";

/** The intake model. Must be in src/data/pricing.ts: the spend cap uses its prices. */
export const INTAKE_MODEL_ID = "gemini-3.5-flash-lite";

/** Output cap per call; also the worst-case output in the spend estimate. */
export const MAX_OUTPUT_TOKENS = 1000;

/** Sent with every request; part of the prompt size in the spend estimate. */
export const INTAKE_RESPONSE_SCHEMA = intakeJsonSchema(MODELS);

/**
 * Gemini implementation. JSON mode with `responseJsonSchema` constrains the output to the catalog
 * ids and enums; temperature 0 keeps the same text giving the same lines.
 *
 * Usage: Google bills thinking tokens as output, so they're added to candidate tokens.
 * TODO(verify): whether maxOutputTokens also bounds thinking tokens for this model. If it doesn't,
 * a call can cost more than the worst-case estimate; the actual usage is still recorded afterwards.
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
          responseMimeType: "application/json",
          responseJsonSchema: INTAKE_RESPONSE_SCHEMA,
          abortSignal: signal,
        },
      });
      const usage = response.usageMetadata;
      return {
        output: response.text ?? "",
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
