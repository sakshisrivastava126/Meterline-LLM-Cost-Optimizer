"use client";

import { useId, useState, type FormEvent, type Ref } from "react";
import type { WorkloadLine } from "@/engine/types";
import type { LeadFailureReason, LeadResponse } from "@/leads/handle";
import {
  MAX_COMPANY,
  MAX_EMAIL,
  MAX_ROLE,
  SPEND_BANDS,
  leadFieldsSchema,
  type LeadKind,
} from "@/leads/schema";
import { SavedLink } from "./SharePanel";

type Props = {
  kind: LeadKind;
  submitLabel: string;
  /** The validated lines behind the results; the server saves the report from them. */
  workload: readonly WorkloadLine[];
  /** Set if the visitor already saved this report with "Save & share", so it isn't saved twice. */
  reportId: string | undefined;
  shareText: string;
  onAccent: boolean;
  /** Called with the report link once the lead is stored. */
  onSaved: (url: string | null) => void;
  emailRef: Ref<HTMLInputElement>;
};

type Status =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "done"; url: string | null; emailSent: boolean }
  | { status: "error"; message: string };

const MESSAGES: Record<LeadFailureReason | "network", string> = {
  invalid_input: "Please check the details above and try again.",
  rate_limited: "Too many requests from this connection in the last hour. Please try again later.",
  disabled: "This isn't available right now. Your numbers are still kept in this browser.",
  store_error: "Something went wrong saving your details. Please try again.",
  network: "Couldn't reach the server. Check your connection and try again.",
};

/**
 * The email form behind each CTA. Shown only after results exist (the brief's rule). Email is the
 * only required field; errors are tied to inputs with aria-describedby, and the outcome is
 * announced from a live region that's always in the DOM.
 */
export function LeadForm(props: Props) {
  const { kind, submitLabel, workload, reportId, shareText, onAccent, onSaved, emailRef } = props;
  const id = useId();
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [website, setWebsite] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ status: "idle" });

  const label = onAccent ? "text-white" : "text-zinc-900 dark:text-zinc-100";
  const hint = onAccent ? "text-emerald-50" : "text-zinc-600 dark:text-zinc-400";
  const input =
    "mt-1 min-h-11 w-full rounded-md border border-zinc-300 bg-white px-3 text-base text-zinc-900 aria-[invalid=true]:border-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status.status === "sending") return;
    const fields = leadFieldsSchema.safeParse({ email, company, role, spendBand });
    if (!fields.success) {
      setEmailError(
        email.trim() === "" ? "Enter your email address." : "Enter a valid email address.",
      );
      document.getElementById(`${id}-email`)?.focus();
      return;
    }
    setEmailError(null);
    setStatus({ status: "sending" });
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          company,
          role,
          spendBand,
          website,
          kind,
          ...(reportId ? { reportId } : { lines: workload }),
        }),
      });
      const data = (await response.json()) as LeadResponse;
      if (data.ok) {
        setStatus({ status: "done", url: data.url, emailSent: data.emailSent });
        onSaved(data.url);
      } else {
        setStatus({ status: "error", message: MESSAGES[data.reason] ?? MESSAGES.store_error });
      }
    } catch {
      setStatus({ status: "error", message: MESSAGES.network });
    }
  }

  const done = status.status === "done";

  return (
    <div className="mt-4">
      {!done && (
        <form noValidate onSubmit={onSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor={`${id}-email`} className={`text-sm font-medium ${label}`}>
              Email <span className={hint}>(required)</span>
            </label>
            <input
              ref={emailRef}
              id={`${id}-email`}
              type="email"
              autoComplete="email"
              required
              maxLength={MAX_EMAIL}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? `${id}-email-error` : undefined}
              className={input}
            />
            {emailError && (
              <p
                id={`${id}-email-error`}
                className={`mt-1 text-sm font-medium ${onAccent ? "text-white" : "text-red-700 dark:text-red-400"}`}
              >
                {emailError}
              </p>
            )}
          </div>
          <div>
            <label htmlFor={`${id}-company`} className={`text-sm font-medium ${label}`}>
              Company <span className={hint}>(optional)</span>
            </label>
            <input
              id={`${id}-company`}
              autoComplete="organization"
              maxLength={MAX_COMPANY}
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className={input}
            />
          </div>
          <div>
            <label htmlFor={`${id}-role`} className={`text-sm font-medium ${label}`}>
              Role <span className={hint}>(optional)</span>
            </label>
            <input
              id={`${id}-role`}
              autoComplete="organization-title"
              maxLength={MAX_ROLE}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className={input}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${id}-spend`} className={`text-sm font-medium ${label}`}>
              Monthly LLM spend <span className={hint}>(optional)</span>
            </label>
            <select
              id={`${id}-spend`}
              value={spendBand}
              onChange={(e) => setSpendBand(e.target.value)}
              className={input}
            >
              <option value="">Prefer not to say</option>
              {SPEND_BANDS.map((band) => (
                <option key={band} value={band}>
                  {band}
                </option>
              ))}
            </select>
          </div>
          {/* Honeypot: hidden from people and assistive tech; bots that fill it are dropped. */}
          <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
            <label htmlFor={`${id}-website`}>Website</label>
            <input
              id={`${id}-website`}
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              aria-busy={status.status === "sending"}
              disabled={status.status === "sending"}
              className={`inline-flex min-h-11 items-center justify-center rounded-md px-4 text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-70 ${
                onAccent
                  ? "bg-white text-emerald-800 hover:bg-emerald-50 focus-visible:outline-white"
                  : "bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:outline-emerald-600"
              }`}
            >
              {status.status === "sending" ? "Sending…" : submitLabel}
            </button>
            <p className={`mt-2 text-sm ${hint}`}>
              We store your email to send this report. It&apos;s never shown on the public report.
            </p>
          </div>
        </form>
      )}
      <div aria-live="polite" className="text-sm">
        {status.status === "error" && (
          <p
            className={`mt-3 rounded-md p-3 ${onAccent ? "bg-emerald-950/60 text-white" : "bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-200"}`}
          >
            {status.message}
          </p>
        )}
        {done && (
          <div className="flex flex-col gap-3">
            <p className={onAccent ? "text-emerald-50" : "text-zinc-700 dark:text-zinc-300"}>
              <strong className={label}>
                {status.emailSent ? "Check your inbox." : "Your details are saved."}
              </strong>{" "}
              {status.emailSent
                ? "We've emailed you the link."
                : "We couldn't send the email just now, so here's your link."}
            </p>
            {status.url && <SavedLink url={status.url} shareText={shareText} onAccent={onAccent} />}
          </div>
        )}
      </div>
    </div>
  );
}
