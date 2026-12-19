"use client";

import { use, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import { useStore } from "zustand";
import { MODELS } from "@/data/pricing";
import { defaultContext } from "@/engine/defaultContext";
import { calculateReport } from "@/engine/engine";
import { MAX_WORKLOAD_LINES } from "@/engine/schema";
import type { Report, WorkloadLine } from "@/engine/types";
import type { ExtractedLine } from "@/intake/toForm";
import { exampleLines } from "@/workload/defaults";
import {
  FIELD_ORDER,
  formFieldFor,
  toWorkloadLines,
  type FormField,
  type FormLine,
} from "@/workload/formValues";
import { workloadStore } from "@/workload/store";
import { IntakeBox } from "./IntakeBox";
import { ResultsView } from "@/components/results/ResultsView";
import { WorkloadLineFields, fieldId } from "./WorkloadLineFields";

type Calculated = {
  report: Report;
  /** The form lines it was calculated from. */
  lines: FormLine[];
  /** The same lines, validated: what saving the report sends to the server. */
  workload: WorkloadLine[];
  /** The same lines as JSON, to tell whether the form has changed since. */
  inputs: string;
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
  const { addLine, removeLine, updateLine, setLines, setLastCalculated, reset } =
    workloadStore.getState();

  /** Show field errors only after the first Calculate, then keep them live as the user fixes them. */
  const [showErrors, setShowErrors] = useState(false);
  // After a reload, results come back by recalculating the saved inputs (never a saved report),
  // and only if those inputs are still valid.
  const [calculated, setCalculated] = useState<Calculated | null>(() =>
    recalculate(workloadStore.getState().lastCalculated),
  );
  /** Focus the results only after the user calculates, not when they're restored on load. */
  const focusResults = useRef(false);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  /**
   * What the AI intake guessed, per line id. Not saved: after a reload the values stay but the
   * badges go, since the user has had the chance to check them.
   */
  const [extracted, setExtracted] = useState<
    Record<string, { estimated: FormField[]; sourceQuote?: string }>
  >({});
  const [reviewing, setReviewing] = useState(false);
  const reviewBanner = useRef<HTMLDivElement>(null);

  const conversion = useMemo(() => toWorkloadLines(lines, MODELS), [lines]);
  const errors = showErrors && !conversion.ok ? conversion.errors : {};
  const formError = showErrors && !conversion.ok ? conversion.formError : undefined;
  const errorCount = Object.values(errors).reduce((n, e) => n + Object.keys(e).length, 0);
  const stale = calculated !== null && calculated.inputs !== JSON.stringify(lines);

  // Move focus to the results after each calculation, for keyboard and screen-reader users (and it
  // scrolls them into view on mobile).
  useEffect(() => {
    if (calculated && focusResults.current) {
      focusResults.current = false;
      resultsHeading.current?.focus();
    }
  }, [calculated]);

  // After an extraction, move focus to the review banner so it's read out first.
  useEffect(() => {
    if (reviewing) reviewBanner.current?.focus();
  }, [reviewing]);

  function onExtracted(result: ExtractedLine[]) {
    setLines(result.map((r) => r.line));
    setExtracted(
      Object.fromEntries(
        result.map((r) => [
          r.line.id,
          { estimated: r.estimated, ...(r.sourceQuote ? { sourceQuote: r.sourceQuote } : {}) },
        ]),
      ),
    );
    setShowErrors(false);
    // New, unchecked values: old results no longer apply, and none are restored after a reload.
    setCalculated(null);
    setLastCalculated(null);
    setReviewing(true);
  }

  /** On any intake failure the manual form takes over: focus its first field. */
  function focusManualForm() {
    const first = workloadStore.getState().lines[0];
    if (first) document.getElementById(fieldId(first.id, "model"))?.focus();
  }

  /** Editing a field counts as checking it, so its "Estimated" badge goes. */
  function onLineChange(id: string, patch: Partial<Omit<FormLine, "id">>) {
    updateLine(id, patch);
    const edited = Object.keys(patch)
      .map(formFieldFor)
      .filter((f): f is FormField => f !== undefined);
    setExtracted((current) => {
      const entry = current[id];
      if (!entry) return current;
      return {
        ...current,
        [id]: { ...entry, estimated: entry.estimated.filter((f) => !edited.includes(f)) },
      };
    });
  }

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
    setReviewing(false);
    const snapshot = [...formLines];
    setLastCalculated(snapshot);
    focusResults.current = true;
    setCalculated({
      report: calculateReport(result.lines, defaultContext),
      lines: snapshot,
      workload: result.lines,
      inputs: JSON.stringify(snapshot),
    });
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    calculate(lines);
  }

  function tryExample() {
    const example = exampleLines();
    setExtracted({});
    setLines(example);
    calculate(example);
  }

  function onReset() {
    reset();
    setExtracted({});
    setReviewing(false);
    setShowErrors(false);
    setCalculated(null);
  }

  return (
    <div>
      <IntakeBox onExtracted={onExtracted} onFailed={focusManualForm} />

      {reviewing && (
        <div
          ref={reviewBanner}
          tabIndex={-1}
          role="status"
          className="mb-4 rounded-md border border-sky-300 bg-sky-50 px-4 py-3 text-zinc-900 focus:outline-none dark:border-sky-800 dark:bg-sky-950 dark:text-zinc-100"
        >
          <p className="font-semibold">Check these values before calculating.</p>
          <p className="mt-1 text-sm">
            The AI filled in {lines.length} {lines.length === 1 ? "workload" : "workloads"} from
            your description. Fields marked &ldquo;Estimated&rdquo; were guessed, not read from your
            text; edit any that are wrong, then click Calculate savings.
          </p>
        </div>
      )}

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
              estimated={extracted[line.id]?.estimated ?? []}
              sourceQuote={extracted[line.id]?.sourceQuote}
              canRemove={lines.length > 1}
              onChange={(patch) => onLineChange(line.id, patch)}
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
        <ResultsView
          report={calculated.report}
          lines={calculated.lines}
          live={{
            stale,
            headingRef: resultsHeading,
            workload: calculated.workload,
            saveKey: calculated.inputs,
          }}
        />
      )}
    </div>
  );
}

/** Report for saved inputs, or null if there are none or they no longer validate. */
function recalculate(formLines: FormLine[] | null): Calculated | null {
  if (!formLines) return null;
  const result = toWorkloadLines(formLines, MODELS);
  if (!result.ok) return null;
  return {
    report: calculateReport(result.lines, defaultContext),
    lines: formLines,
    workload: result.lines,
    inputs: JSON.stringify(formLines),
  };
}
