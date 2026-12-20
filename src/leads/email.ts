import { formatUsd } from "@/engine/format";
import type { Report } from "@/engine/types";
import type { LeadKind } from "./schema";

/** Escapes text for HTML. Templates only contain our own text and URLs, but escape anyway. */
const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** The headline savings sentence, self-serve only (same rules as the results page). */
export function savingsSentence(report: Report): string {
  const { totals, flags, assumptions } = report;
  if (flags.alreadyEfficient) {
    return `Your setup is already efficient: the changes we checked would save less than ${formatUsd(assumptions.minMeaningfulSavingsUsd)} a month.`;
  }
  return `You could save ${formatUsd(totals.selfServeMonthlySavings)} a month (${formatUsd(totals.selfServeAnnualSavings)} a year) with changes you can make yourself, at list prices.`;
}

type Input = {
  kind: LeadKind;
  /** The saved report's public URL, or null if there is no report. */
  reportUrl: string | null;
  report: Report | null;
  /** Home page URL, linked when there is no report. */
  siteUrl: string;
};

export type LeadEmail = { subject: string; html: string; text: string };

/**
 * Subject, HTML and plain-text bodies for each kind. Plain and accessible: real headings and link
 * text, no images, no tracking pixels or tracked links.
 */
export function buildLeadEmail({ kind, reportUrl, report, siteUrl }: Input): LeadEmail {
  const content: Record<LeadKind, { subject: string; paragraphs: string[]; linkLabel: string }> = {
    save_report: {
      subject: "Your LLM cost report",
      paragraphs: [
        "Here's the LLM cost report you saved.",
        ...(report ? [savingsSentence(report)] : []),
      ],
      linkLabel: "Open your report",
    },
    meterline_call: {
      subject: "Thanks — Meterline will be in touch",
      paragraphs: [
        "Thanks for your interest. Meterline will be in touch about capturing these savings without the migration work.",
        ...(report ? [savingsSentence(report)] : []),
      ],
      linkLabel: "Open your report",
    },
    price_alert: {
      subject: "You're on the list",
      paragraphs: ["We'll email you if prices change for your stack."],
      linkLabel: "Open your report",
    },
  };
  const c = content[kind];
  const link = reportUrl ?? siteUrl;
  const label = reportUrl ? c.linkLabel : "Open LLM Cost Optimizer";
  const footer =
    "You're getting this because you asked for it on LLM Cost Optimizer. We store your email to send this report. It's never shown on the public report.";

  const text = [
    c.subject,
    "",
    ...c.paragraphs.flatMap((p) => [p, ""]),
    `${label}: ${link}`,
    "",
    "—",
    footer,
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(c.subject)}</title></head>
<body style="margin:0;padding:24px;background:#ffffff;color:#18181b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;font-size:16px;line-height:1.5">
<main style="max-width:560px;margin:0 auto">
<h1 style="font-size:22px;margin:0 0 16px">${esc(c.subject)}</h1>
${c.paragraphs.map((p) => `<p style="margin:0 0 16px">${esc(p)}</p>`).join("\n")}
<p style="margin:24px 0"><a href="${esc(link)}" style="color:#047857;font-weight:600">${esc(label)}</a></p>
<p style="margin:0 0 24px;font-size:14px;color:#52525b">Or copy this link: ${esc(link)}</p>
<hr style="border:none;border-top:1px solid #e4e4e7;margin:24px 0">
<p style="margin:0;font-size:13px;color:#52525b">${esc(footer)}</p>
</main>
</body>
</html>`;

  return { subject: c.subject, html, text };
}
