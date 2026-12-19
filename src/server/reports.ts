import "server-only";
import { cacheLife } from "next/cache";
import { isReportId } from "@/reports/id";
import { parseReportRow, REPORT_COLUMNS } from "@/reports/row";
import type { ReportStore, StoredReport } from "@/reports/store";
import { getSupabase } from "./supabase";

/** Postgres "unique_violation" error code. */
const UNIQUE_VIOLATION = "23505";

export function supabaseReportStore(): ReportStore {
  const db = getSupabase();
  return {
    async insert(r) {
      const { error } = await db.from("reports").insert({
        id: r.id,
        lines: r.lines,
        report: r.report,
        engine_version: r.engineVersion,
        pricing_checked_on: r.pricingCheckedOn,
        prompt_version: r.promptVersion,
      });
      if (!error) return "ok";
      if (error.code === UNIQUE_VIOLATION) return "duplicate_id";
      // The code only: Postgres messages can echo values.
      throw new Error(`reports insert failed (${error.code})`);
    },
  };
}

/**
 * A saved report by id, or null if there is none. Saved reports never change, so results are cached
 * for the longest preset; errors (database down, not configured) are thrown and never cached.
 */
export async function loadReport(id: string): Promise<StoredReport | null> {
  "use cache";
  cacheLife("max");
  if (!isReportId(id)) return null;
  const { data, error } = await getSupabase()
    .from("reports")
    .select(REPORT_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`reports select failed (${error.code})`);
  return data ? parseReportRow(data) : null;
}
