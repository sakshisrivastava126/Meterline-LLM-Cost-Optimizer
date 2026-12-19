import { formatUsd } from "@/engine/format";
import { formatShare as pct, type LeverChartData } from "@/results/leverChart";

/** One plain-English sentence with every number, used as the chart's accessible name. */
export function chartSummary(data: LeverChartData): string {
  const saving = data.bars.filter((b) => b.savings > 0);
  const zero = data.bars.filter((b) => b.savings === 0).map((b) => b.label);
  const parts =
    saving.length > 0
      ? `Savings you can make yourself: ${formatUsd(data.selfServeTotal)} a month. ${saving
          .map((b) => `${b.label} ${formatUsd(b.savings)} (${pct(b.share)})`)
          .join(", ")}.`
      : "None of the four changes saves money on this workload.";
  const zeros = zero.length > 0 && saving.length > 0 ? ` ${zero.join(" and ")}: $0.` : "";
  const committed =
    data.committed.savings > 0
      ? ` Separately, Meterline's committed pricing would save ${formatUsd(data.committed.savings)} a month.`
      : "";
  return `${parts}${zeros}${committed}`;
}

/**
 * Horizontal bars, hand-built in SVG (no chart library). Each bar's width is its share of the
 * self-serve total. Every bar also has its label, amount and percentage as text, so nothing
 * depends on colour; the same numbers are in the "View as table" disclosure.
 */
export function LeverChart({ data }: { data: LeverChartData }) {
  return (
    <figure className="rounded-xl border border-zinc-200 p-5 sm:p-6 dark:border-zinc-800">
      <figcaption className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
        Where the savings come from
      </figcaption>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        Monthly savings from each change you can make yourself, and its share of the total.
      </p>

      <div role="img" aria-label={chartSummary(data)} className="mt-5 flex flex-col gap-4">
        {data.bars.map((bar) => (
          <div key={bar.lever}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                {bar.label}
              </span>
              <span className="text-sm text-zinc-900 tabular-nums dark:text-zinc-100">
                {bar.savings > 0 ? (
                  <>
                    <strong className="font-semibold">{formatUsd(bar.savings)}</strong>
                    <span className="text-zinc-600 dark:text-zinc-400"> · {pct(bar.share)}</span>
                  </>
                ) : (
                  <span className="text-zinc-600 dark:text-zinc-400">$0</span>
                )}
              </span>
            </div>
            {bar.savings > 0 ? (
              <svg
                viewBox="0 0 100 4"
                preserveAspectRatio="none"
                className="mt-1.5 h-3 w-full overflow-visible"
                aria-hidden="true"
                focusable="false"
              >
                <rect
                  x="0"
                  y="0"
                  width="100"
                  height="4"
                  rx="1"
                  className="fill-zinc-200 dark:fill-zinc-800"
                />
                {/* At least a sliver, so a small but real saving is still visible. */}
                <rect
                  x="0"
                  y="0"
                  width={Math.max(bar.share * 100, 1)}
                  height="4"
                  rx="1"
                  className="fill-emerald-600 dark:fill-emerald-500"
                />
              </svg>
            ) : (
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{bar.zeroReason}</p>
            )}
          </div>
        ))}

        {data.committed.savings > 0 && (
          <div className="border-t border-dashed border-zinc-300 pt-4 dark:border-zinc-700">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Meterline&apos;s offer: committed pricing
              </span>
              <span className="text-sm font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                + {formatUsd(data.committed.savings)}
              </span>
            </div>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {pct(data.committed.discount)} off list price on what&apos;s left after your own
              changes. Not included in the total above.
            </p>
          </div>
        )}
      </div>

      <details className="mt-5 text-sm">
        <summary className="cursor-pointer font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">
          View as table
        </summary>
        <table className="mt-3 w-full text-left tabular-nums">
          <caption className="sr-only">Monthly savings by change</caption>
          <thead className="text-zinc-600 dark:text-zinc-400">
            <tr>
              <th scope="col" className="py-1 pr-3 font-medium">
                Change
              </th>
              <th scope="col" className="py-1 pr-3 text-right font-medium">
                Monthly savings
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Share of self-serve
              </th>
            </tr>
          </thead>
          <tbody className="text-zinc-900 dark:text-zinc-100">
            {data.bars.map((bar) => (
              <tr key={bar.lever} className="border-t border-zinc-200 dark:border-zinc-800">
                <th scope="row" className="py-1.5 pr-3 font-normal">
                  {bar.label}
                </th>
                <td className="py-1.5 pr-3 text-right">{formatUsd(bar.savings)}</td>
                <td className="py-1.5 text-right">{pct(bar.share)}</td>
              </tr>
            ))}
            <tr className="border-t border-zinc-300 font-semibold dark:border-zinc-700">
              <th scope="row" className="py-1.5 pr-3">
                Self-serve total
              </th>
              <td className="py-1.5 pr-3 text-right">{formatUsd(data.selfServeTotal)}</td>
              <td className="py-1.5 text-right">{data.selfServeTotal > 0 ? "100%" : "0%"}</td>
            </tr>
            <tr className="border-t border-dashed border-zinc-300 dark:border-zinc-700">
              <th scope="row" className="py-1.5 pr-3 font-normal">
                Meterline committed pricing (separate)
              </th>
              <td className="py-1.5 pr-3 text-right">{formatUsd(data.committed.savings)}</td>
              <td className="py-1.5 text-right">n/a</td>
            </tr>
          </tbody>
        </table>
      </details>
    </figure>
  );
}
