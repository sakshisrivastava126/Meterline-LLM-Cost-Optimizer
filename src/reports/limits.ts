import { Ratelimit } from "@upstash/ratelimit";
import type { Redis } from "@upstash/redis";
import type { RateLimiter } from "@/intake/limits";

/** Per-IP limit on saved reports. */
export const SAVES_PER_HOUR = 10;
const HOUR_MS = 60 * 60 * 1000;

/** Upstash sliding window: at most SAVES_PER_HOUR saves per identifier in any 60 minutes. */
export function upstashSaveLimiter(redis: Redis): RateLimiter {
  const hour = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(SAVES_PER_HOUR, "1 h"),
    prefix: "llmco:reports:rl:hour",
  });
  return { allow: async (identifier) => (await hour.limit(identifier)).success };
}

/** Development-only, in this process's memory (not shared between serverless instances). */
export function memorySaveLimiter(now: () => number = Date.now): RateLimiter {
  const hits = new Map<string, number[]>();
  return {
    async allow(identifier) {
      const t = now();
      const recent = (hits.get(identifier) ?? []).filter((at) => t - at < HOUR_MS);
      if (recent.length >= SAVES_PER_HOUR) {
        hits.set(identifier, recent);
        return false;
      }
      hits.set(identifier, [...recent, t]);
      return true;
    },
  };
}
