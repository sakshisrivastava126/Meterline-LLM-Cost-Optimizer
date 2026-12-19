import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ResultsView } from "@/components/results/ResultsView";
import { formatIsoDate } from "@/engine/format";
import { ogText } from "@/reports/og";
import { loadReport } from "@/server/reports";

/*
 * Public, read-only view of a saved report. It shows models, volumes and savings, which is exactly
 * what the reports table holds: no names, emails or other personal data are stored (see
 * supabase/migrations/001_reports.sql), so there is nothing to strip before showing it.
 *
 * The id is only known at request time, so the report loads inside <Suspense> (Cache Components);
 * loadReport itself is cached because a saved report never changes.
 */

export async function generateMetadata({ params }: PageProps<"/r/[id]">): Promise<Metadata> {
  const { id } = await params;
  const stored = await loadReport(id).catch(() => null);
  if (!stored) return { title: "Report not found · LLM Cost Optimizer" };
  const text = ogText(stored.report);
  return {
    title: `${text.title} · LLM Cost Optimizer`,
    description: text.description,
    alternates: { canonical: `/r/${id}` },
    // og:image and twitter:image come from opengraph-image.tsx / twitter-image.tsx in this folder.
    openGraph: {
      type: "article",
      siteName: "LLM Cost Optimizer",
      url: `/r/${id}`,
      title: text.title,
      description: text.description,
    },
    twitter: { card: "summary_large_image", title: text.title, description: text.description },
  };
}

export default function ReportPage({ params }: PageProps<"/r/[id]">) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <header>
        <Link
          href="/"
          className="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400"
        >
          LLM Cost Optimizer
        </Link>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-50">
          Saved LLM cost report
        </h1>
      </header>
      <Suspense
        fallback={
          <p aria-busy="true" className="mt-8 min-h-[40rem] text-zinc-600 dark:text-zinc-400">
            Loading the report…
          </p>
        }
      >
        {params.then(({ id }) => (
          <SavedReport id={id} />
        ))}
      </Suspense>
    </main>
  );
}

async function SavedReport({ id }: { id: string }) {
  const stored = await loadReport(id);
  if (!stored) notFound();

  return (
    <>
      <p className="mt-3 text-zinc-700 dark:text-zinc-300">
        This is a snapshot from {formatIsoDate(stored.createdAt)}; prices may have changed. Prices
        checked on {formatIsoDate(stored.pricingCheckedOn)}.
      </p>
      <CheckYourOwn />
      <ResultsView
        report={stored.report}
        lines={stored.lines}
        pricingCheckedOn={stored.pricingCheckedOn}
      />
      <div className="mt-12 rounded-xl border border-zinc-200 p-5 sm:p-6 dark:border-zinc-800">
        <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          What would your own LLM bill look like?
        </p>
        <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
          Free, no login. Your numbers stay in your browser unless you choose to save a report.
        </p>
        <CheckYourOwn />
      </div>
    </>
  );
}

function CheckYourOwn() {
  return (
    <Link
      href="/"
      className="mt-4 inline-flex min-h-11 items-center rounded-md bg-emerald-700 px-4 font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
    >
      Check your own LLM bill →
    </Link>
  );
}
