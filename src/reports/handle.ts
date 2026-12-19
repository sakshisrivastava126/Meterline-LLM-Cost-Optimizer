import { z } from "zod";
import { calculateReport } from "@/engine/engine";
import { workloadLineSchemaFor, MAX_WORKLOAD_LINES, MIN_WORKLOAD_LINES } from "@/engine/schema";
import type { EngineContext, WorkloadLine } from "@/engine/types";
import { clientIp } from "@/intake/handle";
import type { RateLimiter } from "@/intake/limits";
import type { ReportStore } from "./store";

export type SaveFailureReason = "disabled" | "invalid_input" | "rate_limited" | "store_error";

export type SaveResponse =
  { ok: true; id: string; url: string } | { ok: false; reason: SaveFailureReason };

const STATUS: Record<SaveFailureReason, number> = {
  disabled: 503,
  invalid_input: 400,
  rate_limited: 429,
  store_error: 502,
};

/** Far above any valid body (10 lines are ~3 KB), small enough to refuse abuse cheaply. */
export const MAX_BODY_BYTES = 50_000;

/** Everything the handler needs, injected. `null` services mean "not available": fail closed. */
export type SaveReportDeps = {
  store: ReportStore | null;
  limiter: RateLimiter | null;
  ctx: EngineContext;
  newId: () => string;
  engineVersion: string;
  pricingCheckedOn: string;
  /** Absolute origin for share URLs (SITE_URL); falls back to the request's own origin. */
  siteUrl: string | undefined;
  /** Logs a short server-side note: never request contents or keys. */
  log: (message: string) => void;
};

const fail = (reason: SaveFailureReason) =>
  Response.json({ ok: false, reason } satisfies SaveResponse, { status: STATUS[reason] });

/**
 * POST /api/reports. Checks, in order: services → body size → body shape → rate limit → recompute →
 * store. Only `lines` is read from the body; anything else the client sends (a report, totals, extra
 * fields on a line) is dropped, and the report is recomputed here, so nobody can publish made-up
 * savings under our URL.
 */
export async function handleSaveReport(request: Request, deps: SaveReportDeps): Promise<Response> {
  if (!deps.store || !deps.limiter) return fail("disabled");

  // Body: size first (header, then actual bytes), then shape.
  let lines: WorkloadLine[];
  try {
    const declared = Number(request.headers.get("content-length") ?? "0");
    if (declared > MAX_BODY_BYTES) return fail("invalid_input");
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return fail("invalid_input");
    const body = z
      .object({
        lines: z
          .array(workloadLineSchemaFor(deps.ctx.catalog))
          .min(MIN_WORKLOAD_LINES)
          .max(MAX_WORKLOAD_LINES),
      })
      .safeParse(JSON.parse(raw));
    if (!body.success) return fail("invalid_input");
    // Client ids are free text; replace them so nothing the visitor typed is stored or published.
    lines = body.data.lines.map((line, i) => ({ ...line, id: `line-${i + 1}` }));
  } catch {
    return fail("invalid_input");
  }

  try {
    if (!(await deps.limiter.allow(clientIp(request)))) return fail("rate_limited");
  } catch {
    deps.log("reports: rate limiter unavailable");
    return fail("disabled");
  }

  const report = calculateReport(lines, deps.ctx);

  // 72-bit ids make a clash practically impossible; one retry covers it anyway.
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const id = deps.newId();
      const result = await deps.store.insert({
        id,
        lines,
        report,
        engineVersion: deps.engineVersion,
        pricingCheckedOn: deps.pricingCheckedOn,
        promptVersion: null,
      });
      if (result === "ok") {
        const url = new URL(`/r/${id}`, deps.siteUrl ?? request.url).toString();
        return Response.json({ ok: true, id, url } satisfies SaveResponse, { status: 201 });
      }
    }
    deps.log("reports: id collision twice in a row");
  } catch (error) {
    // Our store's errors carry only a Postgres/PostgREST code, never row values or keys.
    deps.log(`reports: store insert failed${error instanceof Error ? `: ${error.message}` : ""}`);
  }
  return fail("store_error");
}
