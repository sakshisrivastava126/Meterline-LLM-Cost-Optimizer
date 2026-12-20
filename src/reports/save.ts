import { calculateReport } from "@/engine/engine";
import type { EngineContext, Report, WorkloadLine } from "@/engine/types";
import type { ReportStore } from "./store";

/** What saving a report needs; shared by POST /api/reports and POST /api/leads. */
export type ReportSaver = {
  store: ReportStore;
  ctx: EngineContext;
  newId: () => string;
  engineVersion: string;
  pricingCheckedOn: string;
};

/** Client line ids are free text: replace them so nothing the visitor typed is stored or published. */
export const normaliseLines = (lines: readonly WorkloadLine[]): WorkloadLine[] =>
  lines.map((line, i) => ({ ...line, id: `line-${i + 1}` }));

/**
 * Recomputes the report on the server from validated lines (never trusting numbers from the browser)
 * and stores it. Returns null if two random ids in a row were taken (72-bit ids make that practically
 * impossible); throws on store errors.
 */
export async function saveReport(
  lines: readonly WorkloadLine[],
  s: ReportSaver,
): Promise<{ id: string; report: Report; lines: WorkloadLine[] } | null> {
  const clean = normaliseLines(lines);
  const report = calculateReport(clean, s.ctx);
  for (let attempt = 0; attempt < 2; attempt++) {
    const id = s.newId();
    const result = await s.store.insert({
      id,
      lines: clean,
      report,
      engineVersion: s.engineVersion,
      pricingCheckedOn: s.pricingCheckedOn,
      promptVersion: null,
    });
    if (result === "ok") return { id, report, lines: clean };
  }
  return null;
}

/** Public URL of a saved report: SITE_URL if set, otherwise the request's own origin. */
export const reportUrl = (id: string, siteUrl: string | undefined, requestUrl: string) =>
  new URL(`/r/${id}`, siteUrl ?? requestUrl).toString();
