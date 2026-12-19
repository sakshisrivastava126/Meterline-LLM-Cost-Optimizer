import { LEVER_ORDER } from "@/engine/engine";
import type { LeverName, Report } from "@/engine/types";

/** The four levers a user can pull alone; `committed` is Meterline's offer and is kept apart. */
export type SelfServeLever = Exclude<LeverName, "committed">;

export const SELF_SERVE_LEVERS: readonly SelfServeLever[] = LEVER_ORDER.filter(
  (l): l is SelfServeLever => l !== "committed",
);

export const LEVER_LABELS: Record<LeverName, string> = {
  downgrade: "Cheaper model",
  routing: "Routing easy requests",
  caching: "Prompt caching",
  batch: "Batch API",
  committed: "Meterline committed pricing",
};

export type LeverBar = {
  lever: SelfServeLever;
  label: string;
  /** Monthly USD saved by this lever across all lines. */
  savings: number;
  /** savings ÷ total self-serve savings, 0–1 (0 when nothing is saved at all). */
  share: number;
  /** For a $0 lever: why it didn't apply. Absent when the lever saved something. */
  zeroReason?: string;
};

export type LeverChartData = {
  /** Self-serve levers, largest saving first; $0 levers last, in lever order. */
  bars: LeverBar[];
  selfServeTotal: number;
  /** Meterline's committed discount, never mixed into the bars or their percentages. */
  committed: { savings: number; discount: number };
};

/** Savings below half a cent are float noise, not a saving. */
const EPSILON = 0.005;

/**
 * Why a lever saved nothing. One line: that line's own reason. Several lines: their reason if they
 * all agree; otherwise a pointer to the per-workload breakdown rather than a misleading pick.
 */
function zeroReasonFor(report: Report, lever: SelfServeLever): string {
  const reasons = [
    ...new Set(
      report.lines.flatMap((l) => l.levers.filter((r) => r.lever === lever).map((r) => r.reason)),
    ),
  ];
  if (reasons.length === 1 && reasons[0]) return reasons[0];
  return "Didn't apply to any workload; see each workload below for why.";
}

/**
 * Chart data for the lever breakdown. Pure: the component only draws what this returns.
 * Percentages are of the self-serve total, so the bars always add up to 100% of what the user can
 * save alone; the committed discount is reported separately and never included.
 */
export function buildLeverChart(report: Report): LeverChartData {
  const raw = SELF_SERVE_LEVERS.map((lever) => ({
    lever,
    savings: Math.max(0, report.totals.savingsByLever[lever]),
  }));
  const selfServeTotal = raw.reduce((sum, b) => sum + b.savings, 0);
  const bars = raw
    .map(({ lever, savings }): LeverBar => {
      const saved = savings >= EPSILON;
      return {
        lever,
        label: LEVER_LABELS[lever],
        savings: saved ? savings : 0,
        share: saved && selfServeTotal > 0 ? savings / selfServeTotal : 0,
        ...(saved ? {} : { zeroReason: zeroReasonFor(report, lever) }),
      };
    })
    // Stable sort: equal savings (e.g. all the $0 levers) keep lever order.
    .sort((a, b) => b.savings - a.savings);
  return {
    bars,
    selfServeTotal,
    committed: {
      savings: Math.max(0, report.totals.committedMonthlySavings),
      discount: report.assumptions.committedDiscount,
    },
  };
}

/** A share as a whole percentage; a real but tiny share reads "<1%" rather than a misleading "0%". */
export function formatShare(share: number): string {
  if (share > 0 && share < 0.005) return "<1%";
  return `${Math.round(share * 100)}%`;
}
