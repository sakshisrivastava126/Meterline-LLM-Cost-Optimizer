import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { SPEND_KEY_TTL_SECONDS, type SpendCounter } from "./spend";

/** Per-IP limits for the intake: a burst limit and a daily limit. */
export const PER_MINUTE = 5;
export const PER_DAY = 20;

export interface RateLimiter {
  /** true if this identifier may make another request now. */
  allow(identifier: string): Promise<boolean>;
}

/**
 * Upstash-backed limiter: a sliding window for the per-minute burst, a fixed window for the day.
 * Both are checked on every request; a request counts against both, even if the other refuses it.
 */
export function upstashRateLimiter(redis: Redis): RateLimiter {
  const minute = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(PER_MINUTE, "1 m"),
    prefix: "llmco:intake:rl:minute",
  });
  const day = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(PER_DAY, "1 d"),
    prefix: "llmco:intake:rl:day",
  });
  return {
    async allow(identifier) {
      const [m, d] = await Promise.all([minute.limit(identifier), day.limit(identifier)]);
      return m.success && d.success;
    },
  };
}

/** Upstash-backed spend counter: INCRBYFLOAT, then a 48h expiry on the day's key. */
export function upstashSpendCounter(redis: Redis): SpendCounter {
  return {
    async add(key, usd) {
      const total = await redis.incrbyfloat(key, usd);
      await redis.expire(key, SPEND_KEY_TTL_SECONDS);
      return total;
    },
  };
}

/**
 * Development-only limiter kept in this server process's memory. Not for production: serverless
 * instances don't share memory, so each instance would have its own limits.
 */
export function memoryRateLimiter(now: () => number = Date.now): RateLimiter {
  const hits = new Map<string, number[]>();
  return {
    async allow(identifier) {
      const t = now();
      const recent = (hits.get(identifier) ?? []).filter((at) => t - at < 24 * 60 * 60 * 1000);
      const lastMinute = recent.filter((at) => t - at < 60 * 1000).length;
      if (lastMinute >= PER_MINUTE || recent.length >= PER_DAY) {
        hits.set(identifier, recent);
        return false;
      }
      hits.set(identifier, [...recent, t]);
      return true;
    },
  };
}

/** Development-only spend counter kept in memory (keys never expire; restart to clear). */
export function memorySpendCounter(): SpendCounter {
  const totals = new Map<string, number>();
  return {
    async add(key, usd) {
      const total = (totals.get(key) ?? 0) + usd;
      totals.set(key, total);
      return total;
    },
  };
}
