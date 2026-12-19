import "server-only";
import { Redis } from "@upstash/redis";
import { CHECKED_ON } from "@/data/pricing";
import { defaultContext } from "@/engine/defaultContext";
import { ENGINE_VERSION } from "@/engine/version";
import type { RateLimiter } from "@/intake/limits";
import type { SaveReportDeps } from "@/reports/handle";
import { newReportId } from "@/reports/id";
import { memorySaveLimiter, upstashSaveLimiter } from "@/reports/limits";
import { supabaseReportStore } from "./reports";

let devLimiter: RateLimiter | null = null;

/**
 * Same fail-closed rules as the intake: Upstash if configured; an in-memory limiter in development;
 * none in production (the handler then answers "disabled"). Without Supabase env vars,
 * supabaseReportStore throws, and the route answers "disabled" too.
 */
function saveLimiter(env: NodeJS.ProcessEnv): RateLimiter | null {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return upstashSaveLimiter(new Redis({ url, token }));
  if (env.NODE_ENV === "production") return null;
  devLimiter ??= memorySaveLimiter();
  return devLimiter;
}

export function saveDepsFromEnv(env: NodeJS.ProcessEnv = process.env): SaveReportDeps {
  return {
    store: supabaseReportStore(),
    limiter: saveLimiter(env),
    ctx: defaultContext,
    newId: newReportId,
    engineVersion: ENGINE_VERSION,
    pricingCheckedOn: CHECKED_ON,
    siteUrl: env.SITE_URL?.replace(/\/+$/, "") || undefined,
    log: (message) => console.warn(message),
  };
}
