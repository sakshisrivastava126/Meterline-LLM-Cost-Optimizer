import { z } from "zod";
import type { ModelPrice } from "@/engine/types";
import { describeError } from "./debug";
import type { IntakeLlm } from "./llm";
import type { RateLimiter } from "./limits";
import { PROMPT_VERSION } from "./prompt";
import { parseIntakeOutput, type IntakeLine } from "./schema";
import {
  actualCostUsd,
  estimateWorstCaseUsd,
  reserveSpend,
  settleSpend,
  spendKey,
  type SpendCounter,
} from "./spend";

export const MIN_TEXT = 10;
export const MAX_TEXT = 2000;

export type IntakeFailureReason =
  | "disabled"
  | "invalid_input"
  | "rate_limited"
  | "cap_reached"
  | "timeout"
  | "llm_error"
  | "invalid_output";

export type IntakeResponse =
  | { ok: true; lines: IntakeLine[]; promptVersion: string }
  | { ok: false; reason: IntakeFailureReason };

const STATUS: Record<IntakeFailureReason, number> = {
  disabled: 503,
  invalid_input: 400,
  rate_limited: 429,
  cap_reached: 503,
  timeout: 504,
  llm_error: 502,
  invalid_output: 502,
};

/**
 * Everything the handler needs, injected. `null` services mean "not available": the handler then
 * fails closed with "disabled" (see deps.ts for when that happens).
 */
export type IntakeDeps = {
  enabled: boolean;
  llm: IntakeLlm | null;
  limiter: RateLimiter | null;
  spend: SpendCounter | null;
  capUsd: number;
  /** The intake model's price entry, for the spend estimate and actual cost. */
  model: ModelPrice;
  catalog: readonly ModelPrice[];
  maxOutputTokens: number;
  /** Characters sent besides the user's text (system prompt, schema, delimiters). */
  promptChars: number;
  timeoutMs: number;
  now: () => Date;
  /** Logs a short server-side note. Never receives the user's text or any key. */
  log: (message: string) => void;
  /**
   * Development only: also log the cause of failures (provider status + message, validation issues,
   * finish reason). Nothing extra is ever sent to the browser either way.
   */
  debug: boolean;
  /** Values to redact from debug logs (the API key). */
  secrets: readonly string[];
};

const bodySchema = z.object({ text: z.string() });

/** Bodies far larger than any valid request are refused before JSON parsing. */
const MAX_BODY_CHARS = 20_000;

const fail = (reason: IntakeFailureReason) =>
  Response.json({ ok: false, reason } satisfies IntakeResponse, { status: STATUS[reason] });

/**
 * The client's IP for rate limiting. On Vercel, x-forwarded-for is set by the platform; elsewhere
 * it can be spoofed, which is one reason the daily spend cap exists as a second, global limit.
 * Requests without one share a single "unknown" bucket.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

class TimeoutError extends Error {}

/**
 * POST /api/intake. Checks, in order: enabled → input → rate limit → spend cap → LLM call (with
 * timeout) → output validation. Every failure is `{ ok: false, reason }` with a matching status;
 * nothing else (no stack traces, no provider messages) reaches the client.
 */
export async function handleIntake(request: Request, deps: IntakeDeps): Promise<Response> {
  // 1. Feature flag, and the services it needs.
  if (!deps.enabled || !deps.llm || !deps.limiter || !deps.spend) return fail("disabled");

  // 2. Input.
  let text: string;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_CHARS) return fail("invalid_input");
    const body = bodySchema.safeParse(JSON.parse(raw));
    if (!body.success) return fail("invalid_input");
    text = body.data.text.trim();
  } catch {
    return fail("invalid_input");
  }
  if (text.length < MIN_TEXT || text.length > MAX_TEXT) return fail("invalid_input");

  // 3–4. Rate limit, then reserve the worst-case cost under today's cap. If Redis is down, fail
  // closed rather than calling the LLM unprotected.
  const key = spendKey(deps.now());
  const estimate = estimateWorstCaseUsd({
    textChars: text.length,
    promptChars: deps.promptChars,
    maxOutputTokens: deps.maxOutputTokens,
    model: deps.model,
  });
  try {
    if (!(await deps.limiter.allow(clientIp(request)))) return fail("rate_limited");
    if (!(await reserveSpend(deps.spend, key, estimate, deps.capUsd))) {
      deps.log("intake: daily spend cap reached");
      return fail("cap_reached");
    }
  } catch {
    deps.log("intake: rate limiter or spend counter unavailable");
    return fail("disabled");
  }

  // 5. The call, abandoned after timeoutMs. Promise.race makes sure we answer on time even if the
  // SDK doesn't stop on abort.
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new TimeoutError());
    }, deps.timeoutMs);
  });
  let output: unknown;
  let finishReason: string | undefined;
  try {
    const result = await Promise.race([
      deps.llm.extract(text, { signal: controller.signal }),
      timeout,
    ]);
    output = result.output;
    finishReason = result.finishReason;
    await settleSpend(
      deps.spend,
      key,
      estimate,
      result.usage ? actualCostUsd(result.usage, deps.model) : undefined,
    ).catch(() => deps.log("intake: could not settle spend; estimate kept"));
  } catch (error) {
    // No usage on failure: the reserved estimate stays counted (see settleSpend).
    if (error instanceof TimeoutError || controller.signal.aborted) return fail("timeout");
    deps.log("intake: provider error");
    if (deps.debug) deps.log(`intake [dev]: ${describeError(error, deps.secrets)}`);
    return fail("llm_error");
  } finally {
    clearTimeout(timer);
  }

  // 6. Never trust the model's output: validate it like any other input.
  const parsed = parseIntakeOutput(output, deps.catalog);
  if (!parsed.ok) {
    deps.log(`intake: invalid output (${parsed.error}, ${parsed.issues.length} issues)`);
    if (deps.debug) {
      // Field paths and rule messages only, not the output itself (it can quote the user's text).
      deps.log(
        `intake [dev]: finishReason=${finishReason ?? "unknown"}; ${parsed.issues.slice(0, 8).join("; ")}`,
      );
    }
    return fail("invalid_output");
  }
  return Response.json({
    ok: true,
    lines: parsed.lines,
    promptVersion: PROMPT_VERSION,
  } satisfies IntakeResponse);
}
