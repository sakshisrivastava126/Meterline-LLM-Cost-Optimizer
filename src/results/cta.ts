import { formatUsd } from "@/engine/format";
import type { Report } from "@/engine/types";

/**
 * Which call to action a report gets. The kind is what the next task (saving reports, email
 * capture) will wire up; for now every kind opens a "Coming soon" panel.
 * - talk: big savings: Meterline's gateway can deliver them without the migration work, plus
 *   committed pricing on top. Framed around the full self-serve figure, not just the discount.
 * - price_alerts: already efficient: no invented savings, offer to tell them when prices drop.
 * - save: everything else.
 */
export type CtaKind = "talk" | "price_alerts" | "save";

export type Cta = {
  kind: CtaKind;
  heading: string;
  body: string;
  button: string;
  /** true for the high-savings case: shown right under the headline numbers, not at the end. */
  prominent: boolean;
};

export function pickCta(report: Report): Cta {
  const { flags, totals } = report;
  if (flags.highSavings) {
    return {
      kind: "talk",
      heading: "Capture these savings without the migration work",
      body: `Meterline's gateway routes each request to the cheapest model that meets your quality bar — so you get the ${formatUsd(totals.selfServeMonthlySavings)}/month above without rewriting your integration — plus about ${formatUsd(totals.committedMonthlySavings)}/month more from committed pricing (assumed ${Math.round(report.assumptions.committedDiscount * 100)}% off list).`,
      button: "Book a call with Meterline",
      prominent: true,
    };
  }
  if (flags.alreadyEfficient) {
    return {
      kind: "price_alerts",
      heading: "Tell me when prices drop for my stack",
      body: "Your setup is already efficient today. Model prices change often; we can let you know when a change would save you money.",
      button: "Tell me when prices drop",
      prominent: false,
    };
  }
  return {
    kind: "save",
    heading: "Save this report",
    body: "Keep these numbers and the reasoning behind them to share with your team.",
    button: "Save this report",
    prominent: false,
  };
}
