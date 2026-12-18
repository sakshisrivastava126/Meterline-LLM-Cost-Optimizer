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

/**
 * Cross-provider quality tier of a model for one task type (see MODEL_TIERS.md):
 * frontier = best-in-class; strong = good enough for typical production use; basic = simple
 * versions of the task only; not_recommended = documented weakness or no evidence.
 */
export type QualityTier = "frontier" | "strong" | "basic" | "not_recommended";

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
  /**
   * USD per 1M tokens written to the prompt cache.
   * null = no separate write price (writes billed as normal input, e.g. automatic caching), or no caching,
   * or unverified (then the field is listed in `unverified`).
   */
  cacheWritePerMTok: number | null;
  /** USD per 1M tokens read from the prompt cache; null if no prompt caching (or unverified, see `unverified`). */
  cacheReadPerMTok: number | null;
  /** Batch API discount as a fraction of list price (0.5 = 50% off); null if no batch API (or unverified). */
  batchDiscount: number | null;
  /**
   * Whether the batch discount applies on top of cache-read pricing. false = batch tokens are all
   * billed at the batch rate, cached or not (Groq). Left undefined where the provider doesn't say;
   * the cost engine must decide the default for undefined explicitly.
   */
  batchStacksWithCache?: boolean;
  /** Official pricing page the numbers were taken from. */
  sourceUrl: string;
  /** Date the prices were checked against `sourceUrl`, "YYYY-MM-DD". */
  checkedOn: string;
  /**
   * Higher rates that apply when a request's input exceeds a threshold. The top-level prices are the
   * standard (shorter-prompt) rates; the engine can switch to these when avgInputTokens is above the threshold.
   */
  longContext?: LongContextPricing;
  /**
   * Cheaper rates during a provider's off-peak hours (DeepSeek-style). Top-level prices stay the
   * peak rates; the window itself is described in `notes`. USD per 1M tokens.
   */
  offPeak?: OffPeakPricing;
  /** Explicit-cache storage, USD per 1M cached tokens per hour (Gemini-style). Absent if not charged or not published. */
  cacheStoragePerMTokHour?: number;
  /**
   * Fields set to null (or left out) because the official page was ambiguous. Lets code and tests tell
   * "provider doesn't offer this" apart from "we couldn't confirm it". Each has a TODO(verify) in the data.
   */
  unverified?: readonly UnverifiableField[];
  /** Pricing quirks the numbers alone don't capture (off-peak windows, stacking rules, upcoming changes). */
  notes?: readonly string[];
};

/** Rates above a prompt-length threshold. USD per 1M tokens. */
export type LongContextPricing = {
  /** Applies when a request's input tokens exceed this number. */
  aboveInputTokens: number;
  inputPerMTok: number;
  outputPerMTok: number;
  cacheReadPerMTok: number | null;
};

/** Off-peak rates. USD per 1M tokens. */
export type OffPeakPricing = {
  inputPerMTok: number;
  outputPerMTok: number;
  cacheReadPerMTok: number | null;
};

/** ModelPrice fields that may be left unconfirmed pending a manual check. */
export type UnverifiableField = "cacheWritePerMTok" | "cacheReadPerMTok" | "batchDiscount";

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

/* ---------------------------------------------------------------------------------------------
 * Cost engine inputs and outputs
 * ------------------------------------------------------------------------------------------- */

/**
 * Tunable numbers the engine depends on. Each value is shown to the user with the report.
 * See DEFAULT_ASSUMPTIONS in `assumptions.ts` for the values and the reasoning behind them.
 */
export type EngineAssumptions = {
  /** Flat discount off list price for committed capacity (0.2 = 20% off). */
  committedDiscount: number;
  /** Share of a line's requests easy enough for a smaller model, per task type (0–1). */
  routingEasyShare: Readonly<Record<TaskType, number>>;
  /**
   * Share of traffic billed at peak rates for models with `offPeak` pricing (0–1). Named after
   * DeepSeek, the only provider with off-peak rates today; applied to any model with `offPeak`.
   */
  deepseekPeakShare: number;
  /** How long one cache write is assumed to serve reads, per provider, in minutes. */
  cacheTtlMinutes: Readonly<Record<Provider, number>>;
  /** Shortest repeated prefix (tokens) the provider will cache; shorter prefixes get no caching savings. */
  minCacheablePrefixTokens: Readonly<Record<Provider, number>>;
  /** What `ModelPrice.batchStacksWithCache` means when a model leaves it undefined. */
  batchStacksWithCacheDefault: boolean;
  /** Below this self-serve monthly saving (USD) the report is flagged "already efficient". */
  minMeaningfulSavingsUsd: number;
  /** Above this self-serve monthly saving (USD) the report is flagged "high savings". */
  highSavingsUsd: number;
};

/**
 * Everything the engine needs besides the workload, injected so tests can use small fixture
 * catalogs. Production wiring lives in `defaultContext.ts`.
 */
export type EngineContext = {
  catalog: readonly ModelPrice[];
  /** Ids of models good enough for this task at this quality bar (from MODEL_TIERS). */
  eligibleModels: (taskType: TaskType, quality: QualityRequirement) => readonly string[];
  /**
   * Optional: a model's quality tier for a task type, plus one line of independent evidence.
   * Used to break cost ties (higher tier wins) and to label the top-3 options.
   */
  tierInfo?: (modelId: string, taskType: TaskType) => TierInfo | undefined;
  assumptions: EngineAssumptions;
};

/** What the engine needs to know about a model's quality tier for one task type. */
export type TierInfo = {
  tier: QualityTier;
  /** Short independent evidence, e.g. "LMArena WebDev: #7 of 172"; omitted if there is none. */
  evidence?: string;
};

/** A model as shown in the report. */
export type ModelRef = {
  id: string;
  provider: Provider;
  displayName: string;
};

/** One row of the "cheapest eligible models" comparison table. */
export type ModelOption = ModelRef & {
  tierLevel: ModelTierLevel;
  /** Quality tier for this line's task type (MODEL_TIERS.md), when the context provides one. */
  qualityTier?: QualityTier;
  /** Monthly USD cost of this line's volumes on this model, before any other lever. */
  monthlyCost: number;
  /** true if this option is from a different provider than the line's current model. */
  providerSwitch: boolean;
  /** One line on what choosing this option trades off (provider, tier, evidence, residency). */
  tradeOff: string;
};

/** The engine's result for one workload line. All money is USD per month, unrounded. */
export type LineReport = {
  lineId: string;
  currentModel: ModelRef;
  currentMonthly: number;
  /** Model the line should run on after the downgrade lever (same as current if no downgrade). */
  recommendedModel: ModelRef;
  /**
   * true if the recommended model is from a different provider (new API key, prompt re-testing).
   * The UI shows this as its own note; the lever reasons don't repeat it.
   */
  providerSwitch: boolean;
  /** Set when the routing lever sends part of the traffic to a cheaper model. */
  routedTo?: ModelRef & { share: number };
  /** Exactly five results, in lever order: downgrade, routing, caching, batch, committed. */
  levers: readonly LeverResult[];
  optimisedMonthly: number;
  /** Up to three cheapest eligible models for this line, cheapest first. */
  options: readonly ModelOption[];
  /** One plain-English sentence summarising the biggest change. */
  headline: string;
};

/** The engine's result for a whole workload. */
export type Report = {
  lines: readonly LineReport[];
  totals: {
    currentMonthly: number;
    optimisedMonthly: number;
    /** Savings the user can make on their own: downgrade + routing + caching + batch. */
    selfServeMonthlySavings: number;
    /** Savings from Meterline's committed-capacity discount (the committed lever). */
    committedMonthlySavings: number;
    /** Total of both: selfServeMonthlySavings + committedMonthlySavings = current − optimised. */
    monthlySavings: number;
    /** monthlySavings × 12. */
    annualSavings: number;
    /** selfServeMonthlySavings × 12: the yearly figure the results page shows. */
    selfServeAnnualSavings: number;
    /** Each lever's savings summed across lines; adds up to monthlySavings. */
    savingsByLever: Readonly<Record<LeverName, number>>;
  };
  flags: {
    /** selfServeMonthlySavings < assumptions.minMeaningfulSavingsUsd (committed discount excluded). */
    alreadyEfficient: boolean;
    /** selfServeMonthlySavings > assumptions.highSavingsUsd (committed discount excluded). */
    highSavings: boolean;
  };
  /** The assumptions this report was computed with, so the UI can show them. */
  assumptions: EngineAssumptions;
};
