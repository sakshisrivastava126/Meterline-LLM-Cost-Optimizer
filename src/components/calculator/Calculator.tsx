"use client";

import { use, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import { useStore } from "zustand";
import { MODELS } from "@/data/pricing";
import { defaultContext } from "@/engine/defaultContext";
import { calculateReport } from "@/engine/engine";
import { MAX_WORKLOAD_LINES } from "@/engine/schema";
import type { Report } from "@/engine/types";
import { exampleLines } from "@/workload/defaults";
import { FIELD_ORDER, toWorkloadLines, type FormLine } from "@/workload/formValues";
import { workloadStore } from "@/workload/store";
import { Results } from "./Results";
import { WorkloadLineFields, fieldId } from "./WorkloadLineFields";

type Calculated = {
  report: Report;
  /** The form lines it was calculated from, as JSON. */ inputs: string;
};

const buttonBase =
  "inline-flex min-h-11 items-center justify-center rounded-md px-4 text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-50";
const primaryButton = `${buttonBase} bg-emerald-700 text-white hover:bg-emerald-800`;
const secondaryButton = `${buttonBase} border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800`;

/**
 * The workload form and its results. Browser-only: the saved form lives in localStorage, which the
 * server can't see, so rendering it on the server would produce HTML (default lines) that doesn't
 * match the first browser render (saved lines): a hydration mismatch. `use(browser())` makes this
 * component suspend during server rendering, so the server sends the <Suspense> fallback from
 * page.tsx and the browser renders the real form once, from the restored store.
 */
export function Calculator() {
  use(
    browser("The workload form is restored from localStorage, which only exists in the browser."),
  );

  const lines = useStore(workloadStore, (s) => s.lines);
  // Actions never change, so read them once instead of subscribing.
  const { addLine, removeLine, updateLine, setLines, reset } = workloadStore.getState();

  /** Show field errors only after the first Calculate, then keep them live as the user fixes them. */
  const [showErrors, setShowErrors] = useState(false);
  const [calculated, setCalculated] = useState<Calculated | null>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);

  const conversion = useMemo(() => toWorkloadLines(lines, MODELS), [lines]);
  const errors = showErrors && !conversion.ok ? conversion.errors : {};
  const formError = showErrors && !conversion.ok ? conversion.formError : undefined;
  const errorCount = Object.values(errors).reduce((n, e) => n + Object.keys(e).length, 0);
  const stale = calculated !== null && calculated.inputs !== JSON.stringify(lines);

  // Move focus to the results after each calculation, for keyboard and screen-reader users (and it
  // scrolls them into view on mobile).
  useEffect(() => {
    if (calculated) resultsHeading.current?.focus();
  }, [calculated]);

  function calculate(formLines: readonly FormLine[]) {
    const result = toWorkloadLines(formLines, MODELS);
    if (!result.ok) {
      setShowErrors(true);
      // The inputs already exist in the DOM, so the first invalid one can be focused right away.
      const first = formLines.find((l) => result.errors[l.id]);
      const field = first && FIELD_ORDER.find((f) => result.errors[first.id]?.[f]);
      if (first && field) document.getElementById(fieldId(first.id, field))?.focus();
      return;
    }
    setShowErrors(false);
    setCalculated({
      report: calculateReport(result.lines, defaultContext),
      inputs: JSON.stringify(formLines),
    });
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    calculate(lines);
  }

  function tryExample() {
    const example = exampleLines();
    setLines(example);
    calculate(example);
  }

  function onReset() {
    reset();
    setShowErrors(false);
    setCalculated(null);
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={tryExample} className={secondaryButton}>
          Try an example
        </button>
        <button
          type="button"
          onClick={onReset}
          className="min-h-11 rounded-md px-3 text-base font-medium text-zinc-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600 dark:text-zinc-300"
        >
          Reset
        </button>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Saved in this browser only.</p>
      </div>

      <form onSubmit={onSubmit} noValidate aria-label="Your LLM workloads">
        <div className="flex flex-col gap-4">
          {lines.map((line, i) => (
            <WorkloadLineFields
              key={line.id}
              line={line}
              index={i}
              errors={errors[line.id] ?? {}}
              canRemove={lines.length > 1}
              onChange={(patch) => updateLine(line.id, patch)}
              onRemove={() => removeLine(line.id)}
            />
          ))}
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={addLine}
            disabled={lines.length >= MAX_WORKLOAD_LINES}
            className={secondaryButton}
          >
            Add another workload
          </button>
          <button type="submit" className={`${primaryButton} sm:ml-auto`}>
            Calculate savings
          </button>
        </div>
        {lines.length >= MAX_WORKLOAD_LINES && (
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            That&apos;s the maximum of {MAX_WORKLOAD_LINES} workloads.
          </p>
        )}

        {/* Announced to screen readers when it appears; the fields themselves carry the details. */}
        <div role="alert" className="mt-3 text-sm font-medium text-red-700 dark:text-red-400">
          {formError ??
            (errorCount > 0
              ? `Fix ${errorCount} ${errorCount === 1 ? "field" : "fields"} above to calculate.`
              : null)}
        </div>
      </form>

      {calculated && (
        <Results report={calculated.report} stale={stale} headingRef={resultsHeading} />
      )}
    </div>
  );
}
