import type { Ref } from "react";
import { formatUsd } from "@/engine/format";
import type { Report, TaskType, WorkloadLine } from "@/engine/types";
import { pickCta } from "@/results/cta";
import { buildLeverChart } from "@/results/leverChart";
import { TEST_BEFORE_SWITCHING } from "@/results/notes";
import { TASK_OPTIONS } from "@/components/calculator/labels";
import { Assumptions } from "./Assumptions";
import { CtaBlock } from "./CtaBlock";
import { LeverChart } from "./LeverChart";
import { LineCard } from "./LineCard";

const pct = (share: number) => `${Math.round(share * 100)}%`;

/** Calculator-only parts: the stale notice, focus target and the CTAs (which can save the report). */
type Live = {
  /** true if the form changed since this report was calculated. */
  stale: boolean;
  headingRef: Ref<HTMLHeadingElement>;
  /** The validated lines the report was calculated from; what "Save" sends to the server. */
  workload: readonly WorkloadLine[];
  /** Changes with every calculation, so a previous save's link isn't shown for new numbers. */
  saveKey: string;
};

type Props = {
  report: Report;
  /** The lines this report was calculated from (same order as report.lines), for task labels. */
  lines: readonly { taskType: TaskType }[];
  /** Omitted on a saved report page: read-only, written about "this workload", no CTAs. */
  live?: Live;
  /** A saved report's own pricing date (defaults to the current pricing data's). */
  pricingCheckedOn?: string;
};

/**
 * The full results page. Every headline number is self-serve (changes the user can make alone);
 * Meterline's committed discount is always shown separately and never added to the headline.
 */
export function ResultsView({ report, lines, live, pricingCheckedOn }: Props) {
  const { totals, flags, assumptions } = report;
  const selfServeOptimised = totals.currentMonthly - totals.selfServeMonthlySavings;
  const cta = pickCta(report);
  const chart = buildLeverChart(report);

  return (
    <section aria-labelledby="results-heading" className="mt-12 flex flex-col gap-8">
      <div>
        <h2
          id="results-heading"
          ref={live?.headingRef}
          tabIndex={-1}
          className="text-sm font-semibold tracking-wide text-emerald-700 uppercase focus:outline-none dark:text-emerald-400"
        >
          {live ? "Your results" : "Results"}
        </h2>

        {live?.stale && (
          <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
            You&apos;ve changed the inputs since this was calculated. Calculate again to update it.
          </p>
        )}

        {flags.alreadyEfficient ? (
          <p className="mt-3 text-2xl leading-snug font-semibold text-zinc-900 sm:text-3xl dark:text-zinc-50">
            {live ? "Your" : "This"} setup is already efficient.{" "}
            <span className="font-normal text-zinc-700 dark:text-zinc-300">
              The changes we checked would save less than{" "}
              {formatUsd(assumptions.minMeaningfulSavingsUsd)} a month, so we won&apos;t pretend
              otherwise.
            </span>
          </p>
        ) : (
          <p className="mt-3 text-2xl leading-snug font-semibold text-zinc-900 sm:text-3xl dark:text-zinc-50">
            {live ? "You" : "This workload"} could save{" "}
            <span className="text-emerald-700 tabular-nums dark:text-emerald-400">
              {formatUsd(totals.selfServeMonthlySavings)}
            </span>{" "}
            a month —{" "}
            <span className="tabular-nums">{formatUsd(totals.selfServeAnnualSavings)}</span> a year.
          </p>
        )}
        {!flags.alreadyEfficient && (
          <p className="mt-1 text-zinc-700 dark:text-zinc-300">
            {live
              ? "With changes you can make yourself, at list prices."
              : "With changes the team can make itself, at list prices."}
          </p>
        )}
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{TEST_BEFORE_SWITCHING}</p>
      </div>

      <dl
        className={`grid grid-cols-1 gap-3 ${flags.alreadyEfficient ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}
      >
        <Stat label="Current monthly" value={formatUsd(totals.currentMonthly)} />
        <Stat
          label="Optimised monthly"
          value={formatUsd(selfServeOptimised)}
          accent={!flags.alreadyEfficient}
        />
        {!flags.alreadyEfficient && (
          <Stat label="Annual savings" value={formatUsd(totals.selfServeAnnualSavings)} />
        )}
      </dl>

      {totals.committedMonthlySavings > 0 && (
        <p className="-mt-4 text-zinc-700 dark:text-zinc-300">
          +{" "}
          <strong className="text-zinc-900 tabular-nums dark:text-zinc-100">
            {formatUsd(totals.committedMonthlySavings)}
          </strong>{" "}
          a month more with Meterline&apos;s committed pricing (assumed{" "}
          {pct(assumptions.committedDiscount)} off list). Not included above.
        </p>
      )}

      {live && cta.prominent && (
        <CtaBlock key={live.saveKey} cta={cta} report={report} workload={live.workload} />
      )}

      <LeverChart data={chart} />

      <div>
        <h3 className="mb-3 text-lg font-semibold text-zinc-900 dark:text-zinc-100">By workload</h3>
        <ol className="flex flex-col gap-4">
          {report.lines.map((line, i) => (
            <LineCard
              key={line.lineId}
              line={line}
              index={i}
              taskLabel={TASK_OPTIONS.find((t) => t.value === lines[i]?.taskType)?.label}
            />
          ))}
        </ol>
      </div>

      <Assumptions
        assumptions={assumptions}
        pricingCheckedOn={pricingCheckedOn}
        tiersCheckedOn={live ? undefined : null}
      />

      {live && !cta.prominent && (
        <CtaBlock key={live.saveKey} cta={cta} report={report} workload={live.workload} />
      )}
    </section>
  );
}

function Stat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
      <dt className="text-sm text-zinc-600 dark:text-zinc-400">{label}</dt>
      <dd
        className={`mt-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-[2rem] ${accent ? "text-emerald-700 dark:text-emerald-400" : "text-zinc-900 dark:text-zinc-50"}`}
      >
        {value}
      </dd>
    </div>
  );
}
