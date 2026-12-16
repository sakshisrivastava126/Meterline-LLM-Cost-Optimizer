import type { z } from "zod";
import type { providerSchema, qualitySchema, taskTypeSchema, workloadLineSchema } from "./schema";

/*
 * Core engine types.
 *
 * Types for data that arrives from outside the engine (anything a user or the LLM supplies)
 * are inferred from the Zod schemas in `schema.ts`, so validation and typing share one
 * definition. Types for data we author ourselves (pricing, engine output) are plain TypeScript.
 *
 * Money is always USD. Token prices are per 1,000,000 tokens ("per MTok").
 */

/** An API provider we price. "groq" is the hosted open-weight provider. */
export type Provider = z.infer<typeof providerSchema>;

/** A model's position within its own provider's lineup (not a cross-provider quality tier). */
export type ModelTierLevel = "flagship" | "mid" | "small";

/** Published list pricing for one model, with where it came from. All prices in USD per 1M tokens. */
export type ModelPrice = {
  /** Provider's API model id, e.g. as used in the `model` request field. */
  id: string;
  provider: Provider;
  /** Human-readable name shown in the UI. */
  displayName: string;
  tierLevel: ModelTierLevel;
  /** USD per 1M input tokens (standard, uncached, non-batch). */
  inputPerMTok: number;
  /** USD per 1M output tokens (standard, non-batch). */
  outputPerMTok: number;
  /** USD per 1M tokens written to the prompt cache; null if the provider has no cache-write charge or no caching. */
  cacheWritePerMTok: number | null;
  /** USD per 1M tokens read from the prompt cache; null if the provider offers no prompt caching. */
  cacheReadPerMTok: number | null;
  /** Batch API discount as a fraction of list price (0.5 = 50% off); null if no batch API. */
  batchDiscount: number | null;
  /** Official pricing page the numbers were taken from. */
  sourceUrl: string;
  /** Date the prices were checked against `sourceUrl`, "YYYY-MM-DD". */
  checkedOn: string;
};

/** What a workload line is used for; quality tiers are defined per task type. */
export type TaskType = z.infer<typeof taskTypeSchema>;

/** How much quality the user will trade for cost: stay frontier, good enough, or cheapest that works. */
export type QualityRequirement = z.infer<typeof qualitySchema>;

/**
 * One use case on one current model, with monthly volume and token shape.
 * Shares are fractions 0–1; token counts are per-request averages.
 */
export type WorkloadLine = z.infer<typeof workloadLineSchema>;

/** A cost-saving lever the engine can apply to a line. */
export type LeverName = "downgrade" | "routing" | "caching" | "batch" | "committed";

/**
 * The effect of one lever on one line, in USD per month.
 * `costBefore` is the cost after all earlier levers were applied, so savings never double-count.
 */
export type LeverResult = {
  lever: LeverName;
  /** Monthly USD cost going into this lever. */
  costBefore: number;
  /** Monthly USD cost after this lever. */
  costAfter: number;
  /** costBefore − costAfter, in USD per month. */
  savings: number;
  /** One plain-English sentence explaining the change (shown to the user). */
  reason: string;
};
