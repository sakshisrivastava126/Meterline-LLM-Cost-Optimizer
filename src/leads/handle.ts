import { z } from "zod";
import { MAX_WORKLOAD_LINES, MIN_WORKLOAD_LINES, workloadLineSchemaFor } from "@/engine/schema";
import type { EngineContext, Report } from "@/engine/types";
import { clientIp } from "@/intake/handle";
import type { RateLimiter } from "@/intake/limits";
import { MAX_BODY_BYTES } from "@/reports/handle";
import { isReportId } from "@/reports/id";
import { reportUrl, saveReport } from "@/reports/save";
import type { ReportStore, StoredReport } from "@/reports/store";
import { buildLeadEmail } from "./email";
import { LEAD_KINDS, leadFieldsSchema } from "./schema";
import type { LeadStore, Mailer } from "./store";

export type LeadFailureReason = "disabled" | "invalid_input" | "rate_limited" | "store_error";

export type LeadResponse =
  { ok: true; emailSent: boolean; url: string | null } | { ok: false; reason: LeadFailureReason };

const STATUS: Record<LeadFailureReason, number> = {
  disabled: 503,
  invalid_input: 400,
  rate_limited: 429,
  store_error: 502,
};

export type LeadDeps = {
  leads: LeadStore | null;
  reports: ReportStore | null;
  limiter: RateLimiter | null;
  /** null if email isn't configured: leads are still stored, and the response says emailSent false. */
  mailer: Mailer | null;
  /** A saved report by id (when the visitor already saved one with "Save & share"). */
  loadReport: (id: string) => Promise<StoredReport | null>;
  ctx: EngineContext;
  newId: () => string;
  engineVersion: string;
  pricingCheckedOn: string;
  siteUrl: string | undefined;
  emailTimeoutMs: number;
  /** Short server-side notes: never the email address, company or any key. */
  log: (message: string) => void;
};

const fail = (reason: LeadFailureReason) =>
  Response.json({ ok: false, reason } satisfies LeadResponse, { status: STATUS[reason] });

class EmailTimeout extends Error {}

/**
 * POST /api/leads. Checks, in order: services → body size → honeypot → shape → rate limit → report
 * (reuse the visitor's saved one, or save one from `lines`, recomputed on the server) → store the
 * lead → send the email. A failed email doesn't lose anything: the lead and report are already
 * stored, and the response still carries the report link.
 */
export async function handleLead(request: Request, deps: LeadDeps): Promise<Response> {
  if (!deps.leads || !deps.reports || !deps.limiter) return fail("disabled");

  let raw: unknown;
  try {
    const declared = Number(request.headers.get("content-length") ?? "0");
    if (declared > MAX_BODY_BYTES) return fail("invalid_input");
    const text = await request.text();
    if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return fail("invalid_input");
    raw = JSON.parse(text);
  } catch {
    return fail("invalid_input");
  }

  // Honeypot: a hidden "website" field people never see. Bots that fill it get a normal-looking
  // success, and nothing is stored or sent.
  const honeypot = z.object({ website: z.string() }).safeParse(raw);
  if (honeypot.success && honeypot.data.website.trim() !== "") {
    return Response.json({ ok: true, emailSent: true, url: null } satisfies LeadResponse);
  }

  const body = leadFieldsSchema
    .extend({
      kind: z.enum(LEAD_KINDS),
      lines: z
        .array(workloadLineSchemaFor(deps.ctx.catalog))
        .min(MIN_WORKLOAD_LINES)
        .max(MAX_WORKLOAD_LINES)
        .optional(),
      reportId: z.string().refine(isReportId).optional(),
    })
    .safeParse(raw);
  if (!body.success) return fail("invalid_input");
  const lead = body.data;

  try {
    if (!(await deps.limiter.allow(clientIp(request)))) return fail("rate_limited");
  } catch {
    deps.log("leads: rate limiter unavailable");
    return fail("disabled");
  }

  // The report the email links to.
  let reportId: string | null = null;
  let report: Report | null = null;
  try {
    if (lead.reportId) {
      const stored = await deps.loadReport(lead.reportId);
      if (!stored) return fail("invalid_input");
      reportId = stored.id;
      report = stored.report;
    } else if (lead.lines) {
      const saved = await saveReport(lead.lines, { ...deps, store: deps.reports });
      if (!saved) {
        deps.log("leads: report id collision twice in a row");
        return fail("store_error");
      }
      reportId = saved.id;
      report = saved.report;
    }
    await deps.leads.insert({
      email: lead.email,
      company: lead.company,
      role: lead.role,
      spendBand: lead.spendBand,
      reportId,
      kind: lead.kind,
    });
  } catch (error) {
    // Store errors carry only a Postgres/PostgREST code.
    deps.log(`leads: store failed${error instanceof Error ? `: ${error.message}` : ""}`);
    return fail("store_error");
  }

  const url = reportId ? reportUrl(reportId, deps.siteUrl, request.url) : null;
  let emailSent = false;
  if (deps.mailer) {
    const message = buildLeadEmail({
      kind: lead.kind,
      reportUrl: url,
      report,
      siteUrl: new URL("/", deps.siteUrl ?? request.url).toString(),
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        deps.mailer.send({ to: lead.email, ...message }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new EmailTimeout()), deps.emailTimeoutMs);
        }),
      ]);
      emailSent = true;
    } catch (error) {
      deps.log(
        error instanceof EmailTimeout
          ? "leads: email timed out"
          : `leads: email failed${error instanceof Error ? `: ${error.message}` : ""}`,
      );
    } finally {
      clearTimeout(timer);
    }
  } else {
    deps.log("leads: email not configured; lead stored without sending");
  }

  return Response.json({ ok: true, emailSent, url } satisfies LeadResponse, { status: 201 });
}
