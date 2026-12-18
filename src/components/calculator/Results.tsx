import type { Ref } from "react";
import { PROVIDER_LABELS } from "@/engine/labels";
import { formatUsd } from "@/engine/format";
import type { LineReport, Report } from "@/engine/types";

const pct = (share: number) => `${Math.round(share * 100)}%`;

/**
 * A line's monthly cost after the changes the user can make alone: the cost going into the
 * committed-discount lever, which always comes last.
 */
const selfServeCost = (line: LineReport) =>
  line.levers.find((l) => l.lever === "committed")?.costBefore ?? line.optimisedMonthly;

type Props = {
  report: Report;
  /** true if the form changed since this report was calculated. */
  stale: boolean;
  headingRef: Ref<HTMLHeadingElement>;
};

export function Results({ report, stale, headingRef }: Props) {
  const { totals, flags, assumptions } = report;

  return (
    <section aria-labelledby="results-heading" className="mt-10 flex flex-col gap-6">
      <h2
        id="results-heading"
        ref={headingRef}
        tabIndex={-1}
        className="text-xl font-semibold text-zinc-900 focus:outline-none dark:text-zinc-100"
      >
        Your results
      </h2>

      {stale && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
          You&apos;ve changed the inputs since this was calculated. Calculate again to update it.
        </p>
      )}

      {flags.alreadyEfficient ? (
        <p className="text-lg text-zinc-900 dark:text-zinc-100">
          <strong>Your setup is already efficient.</strong> The changes we checked would save less
          than {formatUsd(assumptions.minMeaningfulSavingsUsd)} a month on your own.
        </p>
      ) : (
        <p className="text-lg text-zinc-900 dark:text-zinc-100">
          You could save <strong>{formatUsd(totals.selfServeMonthlySavings)} a month</strong> (
          {formatUsd(totals.selfServeAnnualSavings)} a year) with changes you can make yourself.
        </p>
      )}

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Stat label="Current monthly" value={formatUsd(totals.currentMonthly)} />
        <Stat
          label="Optimised monthly"
          value={formatUsd(totals.optimisedMonthly)}
          note="After every change below, including committed pricing."
        />
        <Stat
          label="Self-serve savings / month"
          value={formatUsd(totals.selfServeMonthlySavings)}
          note="Model, routing, caching and batch changes you can make alone."
        />
        <Stat
          label="Annual savings"
          value={formatUsd(totals.selfServeAnnualSavings)}
          note="Self-serve savings × 12. Committed pricing is shown separately below."
        />
      </dl>

      {totals.committedMonthlySavings > 0 && (
        <p className="rounded-md bg-emerald-50 px-4 py-3 text-zinc-900 dark:bg-emerald-950 dark:text-zinc-100">
          + <strong>{formatUsd(totals.committedMonthlySavings)}</strong> a month more with
          Meterline&apos;s committed pricing (assumed {pct(assumptions.committedDiscount)} off
          list).
        </p>
      )}

      <div>
        <h3 className="mb-3 text-base font-semibold text-zinc-900 dark:text-zinc-100">
          By workload
        </h3>
        <ol className="flex flex-col gap-3">
          {report.lines.map((line, i) => (
            <LineResult key={line.lineId} line={line} index={i} />
          ))}
        </ol>
      </div>
    </section>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <dt className="text-sm text-zinc-600 dark:text-zinc-400">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
        {value}
      </dd>
      {note && <dd className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">{note}</dd>}
    </div>
  );
}

function LineResult({ line, index }: { line: LineReport; index: number }) {
  const moved = line.recommendedModel.id !== line.currentModel.id;
  return (
    <li className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">Workload {index + 1}</p>
      <p className="mt-1 text-zinc-900 dark:text-zinc-100">
        {line.currentModel.displayName}{" "}
        <span className="tabular-nums">{formatUsd(line.currentMonthly)}/mo</span>
        <span aria-hidden="true"> → </span>
        <span className="sr-only"> becomes </span>
        <strong>{moved ? line.recommendedModel.displayName : "same model"}</strong>{" "}
        <strong className="tabular-nums">{formatUsd(selfServeCost(line))}/mo</strong>
      </p>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {formatUsd(line.optimisedMonthly)}/mo with committed pricing.
      </p>
      <p className="mt-2 text-sm text-zinc-800 dark:text-zinc-200">{line.headline}</p>
      {line.providerSwitch && (
        <p className="mt-2 inline-block rounded bg-amber-100 px-2 py-1 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          Switches provider: {PROVIDER_LABELS[line.currentModel.provider]} →{" "}
          {PROVIDER_LABELS[line.recommendedModel.provider]} (new API key, re-test your prompts)
        </p>
      )}
    </li>
  );
}
