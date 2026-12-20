import "server-only";
import { Redis } from "@upstash/redis";
import type { RateLimiter } from "@/intake/limits";
import { memoryHourlyLimiter, upstashHourlyLimiter } from "@/reports/limits";

/** Kept for the life of the dev server process, one per purpose. */
const devLimiters = new Map<string, RateLimiter>();

/**
 * Same fail-closed rules as the intake: Upstash if configured; an in-memory limiter in development;
 * null in production without Upstash (the handler then answers "disabled").
 */
export function hourlyLimiter(
  env: NodeJS.ProcessEnv,
  purpose: "save" | "lead",
  limit: number,
): RateLimiter | null {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  const prefix = purpose === "save" ? "llmco:reports:rl:hour" : "llmco:leads:rl:hour";
  if (url && token) return upstashHourlyLimiter(new Redis({ url, token }), limit, prefix);
  if (env.NODE_ENV === "production") return null;
  let limiter = devLimiters.get(purpose);
  if (!limiter) {
    limiter = memoryHourlyLimiter(limit);
    devLimiters.set(purpose, limiter);
  }
  return limiter;
}
