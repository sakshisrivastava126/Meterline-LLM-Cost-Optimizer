"use client";

import { useId, useState } from "react";
import type { Report } from "@/engine/types";
import type { Cta, CtaKind } from "@/results/cta";

type Props = {
  cta: Cta;
  /** The report the CTA is about; the next task sends it with a saved report or signup. */
  report: Report;
  /**
   * Called when the button is pressed. Not wired yet: saving reports and email capture are the next
   * task, so for now the button only opens a "Coming soon" panel.
   */
  onAction?: (kind: CtaKind, report: Report) => void;
};

export function CtaBlock({ cta, report, onAction }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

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
        {cta.body}
      </p>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((o) => !o);
          onAction?.(cta.kind, report);
        }}
        className={`mt-4 inline-flex min-h-11 items-center justify-center rounded-md px-4 text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-2 ${
          cta.prominent
            ? "bg-white text-emerald-800 hover:bg-emerald-50 focus-visible:outline-white"
            : "bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:outline-emerald-600"
        }`}
      >
        {cta.button}
      </button>
      <div
        id={panelId}
        hidden={!open}
        className={`mt-3 rounded-md p-3 text-sm ${cta.prominent ? "bg-emerald-900/60 text-emerald-50" : "bg-zinc-100 text-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"}`}
      >
        <strong>Coming soon.</strong> This isn&apos;t live yet. Your workload stays saved in this
        browser, so you can come back to these numbers.
      </div>
    </aside>
  );
}
