import { formatUsd } from "@/engine/format";
import type { Report } from "@/engine/types";

/**
 * Which call to action a report gets. The kind is what the next task (saving reports, email
 * capture) will wire up; for now every kind opens a "Coming soon" panel.
 * - talk: big savings: Meterline's committed pricing is worth a conversation.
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
      heading: `Talk to Meterline about capturing ${formatUsd(totals.committedMonthlySavings)}/month more`,
      body: `You can save ${formatUsd(totals.selfServeMonthlySavings)} a month on your own. Meterline's committed pricing takes a further ${formatUsd(totals.committedMonthlySavings)} a month off what's left.`,
      button: "Talk to Meterline",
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
