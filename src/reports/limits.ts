import { Ratelimit } from "@upstash/ratelimit";
import type { Redis } from "@upstash/redis";
import type { RateLimiter } from "@/intake/limits";

/** Per-IP limits, per hour. */
export const SAVES_PER_HOUR = 10;
export const LEADS_PER_HOUR = 5;
const HOUR_MS = 60 * 60 * 1000;

/** Upstash sliding window: at most `limit` requests per identifier in any 60 minutes. */
export function upstashHourlyLimiter(redis: Redis, limit: number, prefix: string): RateLimiter {
  const hour = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(limit, "1 h"), prefix });
  return { allow: async (identifier) => (await hour.limit(identifier)).success };
}

/** Development-only, in this process's memory (not shared between serverless instances). */
export function memoryHourlyLimiter(limit: number, now: () => number = Date.now): RateLimiter {
  const hits = new Map<string, number[]>();
  return {
    async allow(identifier) {
      const t = now();
      const recent = (hits.get(identifier) ?? []).filter((at) => t - at < HOUR_MS);
      if (recent.length >= limit) {
        hits.set(identifier, recent);
        return false;
      }
      hits.set(identifier, [...recent, t]);
      return true;
    },
  };
}
