import { z } from "zod";
import type { Report } from "@/engine/types";
import { workloadSchema } from "@/engine/schema";
import type { StoredReport } from "./store";

/**
 * The stored report JSON was computed by our own server, so it isn't re-validated field by field;
 * this only checks it has the shape the page reads, so a damaged row shows a 404 instead of crashing.
 */
const reportShape = z.custom<Report>(
  (value) =>
    typeof value === "object" &&
    value !== null &&
    Array.isArray((value as { lines?: unknown }).lines) &&
    typeof (value as { totals?: unknown }).totals === "object" &&
    typeof (value as { flags?: unknown }).flags === "object" &&
    typeof (value as { assumptions?: unknown }).assumptions === "object",
);

const rowSchema = z.object({
  id: z.string(),
  created_at: z.string(),
  lines: workloadSchema,
  report: reportShape,
  engine_version: z.string().nullable(),
  pricing_checked_on: z.string().nullable(),
  prompt_version: z.string().nullable(),
});

/** Columns to select; matches rowSchema. */
export const REPORT_COLUMNS =
  "id, created_at, lines, report, engine_version, pricing_checked_on, prompt_version";

/** A database row → StoredReport, or null if it doesn't have the expected shape. */
export function parseReportRow(row: unknown): StoredReport | null {
  const parsed = rowSchema.safeParse(row);
  if (!parsed.success) return null;
  const r = parsed.data;
  return {
    id: r.id,
    createdAt: r.created_at,
    lines: r.lines,
    report: r.report,
    engineVersion: r.engine_version ?? "unknown",
    pricingCheckedOn: r.pricing_checked_on ?? "unknown",
    promptVersion: r.prompt_version,
  };
}
