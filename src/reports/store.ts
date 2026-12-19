import type { Report, WorkloadLine } from "@/engine/types";

/**
 * A saved report as the server writes it. There is deliberately no email, name, company or IP here:
 * the reports table holds workload numbers only (leads get their own table in the next task).
 */
export type NewReport = {
  id: string;
  lines: WorkloadLine[];
  /** Always computed on the server from `lines`; never taken from the request. */
  report: Report;
  engineVersion: string;
  /** CHECKED_ON of the pricing data the report was computed with (YYYY-MM-DD). */
  pricingCheckedOn: string;
  /** Intake prompt version, when the lines came from the plain-English intake. Not sent yet. */
  promptVersion: string | null;
};

export type StoredReport = NewReport & { createdAt: string };

export interface ReportStore {
  /** "duplicate_id" if the id is already taken (the caller retries with a new one). Throws on other errors. */
  insert(report: NewReport): Promise<"ok" | "duplicate_id">;
}
