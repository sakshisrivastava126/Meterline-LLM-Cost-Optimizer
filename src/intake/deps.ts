import { Redis } from "@upstash/redis";
import { MODELS } from "@/data/pricing";
import {
  INTAKE_MODEL_ID,
  INTAKE_RESPONSE_SCHEMA,
  MAX_OUTPUT_TOKENS,
  createGeminiIntakeLlm,
} from "./gemini";
import type { IntakeDeps } from "./handle";
import {
  memoryRateLimiter,
  memorySpendCounter,
  upstashRateLimiter,
  upstashSpendCounter,
  type RateLimiter,
} from "./limits";
import { INPUT_CLOSE, INPUT_OPEN, INTAKE_SYSTEM_PROMPT } from "./prompt";
import type { SpendCounter } from "./spend";

/*
 * Server-only wiring from environment variables. Imported only by the route handler, so the API
 * key never reaches client code. Nothing here logs or returns a key; debug logs redact it.
 */

export const DEFAULT_DAILY_CAP_USD = 2;
export const TIMEOUT_MS = 8000;

/** Kept for the life of the server process, so dev limits and counters survive between requests. */
let memoryServices: { limiter: RateLimiter; spend: SpendCounter } | null = null;

/** LLM_DAILY_SPEND_CAP_USD if it's a positive number, otherwise the $2 default. */
export function parseCap(raw: string | undefined): number {
  const cap = Number(raw);
  return raw !== undefined && raw.trim() !== "" && Number.isFinite(cap) && cap > 0
    ? cap
    : DEFAULT_DAILY_CAP_USD;
}

/**
 * Rate limiter and spend counter:
 * - Upstash env vars set → Upstash (shared by every server instance).
 * - Missing, in development → in-memory versions, so the feature can be tried locally.
 * - Missing, in production → null, and the handler fails closed ("disabled"): without shared
 *   limits nothing would stop one visitor spending the whole budget.
 */
function limitServices(
  env: NodeJS.ProcessEnv,
): { limiter: RateLimiter; spend: SpendCounter } | null {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    const redis = new Redis({ url, token });
    return { limiter: upstashRateLimiter(redis), spend: upstashSpendCounter(redis) };
  }
  if (env.NODE_ENV === "production") return null;
  memoryServices ??= { limiter: memoryRateLimiter(), spend: memorySpendCounter() };
  return memoryServices;
}

export function intakeDepsFromEnv(env: NodeJS.ProcessEnv = process.env): IntakeDeps {
  const model = MODELS.find((m) => m.id === INTAKE_MODEL_ID);
  if (!model) throw new Error(`Intake model ${INTAKE_MODEL_ID} is missing from pricing data`);
  const apiKey = env.LLM_API_KEY;
  const services = limitServices(env);
  return {
    enabled: env.AI_INTAKE_ENABLED === "true",
    llm: apiKey ? createGeminiIntakeLlm(apiKey) : null,
    limiter: services?.limiter ?? null,
    spend: services?.spend ?? null,
    capUsd: parseCap(env.LLM_DAILY_SPEND_CAP_USD),
    model,
    catalog: MODELS,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    promptChars:
      INTAKE_SYSTEM_PROMPT.length +
      JSON.stringify(INTAKE_RESPONSE_SCHEMA).length +
      INPUT_OPEN.length +
      INPUT_CLOSE.length,
    timeoutMs: TIMEOUT_MS,
    now: () => new Date(),
    log: (message) => console.warn(message),
    // Detailed failure causes in the dev server's terminal only (`npm run dev` sets NODE_ENV).
    debug: env.NODE_ENV === "development",
    secrets: apiKey ? [apiKey] : [],
  };
}
