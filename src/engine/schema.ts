import { z } from "zod";

/**
 * Zod schemas for user-supplied workload data.
 *
 * These are the single source of truth for the shapes that come from outside the engine
 * (the manual form, localStorage, the LLM intake, report URLs). The matching TypeScript
 * types in `types.ts` are derived from them with `z.infer`, so the two can never drift.
 */

/** Upper bounds: generous enough for real workloads, tight enough to reject typos and abuse. */
export const MAX_REQUESTS_PER_MONTH = 1_000_000_000;
export const MAX_TOKENS_PER_REQUEST = 2_000_000;
export const MIN_WORKLOAD_LINES = 1;
export const MAX_WORKLOAD_LINES = 10;

/** API providers we price. "groq" is the hosted open-weight provider (Llama-family models). */
export const providerSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
]);

/** The six task types from the brief; quality tiers in MODEL_TIERS.md are set per task type. */
export const taskTypeSchema = z.enum([
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic",
]);

/** How much quality the user is willing to trade for cost on a line. */
export const qualitySchema = z.enum(["frontier", "good_enough", "cheapest"]);

/** A share expressed as a fraction from 0 to 1 inclusive (0.3 = 30%). */
const shareSchema = z.number().min(0).max(1);

/** Whole-number count, non-negative and capped. z.number() already rejects NaN and Infinity. */
const countSchema = (max: number) => z.number().int().min(0).max(max);

/** One line of a workload: a single use case running on a single current model. */
export const workloadLineSchema = z.object({
  /** Client-generated id, stable across edits (used as a React key and in reports). */
  id: z.string().min(1),
  provider: providerSchema,
  /** Matches `ModelPrice.id`. Whether the id exists for this provider is checked against pricing data, not here. */
  modelId: z.string().min(1),
  /** Requests sent per month. */
  requestsPerMonth: countSchema(MAX_REQUESTS_PER_MONTH),
  /** Average input (prompt) tokens per request, including any repeated prefix. */
  avgInputTokens: countSchema(MAX_TOKENS_PER_REQUEST),
  /** Average output (completion) tokens per request. */
  avgOutputTokens: countSchema(MAX_TOKENS_PER_REQUEST),
  taskType: taskTypeSchema,
  quality: qualitySchema,
  /** Fraction of input tokens that is an identical prefix across requests (system prompt, shared context). Drives caching math. */
  repeatedPrefixShare: shareSchema,
  /** Fraction of requests that can wait up to 24h. Drives batch-pricing math. */
  deferrableShare: shareSchema,
});

/** A full workload: 1 to 10 lines. */
export const workloadSchema = z
  .array(workloadLineSchema)
  .min(MIN_WORKLOAD_LINES)
  .max(MAX_WORKLOAD_LINES);

/** The minimum a catalog entry needs for the model-exists check. */
type CatalogModel = { id: string; provider: z.infer<typeof providerSchema> };

/**
 * Builds a stricter line schema that also checks `modelId` belongs to `provider` in the given catalog.
 *
 * The catalog is passed in rather than imported so the base schemas stay free of pricing data:
 * tests can use a tiny fake catalog, and the LLM intake can validate shape first and model
 * existence second, giving the user a precise error ("unknown model") instead of a generic one.
 */
export const workloadLineSchemaFor = (catalog: readonly CatalogModel[]) =>
  workloadLineSchema.refine(
    (line) => catalog.some((m) => m.id === line.modelId && m.provider === line.provider),
    { message: "Unknown model for this provider", path: ["modelId"] },
  );
