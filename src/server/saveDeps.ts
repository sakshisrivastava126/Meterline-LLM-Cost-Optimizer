import "server-only";
import { CHECKED_ON } from "@/data/pricing";
import { defaultContext } from "@/engine/defaultContext";
import { ENGINE_VERSION } from "@/engine/version";
import type { SaveReportDeps } from "@/reports/handle";
import { newReportId } from "@/reports/id";
import { SAVES_PER_HOUR } from "@/reports/limits";
import { hourlyLimiter } from "./limiters";
import { supabaseReportStore } from "./reports";

export function saveDepsFromEnv(env: NodeJS.ProcessEnv = process.env): SaveReportDeps {
  return {
    store: supabaseReportStore(),
    limiter: hourlyLimiter(env, "save", SAVES_PER_HOUR),
    ctx: defaultContext,
    newId: newReportId,
    engineVersion: ENGINE_VERSION,
    pricingCheckedOn: CHECKED_ON,
    siteUrl: env.SITE_URL?.replace(/\/+$/, "") || undefined,
    log: (message) => console.warn(message),
  };
}
