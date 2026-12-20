import "server-only";
import { CHECKED_ON } from "@/data/pricing";
import { defaultContext } from "@/engine/defaultContext";
import { ENGINE_VERSION } from "@/engine/version";
import type { LeadDeps } from "@/leads/handle";
import { newReportId } from "@/reports/id";
import { LEADS_PER_HOUR } from "@/reports/limits";
import { resendMailer, supabaseLeadStore } from "./leads";
import { hourlyLimiter } from "./limiters";
import { loadReport, supabaseReportStore } from "./reports";

export const EMAIL_TIMEOUT_MS = 8000;

/** Supabase missing → getSupabase throws and the route answers "disabled" (fail closed). */
export function leadDepsFromEnv(env: NodeJS.ProcessEnv = process.env): LeadDeps {
  return {
    leads: supabaseLeadStore(),
    reports: supabaseReportStore(),
    limiter: hourlyLimiter(env, "lead", LEADS_PER_HOUR),
    mailer: resendMailer(env),
    loadReport,
    ctx: defaultContext,
    newId: newReportId,
    engineVersion: ENGINE_VERSION,
    pricingCheckedOn: CHECKED_ON,
    siteUrl: env.SITE_URL?.replace(/\/+$/, "") || undefined,
    emailTimeoutMs: EMAIL_TIMEOUT_MS,
    log: (message) => console.warn(message),
  };
}
