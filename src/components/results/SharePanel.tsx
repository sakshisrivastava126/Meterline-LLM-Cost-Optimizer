"use client";

import { useId, useState } from "react";
import { shareLinks } from "@/reports/share";
import type { SaveState } from "./useSaveReport";

type LinkProps = {
  url: string;
  /** Prefilled post text for X. */
  shareText: string;
  /** Colours for the green (prominent) CTA block. */
  onAccent: boolean;
};

/** A saved report's link in a selectable field, a Copy button, and plain share links. */
export function SavedLink({ url, shareText, onAccent }: LinkProps) {
  const [copied, setCopied] = useState(false);
  const inputId = useId();
  const linkClass = onAccent
    ? "font-medium text-white underline underline-offset-2"
    : "font-medium text-emerald-700 underline underline-offset-2 dark:text-emerald-400";
  const links = shareLinks(url, shareText);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Clipboard can be blocked; the link is in a selectable field right next to the button.
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={inputId}>
          Report link
        </label>
        <input
          id={inputId}
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          className="min-h-11 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-3 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <button
          type="button"
          onClick={copy}
          className={`inline-flex min-h-11 shrink-0 items-center justify-center rounded-md px-4 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 ${
            onAccent
              ? "bg-white text-emerald-800 hover:bg-emerald-50 focus-visible:outline-white"
              : "bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:outline-emerald-600"
          }`}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        <a href={url} className={linkClass}>
          Open report
        </a>
        <a href={links.x} target="_blank" rel="noopener noreferrer" className={linkClass}>
          Share on X<span className="sr-only"> (opens in a new tab)</span>
        </a>
        <a href={links.linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}>
          Share on LinkedIn<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    </div>
  );
}

type Props = { state: SaveState } & Omit<LinkProps, "url">;

/**
 * "Save & share" status, announced politely (the live region is always in the DOM so screen
 * readers catch every change), and once saved: the link.
 */
export function SharePanel({ state, shareText, onAccent }: Props) {
  const muted = onAccent ? "text-emerald-50" : "text-zinc-700 dark:text-zinc-300";
  return (
    <div aria-live="polite" className="mt-3 text-sm">
      {state.status === "saving" && <p className={muted}>Saving your report…</p>}
      {state.status === "error" && (
        <p
          className={
            onAccent
              ? "rounded-md bg-emerald-950/60 p-3 text-white"
              : "rounded-md bg-red-50 p-3 text-red-900 dark:bg-red-950 dark:text-red-200"
          }
        >
          {state.message}
        </p>
      )}
      {state.status === "saved" && (
        <div className="flex flex-col gap-3">
          <p className={muted}>
            <strong className={onAccent ? "text-white" : "text-zinc-900 dark:text-zinc-100"}>
              Report saved.
            </strong>{" "}
            Anyone with this link can see it.
          </p>
          <SavedLink url={state.url} shareText={shareText} onAccent={onAccent} />
        </div>
      )}
    </div>
  );
}
