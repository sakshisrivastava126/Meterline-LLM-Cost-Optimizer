import { CHECKED_ON } from "@/data/pricing";
import { TIERS_CHECKED_ON } from "@/data/tiers";
import { formatIsoDate, formatUsd } from "@/engine/format";
import { PROVIDER_LABELS } from "@/engine/labels";
import type { EngineAssumptions, Provider } from "@/engine/types";
import { TASK_OPTIONS } from "@/components/calculator/labels";
import { LATENCY_NOT_MODELLED } from "@/results/notes";

const REPO = "https://github.com/sakshisrivastava126/Meterline-LLM-Cost-Optimizer/blob/main";

const pct = (share: number, digits = 0) => `${(share * 100).toFixed(digits)}%`;

const formatDate = formatIsoDate;

const perProvider = (values: Readonly<Record<Provider, number>>, unit: (n: number) => string) =>
  (Object.keys(PROVIDER_LABELS) as Provider[])
    .map((p) => `${PROVIDER_LABELS[p]} ${unit(values[p])}`)
    .join(", ");

const linkClass = "font-medium text-emerald-700 underline underline-offset-4 dark:text-emerald-400";

/** Every number the report depends on, in plain English. Collapsed by default. */
type Props = {
  assumptions: EngineAssumptions;
  /** Pricing date the report was computed with (a saved report's own); defaults to today's data. */
  pricingCheckedOn?: string;
  /** Tier-data date, or null when unknown (saved reports don't store it, so it's left out). */
  tiersCheckedOn?: string | null;
};

export function Assumptions({
  assumptions: a,
  pricingCheckedOn = CHECKED_ON,
  tiersCheckedOn = TIERS_CHECKED_ON,
}: Props) {
  const items: { term: string; detail: string }[] = [
    {
      term: "Meterline committed pricing",
      detail: `A flat ${pct(a.committedDiscount)} off list price, applied last, to what's left after self-serve changes. Shown separately and never counted in the savings headline.`,
    },
    {
      term: "Routing easy requests",
      detail: `When a workload stays on its model, this share of requests is assumed simple enough for a cheaper model from the same provider: ${TASK_OPTIONS.map((t) => `${t.label} ${pct(a.routingEasyShare[t.value])}`).join(", ")}.`,
    },
    {
      term: "Off-peak pricing (DeepSeek)",
      detail: `For models with off-peak rates, ${pct(a.deepseekPeakShare, 1)} of traffic is assumed to run at peak prices and the rest off-peak.`,
    },
    {
      term: "Prompt cache lifetime",
      detail: `One cache write is assumed to serve reads for: ${perProvider(a.cacheTtlMinutes, (n) => `${n} min`)}. Traffic is assumed steady over a 30-day month.`,
    },
    {
      term: "Shortest prefix that gets cached",
      detail: `${perProvider(a.minCacheablePrefixTokens, (n) => (n === 0 ? "no minimum" : `${n.toLocaleString("en-US")} tokens`))}. Shorter repeated prefixes get no caching savings.`,
    },
    {
      term: "Batch with caching",
      detail: a.batchStacksWithCacheDefault
        ? "The batch discount applies on top of cached-input prices unless the provider says it doesn't (Groq: batched requests lose the caching discount)."
        : "The batch discount is assumed not to apply on top of cached-input prices.",
    },
    {
      term: "When we call it efficient",
      detail: `"Already efficient" means under ${formatUsd(a.minMeaningfulSavingsUsd)} a month of self-serve savings; "high savings" means over ${formatUsd(a.highSavingsUsd)} a month. Meterline pricing doesn't count toward either.`,
    },
    {
      term: "Latency and rate limits",
      detail: LATENCY_NOT_MODELLED,
    },
    {
      term: "Data checked",
      detail:
        `Prices checked against each provider's official pricing page on ${formatDate(pricingCheckedOn)}` +
        (tiersCheckedOn ? `; quality tiers checked on ${formatDate(tiersCheckedOn)}.` : "."),
    },
  ];

  return (
    <details className="rounded-xl border border-zinc-200 p-5 sm:p-6 dark:border-zinc-800">
      <summary className="cursor-pointer text-lg font-semibold text-zinc-900 dark:text-zinc-100">
        Assumptions behind these numbers
      </summary>
      <dl className="mt-4 flex flex-col gap-3 text-sm">
        {items.map((item) => (
          <div key={item.term}>
            <dt className="font-medium text-zinc-900 dark:text-zinc-100">{item.term}</dt>
            <dd className="text-zinc-700 dark:text-zinc-300">{item.detail}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-zinc-700 dark:text-zinc-300">
        Sources:{" "}
        <a href={`${REPO}/PRICING_SOURCES.md`} className={linkClass}>
          pricing sources
        </a>{" "}
        and{" "}
        <a href={`${REPO}/MODEL_TIERS.md`} className={linkClass}>
          model quality tiers
        </a>
        .
      </p>
    </details>
  );
}
