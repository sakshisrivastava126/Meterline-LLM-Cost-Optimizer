import { formatUsd } from "@/engine/format";
import { PROVIDER_LABELS } from "@/engine/labels";
import type { LineReport, QualityTier } from "@/engine/types";
import { LEVER_LABELS, SELF_SERVE_LEVERS } from "@/results/leverChart";
import { TEST_BEFORE_SWITCHING } from "@/results/notes";

const TIER_LABELS: Record<QualityTier, string> = {
  frontier: "Frontier",
  strong: "Strong",
  basic: "Basic",
  not_recommended: "Not recommended",
};

/** Cost after the user's own changes: what goes into the committed lever, which is always last. */
export const selfServeCost = (line: LineReport) =>
  line.levers.find((l) => l.lever === "committed")?.costBefore ?? line.optimisedMonthly;

type Props = {
  line: LineReport;
  index: number;
  /** e.g. "Chat / assistant", from the form the report was calculated from. */
  taskLabel?: string;
};

export function LineCard({ line, index, taskLabel }: Props) {
  const title = `Workload ${index + 1}`;
  const after = selfServeCost(line);
  const saved = Math.max(0, line.currentMonthly - after);
  const moved = line.recommendedModel.id !== line.currentModel.id;
  const leverSavings = SELF_SERVE_LEVERS.map((lever) => ({
    lever,
    savings: line.levers.find((l) => l.lever === lever)?.savings ?? 0,
  }));
  const committed = line.levers.find((l) => l.lever === "committed")?.savings ?? 0;
  // The engine's headline falls back to the committed-discount sentence when nothing self-serve
  // saves money; on this card that's covered above, so explain why the model stays instead.
  const reason =
    saved >= 0.005
      ? line.headline
      : (line.levers.find((l) => l.lever === "downgrade")?.reason ?? line.headline);

  return (
    <li className="rounded-xl border border-zinc-200 p-5 sm:p-6 dark:border-zinc-800">
      <h4 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
        {title}
        {taskLabel && (
          <span className="font-normal text-zinc-600 dark:text-zinc-400"> · {taskLabel}</span>
        )}
      </h4>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
        <div>
          <p className="text-xs font-medium tracking-wide text-zinc-600 uppercase dark:text-zinc-400">
            Today
          </p>
          <p className="mt-0.5 text-zinc-900 dark:text-zinc-100">{line.currentModel.displayName}</p>
          <p className="text-xl font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
            {formatUsd(line.currentMonthly)}
            <span className="text-sm font-normal text-zinc-600 dark:text-zinc-400">/mo</span>
          </p>
        </div>
        <p aria-hidden="true" className="hidden text-2xl text-zinc-400 sm:block">
          →
        </p>
        <div>
          <p className="text-xs font-medium tracking-wide text-zinc-600 uppercase dark:text-zinc-400">
            Recommended
          </p>
          <p className="mt-0.5 text-zinc-900 dark:text-zinc-100">
            {moved ? line.recommendedModel.displayName : `Stay on ${line.currentModel.displayName}`}
          </p>
          <p className="text-xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatUsd(after)}
            <span className="text-sm font-normal text-zinc-600 dark:text-zinc-400">/mo</span>
          </p>
        </div>
      </div>

      <p className="mt-4 text-sm font-medium text-zinc-900 dark:text-zinc-100">
        {saved >= 0.005 ? (
          <>
            Saves <span className="tabular-nums">{formatUsd(saved)}</span> a month without Meterline
          </>
        ) : (
          "No savings from self-serve changes"
        )}
        {committed >= 0.005 && (
          <span className="font-normal text-zinc-600 dark:text-zinc-400">
            {" "}
            (+ <span className="tabular-nums">{formatUsd(committed)}</span> with Meterline pricing)
          </span>
        )}
      </p>
      <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">{reason}</p>

      {line.providerSwitch && (
        <p className="mt-3 inline-block rounded bg-amber-100 px-2 py-1 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          Switches provider: {PROVIDER_LABELS[line.currentModel.provider]} →{" "}
          {PROVIDER_LABELS[line.recommendedModel.provider]} (new API key, re-test your prompts)
        </p>
      )}

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
        {leverSavings.map(({ lever, savings }) => (
          <div key={lever} className="flex flex-col">
            <dt className="text-zinc-600 dark:text-zinc-400">{LEVER_LABELS[lever]}</dt>
            <dd className="text-zinc-900 tabular-nums dark:text-zinc-100">
              {savings >= 0.005 ? formatUsd(savings) : "$0"}
            </dd>
          </div>
        ))}
      </dl>

      {line.options.length > 0 && (
        <>
          <h5 className="mt-5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Cheapest models that meet the quality bar
          </h5>
          {/* Scrolls inside the card on narrow screens, never the page. Focusable so keyboard
              users can scroll it too. */}
          <div
            role="region"
            aria-label={`${title}: model options`}
            tabIndex={0}
            className="mt-2 overflow-x-auto rounded-lg border border-zinc-200 focus-visible:outline-2 focus-visible:outline-emerald-600 dark:border-zinc-800"
          >
            <table className="w-full min-w-[36rem] text-left text-sm">
              <caption className="sr-only">
                {title}: top {line.options.length} models by monthly cost
              </caption>
              <thead className="bg-zinc-50 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Model
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Monthly cost
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Quality tier
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Trade-off
                  </th>
                </tr>
              </thead>
              <tbody className="text-zinc-900 dark:text-zinc-100">
                {line.options.map((o) => {
                  const recommended = o.id === line.recommendedModel.id;
                  return (
                    <tr
                      key={o.id}
                      className={`border-t border-zinc-200 align-top dark:border-zinc-800 ${recommended ? "bg-emerald-50 dark:bg-emerald-950/40" : ""}`}
                    >
                      <th scope="row" className="px-3 py-2 font-medium">
                        {o.displayName}
                        {recommended && (
                          <span className="ml-2 inline-block rounded bg-emerald-700 px-1.5 py-0.5 text-xs font-semibold text-white">
                            Recommended
                          </span>
                        )}
                      </th>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatUsd(o.monthlyCost)}
                      </td>
                      <td className="px-3 py-2">
                        {o.qualityTier ? TIER_LABELS[o.qualityTier] : "Not rated"}
                      </td>
                      <td className="px-3 py-2 text-zinc-700 dark:text-zinc-300">{o.tradeOff}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
            Monthly cost of this workload on each model at list price, before caching, batch and
            Meterline pricing.
          </p>
        </>
      )}

      <p className="mt-4 text-sm text-zinc-700 dark:text-zinc-300">
        <strong className="font-medium text-zinc-900 dark:text-zinc-100">
          Test before switching:
        </strong>{" "}
        {TEST_BEFORE_SWITCHING}
      </p>
    </li>
  );
}
