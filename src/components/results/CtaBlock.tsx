"use client";

import { useId, useState } from "react";
import type { Report, WorkloadLine } from "@/engine/types";
import type { Cta, CtaKind } from "@/results/cta";
import { ogText } from "@/reports/og";
import { SharePanel } from "./SharePanel";
import { useSaveReport } from "./useSaveReport";

type Props = {
  cta: Cta;
  /** The report the CTA is about. */
  report: Report;
  /** The validated lines behind the report: all that "Save" sends (the server recomputes). */
  workload: readonly WorkloadLine[];
  /**
   * Called when the main button is pressed. Not wired yet for the Meterline call and price-alert
   * CTAs (email capture is the next task), which still open a "Coming soon" panel.
   */
  onAction?: (kind: CtaKind, report: Report) => void;
};

/** What saving publishes, said where the user decides (keeps the hero's promise true). */
const SAVE_NOTE =
  "Saving publishes this workload's numbers (models, volumes, costs) at a link anyone can open. No name, email or other personal data is stored.";

export function CtaBlock({ cta, report, workload, onAction }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const { state, save } = useSaveReport(workload);
  const isSave = cta.kind === "save";
  const busy = state.status === "saving";
  const saved = state.status === "saved";

  return (
    <aside
      aria-label={cta.heading}
      className={
        cta.prominent
          ? "rounded-xl bg-emerald-700 p-5 text-white sm:p-6 dark:bg-emerald-800"
          : "rounded-xl border border-zinc-200 p-5 sm:p-6 dark:border-zinc-800"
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
        {isSave ? `${cta.body} ${SAVE_NOTE}` : cta.body}
      </p>
      <button
        type="button"
        {...(isSave ? { "aria-busy": busy } : { "aria-expanded": open, "aria-controls": panelId })}
        disabled={isSave && (busy || saved)}
        onClick={() => {
          onAction?.(cta.kind, report);
          if (isSave) void save();
          else setOpen((o) => !o);
        }}
        className={`mt-4 inline-flex min-h-11 items-center justify-center rounded-md px-4 text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-70 ${
          cta.prominent
            ? "bg-white text-emerald-800 hover:bg-emerald-50 focus-visible:outline-white"
            : "bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:outline-emerald-600"
        }`}
      >
        {isSave && busy ? "Saving…" : isSave && saved ? "Saved" : cta.button}
      </button>
      {!isSave && (
        <>
          <div
            id={panelId}
            hidden={!open}
            className={`mt-3 rounded-md p-3 text-sm ${cta.prominent ? "bg-emerald-900/60 text-emerald-50" : "bg-zinc-100 text-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"}`}
          >
            <strong>Coming soon.</strong> This isn&apos;t live yet. Your workload stays saved in
            this browser, so you can come back to these numbers.
          </div>
          {!saved && (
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
              <span
                className={cta.prominent ? "text-emerald-50" : "text-zinc-600 dark:text-zinc-400"}
              >
                {" "}
                — publishes the numbers only, no personal data.
              </span>
            </p>
          )}
        </>
      )}
      <SharePanel state={state} shareText={ogText(report).title} onAccent={cta.prominent} />
    </aside>
  );
}
