import type { ModelPrice, Provider } from "@/engine/types";

/*
 * List prices for the models the engine knows about. USD per 1M tokens.
 *
 * Every value is copied from the provider's official pricing/docs page on CHECKED_ON. Nothing here
 * comes from memory or third-party sites. PRICING_SOURCES.md mirrors these numbers line by line.
 *
 * Conventions
 * - Top-level prices are the standard tier, shortest-context rates. Higher long-prompt rates live
 *   in `longContext`; off-peak rates (DeepSeek) live in `offPeak`. Faster/priority tiers, flex and
 *   regional uplifts are not list price and are only mentioned in `notes`.
 * - `batchDiscount` is derived from the provider's stated discount or, where only per-model batch
 *   prices are printed, from batch price / standard price (noted per provider).
 * - A null that means "couldn't confirm" is listed in `unverified` and marked TODO(verify).
 *
 * Tier gaps (deliberate, see PRICING_SOURCES.md):
 * - DeepSeek's pricing page lists only two models, so there is no "mid" model.
 * - Groq publishes prices for only two production open-weight LLMs (gpt-oss-120b/20b); its Llama
 *   models are "ContactSales" and the only other priced model (qwen/qwen3.8-27b) is a preview that
 *   costs more than gpt-oss-120b, so it isn't a mid tier. No "mid" model for Groq either.
 */

export const CHECKED_ON = "2026-12-16";

/** Providers whose official lineup has no distinct mid-tier model (see header comment). */
export const PROVIDERS_WITHOUT_MID: readonly Provider[] = ["deepseek", "groq"];

const SOURCES = {
  openai: "https://developers.openai.com/api/docs/pricing",
  anthropic: "https://platform.claude.com/docs/en/about-claude/pricing",
  google: "https://aistudio.google.com/docs/pricing",
  mistral: "https://docs.mistral.ai/inference/pricing",
  deepseek: "https://api-docs.deepseek.com/quick_start/pricing",
  // groq.com/pricing has no per-model table; the models docs page carries the prices.
  groq: "https://console.groq.com/docs/models",
} as const satisfies Record<Provider, string>;

// ---------------------------------------------------------------------------------------------
// OpenAI — https://developers.openai.com/api/docs/pricing
// Lineup on the page (first table, in order): GPT-6.3 Astra, GPT-6.2 Sol, GPT-6.1 Terra, GPT-6 Luna.
// Batch: the page prints per-model Batch prices but no percentage; each Batch price is exactly half
// of Standard for these three models (e.g. Astra $4/$20 vs $8/$40), hence 0.5.
// Long context: "Short" rates apply up to 272K input tokens.
// ---------------------------------------------------------------------------------------------
// Cache writes: the Standard table prints a "Short context 30m write" and a "12h write" price per
// model (verified manually). cacheWritePerMTok holds the 30-minute price; the 12h price is in notes.
const OPENAI_BACKGROUND_NOTE =
  "Background requests are 30% below Standard (2-hour window) or 40% below (8-hour window); not modelled as batch.";

const openai: ModelPrice[] = [
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    displayName: "GPT-6.3 Astra",
    tierLevel: "flagship", // Highest version and price of the current lineup, listed first.
    inputPerMTok: 8.0,
    outputPerMTok: 40.0,
    cacheWritePerMTok: 10.0, // "Short context 30m write".
    cacheReadPerMTok: 0.4,
    batchDiscount: 0.5,
    sourceUrl: SOURCES.openai,
    checkedOn: CHECKED_ON,
    longContext: {
      aboveInputTokens: 272_000,
      inputPerMTok: 16.0,
      outputPerMTok: 60.0,
      cacheReadPerMTok: 0.8,
    },
    notes: [
      "12h cache write: $20.00; engine assumes 30m tier.",
      "For GPT-6.3 Astra, long-context rates apply to the entire request once it exceeds 272K input tokens.",
      OPENAI_BACKGROUND_NOTE,
    ],
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    displayName: "GPT-6.2 Sol",
    // Two candidates: Sol ($2/$10) and GPT-6.1 Terra ($1/$5). Sol is the next model in the page's
    // lineup below Astra; Terra sits closer to Luna on price. Picked Sol; revisit in MODEL_TIERS.md.
    tierLevel: "mid",
    inputPerMTok: 2.0,
    outputPerMTok: 10.0,
    cacheWritePerMTok: 2.5, // "Short context 30m write".
    cacheReadPerMTok: 0.1,
    batchDiscount: 0.5,
    sourceUrl: SOURCES.openai,
    checkedOn: CHECKED_ON,
    longContext: {
      aboveInputTokens: 272_000,
      inputPerMTok: 4.0,
      outputPerMTok: 15.0,
      cacheReadPerMTok: 0.2,
    },
    notes: ["12h cache write: $5.00; engine assumes 30m tier.", OPENAI_BACKGROUND_NOTE],
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    displayName: "GPT-6 Luna",
    tierLevel: "small", // Cheapest current general-purpose model on the page.
    inputPerMTok: 0.1,
    outputPerMTok: 0.5,
    cacheWritePerMTok: 0.125, // "Short context 30m write".
    cacheReadPerMTok: 0.01,
    batchDiscount: 0.5,
    sourceUrl: SOURCES.openai,
    checkedOn: CHECKED_ON,
    longContext: {
      aboveInputTokens: 272_000,
      inputPerMTok: 0.2,
      outputPerMTok: 0.75,
      cacheReadPerMTok: 0.02,
    },
    notes: ["12h cache write: $0.25; engine assumes 30m tier.", OPENAI_BACKGROUND_NOTE],
  },
];

// ---------------------------------------------------------------------------------------------
// Anthropic — https://platform.claude.com/docs/en/about-claude/pricing
// Caching is explicit: 5-minute write = 1.25x base input, 1-hour write = 2x, read = 0.1x on most
// models (0.025x on Fable 5.2, 0.05x on Sonnet 5.5) — the per-model prices below are as printed.
// We store the 5-minute write price; the 1-hour price is in notes.
// Batch: "a 50 percent discount on both input and output tokens."
// ---------------------------------------------------------------------------------------------
const anthropic: ModelPrice[] = [
  {
    id: "claude-fable-5-2",
    provider: "anthropic",
    displayName: "Claude Fable 5.2",
    // Most expensive generally available model. Claude Mythos 5.2 has the same price but is
    // "limited availability", so it is not a model a typical visitor can switch to.
    tierLevel: "flagship",
    inputPerMTok: 8,
    outputPerMTok: 40,
    cacheWritePerMTok: 10,
    cacheReadPerMTok: 0.2,
    batchDiscount: 0.5,
    sourceUrl: SOURCES.anthropic,
    checkedOn: CHECKED_ON,
    notes: ["1-hour cache write: $16 per 1M tokens."],
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    displayName: "Claude Sonnet 5.5",
    // Two candidates: Sonnet 5.5 ($2/$10) and Opus 5.5 ($4/$20). Sonnet is Anthropic's balanced
    // line; Opus 5.5 is also current but the one-model-per-tier rule leaves it out for now.
    tierLevel: "mid",
    inputPerMTok: 2,
    outputPerMTok: 10,
    cacheWritePerMTok: 2.5,
    cacheReadPerMTok: 0.1,
    batchDiscount: 0.5,
    sourceUrl: SOURCES.anthropic,
    checkedOn: CHECKED_ON,
    notes: ["1-hour cache write: $4 per 1M tokens."],
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    displayName: "Claude Haiku 5.5",
    tierLevel: "small",
    inputPerMTok: 0.1,
    outputPerMTok: 0.5,
    cacheWritePerMTok: 0.125,
    cacheReadPerMTok: 0.01,
    batchDiscount: 0.5,
    sourceUrl: SOURCES.anthropic,
    checkedOn: CHECKED_ON,
    // Prompt length counts all input tokens, including cache reads and writes.
    longContext: {
      aboveInputTokens: 100_000,
      inputPerMTok: 0.5,
      outputPerMTok: 2.5,
      cacheReadPerMTok: 0.05,
    },
    notes: [
      "1-hour cache write: $0.20 per 1M tokens ($1 above 100K prompt tokens).",
      "5-minute cache write above 100K prompt tokens: $0.625 per 1M tokens.",
    ],
  },
];

// ---------------------------------------------------------------------------------------------
// Google Gemini — https://aistudio.google.com/docs/pricing
// (ai.google.dev/gemini-api/docs/pricing 301-redirects here.) Paid tier, Standard.
// Batch: "Batch API (50% cost reduction)"; per-model batch prices on the page are exactly half.
// Output prices include thinking tokens.
// Gemini 4 caching (https://aistudio.google.com/docs/caching): implicit only, today and after
// 2027-01-12 — explicit caches aren't offered on Gemini 4 at all. Today "Cache writes have no
// surcharge" and there are no storage fees, so cacheWritePerMTok is null. From 2027-01-12 the
// automatic (implicit) cache writes are billed at 1.25x base input, opt-out per request.
// ---------------------------------------------------------------------------------------------
const GEMINI_4_CACHING_NOTES = [
  "Caching is implicit (automatic) only; explicit caches are not supported on Gemini 4, today or after 2027-01-12.",
  "Until 2027-01-11: cache writes have no surcharge and there are no storage fees.",
  "From 2027-01-12: implicit cache writes are billed at 1.25x the base input rate (5-minute minimum TTL for the 0.05x read price); requests can opt out of cache writes and pay 1.0x. Batch jobs are excluded from this change for now.",
  "Implicit caching activates only for prompts of at least 4,096 input tokens.",
] as const;

const google: ModelPrice[] = [
  {
    id: "gemini-4-carbon",
    provider: "google",
    displayName: "Gemini 4 Carbon",
    tierLevel: "flagship", // Page: "Our most capable reasoning model".
    inputPerMTok: 4.0,
    outputPerMTok: 20.0,
    cacheWritePerMTok: null, // No write surcharge until 2027-01-12; see GEMINI_4_CACHING_NOTES.
    cacheReadPerMTok: 0.2,
    batchDiscount: 0.5,
    sourceUrl: SOURCES.google,
    checkedOn: CHECKED_ON,
    notes: GEMINI_4_CACHING_NOTES,
  },
  {
    id: "gemini-4-hydrogen",
    provider: "google",
    displayName: "Gemini 4 Hydrogen",
    // Candidates: Gemini 4 Neon ($3/$15, close to the flagship's price), Gemini 4 Hydrogen ($1.50/$7.50),
    // and Gemini 3.8 Flash ($0.75/$3.75, but rising to $1.50/$7.50 on 2027-01-01). Hydrogen is the
    // mid-priced Gemini 4 model ("speed and efficiency for everyday coding and agentic workflows")
    // and its price isn't about to change.
    tierLevel: "mid",
    inputPerMTok: 1.5,
    outputPerMTok: 7.5,
    cacheWritePerMTok: null, // No write surcharge until 2027-01-12; see GEMINI_4_CACHING_NOTES.
    cacheReadPerMTok: 0.075,
    batchDiscount: 0.5,
    sourceUrl: SOURCES.google,
    checkedOn: CHECKED_ON,
    notes: GEMINI_4_CACHING_NOTES,
  },
  {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    displayName: "Gemini 3.5 Flash-Lite",
    // Cheaper options exist but don't suit a recommendation: gemini-2.5-flash-lite ($0.10/$0.40)
    // "requires prior Gemini 2.5 model usage", and gemini-3.1-flash-lite ($0.25/$1.50) shuts down
    // 2027-05-07 with gemini-3.5-flash-lite as its named replacement (deprecations page).
    tierLevel: "small",
    inputPerMTok: 0.3,
    outputPerMTok: 2.5,
    cacheWritePerMTok: null, // No write price; storage is charged per hour instead.
    cacheReadPerMTok: 0.03,
    cacheStoragePerMTokHour: 1.0,
    batchDiscount: 0.5,
    sourceUrl: SOURCES.google,
    checkedOn: CHECKED_ON,
    notes: ["Input price is the same for text, image, video and audio."],
  },
];

// ---------------------------------------------------------------------------------------------
// Mistral — https://docs.mistral.ai/inference/pricing (mistral.ai/pricing links here for API prices)
// Batch: https://docs.mistral.ai/inference/batch-processing — "at a 50% discount". The per-model
// batch column didn't render in the fetched page, so the stated 50% is used for all models.
// Caching: https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — cached tokens
// "billed at 10% of the model's standard input token price, unless the pricing page lists a
// different cached input price"; no write charge is described.
// Mistral Medium 3.5 is deprecated (alternative: Mistral Large 4), so there is no current "Medium".
// Model ids are the first id printed on each model's docs page.
// ---------------------------------------------------------------------------------------------
const mistral: ModelPrice[] = [
  {
    id: "mistral-large-4-0",
    provider: "mistral",
    displayName: "Mistral Large 4",
    tierLevel: "flagship",
    inputPerMTok: 0.7,
    outputPerMTok: 2.1,
    cacheWritePerMTok: null, // No cache-write charge described.
    cacheReadPerMTok: 0.07,
    batchDiscount: 0.5,
    sourceUrl: SOURCES.mistral,
    checkedOn: CHECKED_ON,
    notes: [
      'The mistral.ai/pricing FAQ example says "Mistral Large costs $0.5 /M tokens in and $1.5 /M tokens out"; the docs pricing table (used here) says $0.7 / $2.1.',
    ],
  },
  {
    id: "mistral-small-4-0-26-03",
    provider: "mistral",
    displayName: "Mistral Small 4",
    tierLevel: "mid",
    inputPerMTok: 0.15,
    outputPerMTok: 0.6,
    cacheWritePerMTok: null,
    cacheReadPerMTok: null, // Pricing table shows "-"; model page doesn't list prompt caching.
    batchDiscount: 0.5, // Model page lists "Batching".
    sourceUrl: SOURCES.mistral,
    checkedOn: CHECKED_ON,
    notes: ["No cached rate listed; excluded from caching savings."],
  },
  {
    id: "ministral-3-3b-25-12",
    provider: "mistral",
    displayName: "Ministral 3 3B",
    tierLevel: "small", // Cheapest current generalist model ($0.10/$0.10); 8B is $0.15, 14B $0.20.
    inputPerMTok: 0.1,
    outputPerMTok: 0.1,
    cacheWritePerMTok: null,
    cacheReadPerMTok: null, // Pricing table shows "-" for cached input.
    batchDiscount: 0.5, // Model page lists "Batching".
    sourceUrl: SOURCES.mistral,
    checkedOn: CHECKED_ON,
    notes: ["No cached rate listed; excluded from caching savings."],
  },
];

// ---------------------------------------------------------------------------------------------
// DeepSeek — https://api-docs.deepseek.com/quick_start/pricing (verified manually 2026-12-16)
// Two models only. Top-level prices are PEAK rates; off-peak rates (half of peak) are in `offPeak`.
// Off-peak is a time window, not a batch API. Blending peak/off-peak is cost-engine work (Day 2).
// Caching guide: https://api-docs.deepseek.com/guides/kv_cache
// ---------------------------------------------------------------------------------------------
const DEEPSEEK_NOTES = [
  "Peak window: Mon–Fri 01:00–04:00 and 06:00–10:00 UTC (excluding Chinese public holidays); all other hours are off-peak. Peak = 2x off-peak.",
  "Automatic context caching; no separate cache-write price listed. Guide: https://api-docs.deepseek.com/guides/kv_cache",
  "Batch: not listed in official pricing documentation; excluded from savings.",
] as const;

const deepseek: ModelPrice[] = [
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    displayName: "DeepSeek V4 Pro",
    tierLevel: "flagship", // Maps to DeepSeek-V4-Pro-0813.
    inputPerMTok: 1.32,
    outputPerMTok: 3.96,
    cacheWritePerMTok: null, // Automatic caching; no separate write price listed.
    cacheReadPerMTok: 0.044,
    batchDiscount: null, // Not listed in official pricing documentation; excluded from savings.
    sourceUrl: SOURCES.deepseek,
    checkedOn: CHECKED_ON,
    offPeak: { inputPerMTok: 0.66, outputPerMTok: 1.98, cacheReadPerMTok: 0.022 },
    notes: DEEPSEEK_NOTES,
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    displayName: "DeepSeek V4.1 Flash",
    // Maps to DeepSeek-V4.1-Flash-1214 per the pricing page on 2026-12-16 (legacy deepseek-v4-flash
    // names are retired and served by this model at the Flash price).
    tierLevel: "small",
    inputPerMTok: 0.3,
    outputPerMTok: 1.2,
    cacheWritePerMTok: null, // Automatic caching; no separate write price listed.
    cacheReadPerMTok: 0.006,
    batchDiscount: null, // Not listed in official pricing documentation; excluded from savings.
    sourceUrl: SOURCES.deepseek,
    checkedOn: CHECKED_ON,
    offPeak: { inputPerMTok: 0.15, outputPerMTok: 0.6, cacheReadPerMTok: 0.003 },
    notes: DEEPSEEK_NOTES,
  },
];

// ---------------------------------------------------------------------------------------------
// Groq (hosted open-weight) — prices: https://console.groq.com/docs/models
// Cached input prices are printed on each model page (e.g. /docs/model/openai/gpt-oss-20b).
// Caching: https://console.groq.com/docs/prompt-caching — supported on gpt-oss models only, "no
// additional cost. There is a 50% discount for cached input tokens."
// Batch: https://console.groq.com/docs/batch — "Pricing is at a 50% cost discount", and "The batch
// discount does not stack with prompt caching discounts."
// ---------------------------------------------------------------------------------------------
const GROQ_STACKING_NOTE =
  'Batch does not stack with caching (batchStacksWithCache: false): "All batch tokens are billed at the 50% batch rate regardless of cache status." — https://console.groq.com/docs/batch';

const groq: ModelPrice[] = [
  {
    id: "openai/gpt-oss-120b",
    provider: "groq",
    displayName: "GPT OSS 120B (Groq)",
    tierLevel: "flagship", // Largest production open-weight model with a public price.
    inputPerMTok: 0.33,
    outputPerMTok: 0.71,
    cacheWritePerMTok: null, // "no additional cost".
    cacheReadPerMTok: 0.17, // "Cached Input $0.17" — https://console.groq.com/docs/model/openai/gpt-oss-120b
    batchDiscount: 0.5,
    batchStacksWithCache: false,
    sourceUrl: SOURCES.groq,
    checkedOn: CHECKED_ON,
    notes: [GROQ_STACKING_NOTE],
  },
  {
    id: "openai/gpt-oss-20b",
    provider: "groq",
    displayName: "GPT OSS 20B (Groq)",
    tierLevel: "small",
    inputPerMTok: 0.17,
    outputPerMTok: 0.36,
    cacheWritePerMTok: null, // "no additional cost".
    cacheReadPerMTok: 0.09, // "Cached Input $0.09" — https://console.groq.com/docs/model/openai/gpt-oss-20b
    batchDiscount: 0.5,
    batchStacksWithCache: false,
    sourceUrl: SOURCES.groq,
    checkedOn: CHECKED_ON,
    notes: [GROQ_STACKING_NOTE],
  },
];

export const MODELS: readonly ModelPrice[] = [
  ...openai,
  ...anthropic,
  ...google,
  ...mistral,
  ...deepseek,
  ...groq,
];

/** Looks up a model by its API id. */
export const getModel = (id: string): ModelPrice | undefined => MODELS.find((m) => m.id === id);

/** All models for one provider, in catalog order (flagship first). */
export const getModelsByProvider = (provider: Provider): ModelPrice[] =>
  MODELS.filter((m) => m.provider === provider);
