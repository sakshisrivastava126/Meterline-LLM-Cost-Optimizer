/**
 * The one thing the intake needs from an LLM provider. Tests use a fake; swapping providers means
 * writing another implementation (see gemini.ts), not touching the route.
 *
 * It returns the raw output (validated later by parseIntakeOutput, never trusted) plus token usage
 * when the provider reports it, so the spend counter can record the real cost.
 */
export type LlmUsage = { inputTokens: number; outputTokens: number };

export type LlmResult = {
  output: unknown;
  usage?: LlmUsage;
  /** Why generation stopped (e.g. "STOP", "MAX_TOKENS", "SAFETY"), when the provider says. */
  finishReason?: string;
};

export interface IntakeLlm {
  /** Throws on provider errors; must stop waiting when `signal` aborts. */
  extract(text: string, options: { signal: AbortSignal }): Promise<LlmResult>;
}
