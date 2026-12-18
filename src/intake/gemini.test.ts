import {
  FinishReason,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from "@google/genai";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The Gemini adapter with the SDK mocked: no network, no key. Checks what we send (thinking at
 * minimal, output cap, JSON mode) and how usage is counted (thinking tokens billed as output).
 */

const generateContent =
  vi.fn<(params: GenerateContentParameters) => Promise<Partial<GenerateContentResponse>>>();

vi.mock("@google/genai", () => ({
  ThinkingLevel: { MINIMAL: "MINIMAL" },
  FinishReason: { MAX_TOKENS: "MAX_TOKENS" },
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

const { createGeminiIntakeLlm, INTAKE_MODEL_ID, MAX_OUTPUT_TOKENS } = await import("./gemini");

describe("Gemini intake adapter", () => {
  beforeEach(() => generateContent.mockReset());

  it("asks for minimal thinking, capped JSON output and temperature 0", async () => {
    generateContent.mockResolvedValue({ text: "{}", usageMetadata: undefined });
    const signal = new AbortController().signal;
    await createGeminiIntakeLlm("test-key").extract("40k chats a month", { signal });
    const params = generateContent.mock.calls[0]?.[0];
    expect(params?.model).toBe(INTAKE_MODEL_ID);
    expect(params?.config).toMatchObject({
      temperature: 0,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      thinkingConfig: { thinkingLevel: "MINIMAL" },
      responseMimeType: "application/json",
      abortSignal: signal,
    });
    expect(params?.config?.thinkingConfig).not.toHaveProperty("thinkingBudget");
  });

  it("counts thinking tokens as output tokens", async () => {
    generateContent.mockResolvedValue({
      text: '{"lines":[]}',
      usageMetadata: { promptTokenCount: 2100, candidatesTokenCount: 300, thoughtsTokenCount: 45 },
    });
    const result = await createGeminiIntakeLlm("k").extract("x".repeat(20), {
      signal: new AbortController().signal,
    });
    expect(result).toEqual({
      output: '{"lines":[]}',
      usage: { inputTokens: 2100, outputTokens: 345 },
    });
  });

  it("passes through the finish reason", async () => {
    generateContent.mockResolvedValue({
      text: '{"lines": [',
      candidates: [{ finishReason: FinishReason.MAX_TOKENS }],
    });
    const result = await createGeminiIntakeLlm("k").extract("x".repeat(20), {
      signal: new AbortController().signal,
    });
    expect(result.finishReason).toBe("MAX_TOKENS");
  });

  it("reports no usage when the response has none (the estimate then stays counted)", async () => {
    generateContent.mockResolvedValue({ text: "{}" });
    const result = await createGeminiIntakeLlm("k").extract("x".repeat(20), {
      signal: new AbortController().signal,
    });
    expect(result).toEqual({ output: "{}" });
  });
});
