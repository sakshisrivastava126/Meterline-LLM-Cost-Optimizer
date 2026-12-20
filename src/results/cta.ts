import { formatUsd } from "@/engine/format";
import type { Report } from "@/engine/types";
import type { LeadKind } from "@/leads/schema";

/**
 * Which call to action a report gets. Each opens an inline email form that submits `leadKind`.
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
  /** Opens the email form. */
  button: string;
  /** The form's submit button. */
  submit: string;
  leadKind: LeadKind;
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
      submit: "Request a call",
      leadKind: "meterline_call",
      prominent: true,
    };
  }
  if (flags.alreadyEfficient) {
    return {
      kind: "price_alerts",
      heading: "Tell me when prices drop for my stack",
      body: "Your setup is already efficient today. Model prices change often; we can let you know when a change would save you money.",
      button: "Tell me when prices drop",
      submit: "Notify me",
      leadKind: "price_alert",
      prominent: false,
    };
  }
  return {
    kind: "save",
    heading: "Save this report",
    body: "Keep these numbers and the reasoning behind them to share with your team.",
    button: "Save this report",
    submit: "Email me the report",
    leadKind: "save_report",
    prominent: false,
  };
}
