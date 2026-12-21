"use client";

import { useState, type FormEvent } from "react";
import { z } from "zod";
import { MODELS } from "@/data/pricing";
import type { IntakeFailureReason } from "@/intake/handle";
import { parseIntakeOutput } from "@/intake/schema";
import { intakeToForm, type ExtractedLine } from "@/intake/toForm";

const MAX_CHARS = 2000;
const MIN_CHARS = 10;
/** The server gives up after 8s; allow for the network on top. */
const CLIENT_TIMEOUT_MS = 15_000;

const FALLBACK = "Fill in the form below instead; it works the same.";

/** What the user sees for each failure. Every message points to the manual form. */
const MESSAGES: Record<IntakeFailureReason | "network", string> = {
  disabled: `The AI helper is switched off right now. ${FALLBACK}`,
  invalid_input: `Describe your workload in ${MIN_CHARS} to ${MAX_CHARS.toLocaleString("en-US")} characters, or fill in the form below.`,
  rate_limited: `You've used the AI helper a lot in a short time. Try again in a minute, or fill in the form below.`,
  cap_reached: `Our AI helper has hit today's limit. ${FALLBACK}`,
  timeout: `The AI helper took too long to answer. Try again, or fill in the form below.`,
  llm_error: `The AI helper ran into a problem. Try again, or fill in the form below.`,
  invalid_output: `The AI helper's answer didn't fit the form, so we didn't use it. Try rephrasing, or fill in the form below.`,
  network: `We couldn't reach the AI helper. ${FALLBACK}`,
};

const reasonSchema = z.enum([
  "disabled",
  "invalid_input",
  "rate_limited",
  "cap_reached",
  "timeout",
  "llm_error",
  "invalid_output",
]);
const responseSchema = z.union([
  z.object({ ok: z.literal(true), lines: z.unknown(), promptVersion: z.string() }),
  z.object({ ok: z.literal(false), reason: reasonSchema }),
]);

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "failed"; reason: IntakeFailureReason | "network" };

/** Calls /api/intake. Never throws; any problem becomes a failure reason. */
async function extract(
  text: string,
): Promise<
  { ok: true; lines: ExtractedLine[] } | { ok: false; reason: IntakeFailureReason | "network" }
> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  try {
    const res = await fetch("/api/intake", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });
    const body = responseSchema.safeParse(await res.json());
    if (!body.success) return { ok: false, reason: "network" };
    if (!body.data.ok) return { ok: false, reason: body.data.reason };
    // Checked again here (the server already did) so the browser never fills the form from
    // anything that isn't a valid intake answer.
    const parsed = parseIntakeOutput({ lines: body.data.lines }, MODELS);
    return parsed.ok
      ? { ok: true, lines: intakeToForm(parsed.lines) }
      : { ok: false, reason: "invalid_output" };
  } catch {
    return { ok: false, reason: "network" };
  } finally {
    clearTimeout(timer);
  }
}

type Props = {
  /** Fill the form with these lines and show the review banner. */
  onExtracted: (lines: ExtractedLine[]) => void;
  /** Move focus to the manual form. */
  onFailed: () => void;
};

/**
 * Plain-English intake. The text stays in the box whatever happens, so a failed attempt can be
 * retried or edited. The AI only fills the form; it never calculates.
 */
export function IntakeBox({ onExtracted, onFailed }: Props) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const loading = status.kind === "loading";
  const length = text.trim().length;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    if (length < MIN_CHARS || length > MAX_CHARS) {
      setStatus({ kind: "failed", reason: "invalid_input" });
      onFailed();
      return;
    }
    setStatus({ kind: "loading" });
    const result = await extract(text);
    if (result.ok) {
      setStatus({ kind: "idle" });
      onExtracted(result.lines);
    } else {
      setStatus({ kind: "failed", reason: result.reason });
      onFailed();
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      aria-labelledby="intake-label"
      className="mb-8 rounded-lg border border-zinc-200 bg-zinc-50 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <label
        id="intake-label"
        htmlFor="intake-text"
        className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
      >
        Describe your workload in plain English
      </label>
      <p id="intake-help" className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        For example: &ldquo;A support bot on GPT-4-class models, about 40k chats a month, long
        system prompt, and a nightly job that tags 200k tickets.&rdquo; The AI only fills in the
        form below; you check it before anything is calculated.
      </p>
      <textarea
        id="intake-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={MAX_CHARS}
        rows={4}
        aria-describedby="intake-help intake-privacy intake-count"
        className="mt-3 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
      />
      {/* Matches the FAQ in LANDING_COPY.md: intake uses the Gemini API free tier. */}
      <p id="intake-privacy" className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
        Your description is sent to Google Gemini (free tier), which may use it to improve its
        models. Don&rsquo;t include confidential details.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <p id="intake-count" className="text-sm text-zinc-600 tabular-nums dark:text-zinc-400">
          {text.length.toLocaleString("en-US")} / {MAX_CHARS.toLocaleString("en-US")} characters
        </p>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-emerald-700 px-4 text-base font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Extracting…" : "Extract"}
        </button>
      </div>
      {/* Polite live region: announces progress and failures without stealing focus. */}
      <p aria-live="polite" className="mt-2 text-sm">
        {loading && (
          <span className="text-zinc-700 dark:text-zinc-300">Extracting your workloads…</span>
        )}
        {status.kind === "failed" && (
          <span className="font-medium text-red-700 dark:text-red-400">
            {MESSAGES[status.reason]}
          </span>
        )}
      </p>
    </form>
  );
}
