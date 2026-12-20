"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Report, WorkloadLine } from "@/engine/types";
import type { Cta } from "@/results/cta";
import { ogText } from "@/reports/og";
import { LeadForm } from "./LeadForm";
import { SharePanel } from "./SharePanel";
import { useSaveReport } from "./useSaveReport";

type Props = {
  cta: Cta;
  /** The report the CTA is about. */
  report: Report;
  /** The validated lines behind the report: all the server needs (it recomputes the report). */
  workload: readonly WorkloadLine[];
};

/**
 * One call to action. The main button opens an email form (kind per CTA); a smaller link saves and
 * shares the report without an email. If both are used, the form reuses the saved report.
 */
export function CtaBlock({ cta, report, workload }: Props) {
  const [open, setOpen] = useState(false);
  const [leadUrl, setLeadUrl] = useState<string | null>(null);
  const formId = useId();
  const emailRef = useRef<HTMLInputElement>(null);
  const { state, save } = useSaveReport(workload);
  const shareText = ogText(report).title;
  const busy = state.status === "saving";
  const saved = state.status === "saved";

  // Move focus into the form when it opens, so keyboard and screen-reader users land on the email.
  useEffect(() => {
    if (open) emailRef.current?.focus();
  }, [open]);

  return (
    <aside
      aria-label={cta.heading}
      className={
        cta.prominent
          ? "relative rounded-xl bg-emerald-700 p-5 text-white sm:p-6 dark:bg-emerald-800"
          : "relative rounded-xl border border-zinc-200 p-5 sm:p-6 dark:border-zinc-800"
      }
    >
      <p
        className={`text-lg font-semibold ${cta.prominent ? "text-white" : "text-zinc-900 dark:text-zinc-100"}`}
      >
        {cta.heading}
      </p>
      <p
        className={`mt-1 text-sm ${cta.prominent ? "text-emerald-50" : "text-zinc-700 dark:text-zinc-300"}`}
      >
        {cta.body}
      </p>
      {!open && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={formId}
          onClick={() => setOpen(true)}
          className={`mt-4 inline-flex min-h-11 items-center justify-center rounded-md px-4 text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-2 ${
            cta.prominent
              ? "bg-white text-emerald-800 hover:bg-emerald-50 focus-visible:outline-white"
              : "bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:outline-emerald-600"
          }`}
        >
          {cta.button}
        </button>
      )}
      <div id={formId} hidden={!open}>
        {open && (
          <LeadForm
            kind={cta.leadKind}
            submitLabel={cta.submit}
            workload={workload}
            reportId={state.status === "saved" ? state.id : undefined}
            shareText={shareText}
            onAccent={cta.prominent}
            onSaved={setLeadUrl}
            emailRef={emailRef}
          />
        )}
      </div>
      {!saved && !leadUrl && (
        <p className="mt-4 text-sm">
          <button
            type="button"
            aria-busy={busy}
            disabled={busy}
            onClick={() => void save()}
            className={`min-h-11 font-medium underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-70 ${
              cta.prominent
                ? "text-white focus-visible:outline-white"
                : "text-emerald-700 focus-visible:outline-emerald-600 dark:text-emerald-400"
            }`}
          >
            {busy ? "Saving…" : "Save & share this report"}
          </button>
          <span className={cta.prominent ? "text-emerald-50" : "text-zinc-600 dark:text-zinc-400"}>
            {" "}
            — no email needed. Publishes the numbers only, no personal data.
          </span>
        </p>
      )}
      {!leadUrl && <SharePanel state={state} shareText={shareText} onAccent={cta.prominent} />}
    </aside>
  );
}
