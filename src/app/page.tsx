import { Suspense } from "react";
import { Calculator } from "@/components/calculator/Calculator";
import { MODELS } from "@/data/pricing";

const PROVIDER_COUNT = new Set(MODELS.map((m) => m.provider)).size;

/*
 * Server Component: the hero is plain server-rendered HTML (fast first paint, indexable). The
 * calculator is browser-only (see Calculator.tsx), so the server sends the Suspense fallback in its
 * place. The fallback reserves roughly the form's height to keep layout shift low.
 *
 * Hero copy is a placeholder until LANDING_COPY.md is written.
 */
export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <header className="mb-8 sm:mb-10">
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          LLM Cost Optimizer · free
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-50">
          Find out what your LLM API bill should be
        </h1>
        <p className="mt-3 text-lg text-zinc-700 dark:text-zinc-300">
          Describe your workloads. We price them across {MODELS.length} models from {PROVIDER_COUNT}{" "}
          providers and show which changes cut your spend, and why.
        </p>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          The calculation runs in your browser. Nothing you enter here is sent to a server.
        </p>
      </header>

      <Suspense fallback={<CalculatorPlaceholder />}>
        <Calculator />
      </Suspense>
    </main>
  );
}

function CalculatorPlaceholder() {
  return (
    <div
      aria-busy="true"
      className="flex min-h-[52rem] items-start rounded-lg border border-zinc-200 p-5 text-zinc-600 sm:min-h-[36rem] dark:border-zinc-800 dark:text-zinc-400"
    >
      Loading the calculator…
    </div>
  );
}
