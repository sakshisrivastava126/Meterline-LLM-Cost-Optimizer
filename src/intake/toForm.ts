import { newLineId } from "@/workload/defaults";
import { formFieldFor, type FormField, type FormLine } from "@/workload/formValues";
import type { IntakeLine } from "./schema";

/** A form line from the intake, with the fields to badge as "estimated". */
export type ExtractedLine = { line: FormLine; estimated: FormField[]; sourceQuote?: string };

/** 0.8 → "80", 0.125 → "12.5": percentages as the form shows them, at most one decimal. */
const pct = (share: number) => String(Math.round(share * 1000) / 10);

/**
 * Turns validated intake lines into form lines (new ids, numbers as text, shares as percentages)
 * and maps each inferred WorkloadLine field to the form field that shows it.
 */
export function intakeToForm(lines: readonly IntakeLine[]): ExtractedLine[] {
  return lines.map((l) => ({
    line: {
      id: newLineId(),
      provider: l.provider,
      modelId: l.modelId,
      taskType: l.taskType,
      quality: l.quality,
      requestsPerMonth: l.requestsPerMonth.toLocaleString("en-US"),
      avgInputTokens: l.avgInputTokens.toLocaleString("en-US"),
      avgOutputTokens: l.avgOutputTokens.toLocaleString("en-US"),
      repeatedPrefixPct: pct(l.repeatedPrefixShare),
      deferrablePct: pct(l.deferrableShare),
    },
    estimated: [
      ...new Set(l.inferred.map(formFieldFor).filter((f): f is FormField => f !== undefined)),
    ],
    ...(l.sourceQuote ? { sourceQuote: l.sourceQuote } : {}),
  }));
}
