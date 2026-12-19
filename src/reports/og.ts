import type { Report } from "@/engine/types";

const wholeUsd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const centsUsd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Whole dollars for a share card ("$28,314"); cents below $100 so small bills don't read "$0". */
export function shortUsd(amount: number): string {
  const value = Math.abs(amount) < 0.005 ? 0 : amount;
  return Math.abs(value) < 100 ? centsUsd.format(value) : wholeUsd.format(Math.round(value));
}

export type OgText = {
  /** The big line on the image. */
  headline: string;
  /** Current → optimised monthly, both self-serve. */
  detail: string;
  /** For <title> and og:title. */
  title: string;
  /** For meta description, og:description and twitter:description. */
  description: string;
};

/**
 * Text for a saved report's share image and metadata. Uses self-serve figures only (the committed
 * discount is never in a headline), and when the setup is already efficient it says so instead of
 * showing a savings number.
 */
export function ogText(report: Report): OgText {
  const { totals, flags, assumptions } = report;
  const optimised = totals.currentMonthly - totals.selfServeMonthlySavings;
  if (flags.alreadyEfficient) {
    return {
      headline: "This LLM setup is already efficient",
      detail: `${shortUsd(totals.currentMonthly)}/mo · savings under ${wholeUsd.format(assumptions.minMeaningfulSavingsUsd)}/mo`,
      title: "This LLM setup is already efficient",
      description: `An LLM API workload costing ${shortUsd(totals.currentMonthly)} a month is already efficient: cheaper models, routing, caching and batch pricing would save less than ${shortUsd(assumptions.minMeaningfulSavingsUsd)} a month.`,
    };
  }
  const annual = shortUsd(totals.selfServeAnnualSavings);
  return {
    headline: `Could save ${annual}/yr on LLM APIs`,
    detail: `${shortUsd(totals.currentMonthly)}/mo → ${shortUsd(optimised)}/mo`,
    title: `Could save ${annual} a year on LLM APIs`,
    description: `This LLM API workload could drop from ${shortUsd(totals.currentMonthly)} to ${shortUsd(optimised)} a month (${annual} a year) with cheaper models, routing, prompt caching and batch pricing. See the model-by-model breakdown.`,
  };
}
