import type { EngineAssumptions } from "./types";

/**
 * Default engine assumptions. Every number here changes the results, so each one says why it was
 * picked, and the whole object is returned with every report so the UI can show it.
 */
export const DEFAULT_ASSUMPTIONS: EngineAssumptions = {
  // The brief: assume a flat 20% off list price for Meterline's committed capacity.
  committedDiscount: 0.2,

  // Share of requests easy enough to send to a smaller model from the same provider. These are
  // judgment calls, not measurements: higher for narrow, well-defined tasks (classification), lower
  // for complex or multi-step work (code, agents) where a weaker model's mistakes cost more.
  // Deliberately conservative, and shown to the user.
  routingEasyShare: {
    chat: 0.3,
    classification_extraction: 0.5,
    summarisation: 0.3,
    rag_qa: 0.3,
    code_generation: 0.2,
    agentic: 0.1,
  },

  // DeepSeek's peak window is Mon–Fri 01:00–04:00 and 06:00–10:00 UTC = 7 h/day × 5 days = 35 of
  // 168 weekly hours. Assuming traffic is spread evenly over the week, the blended rate is
  // peakShare × peak + (1 − peakShare) × offPeak. Applied to every model with `offPeak` prices,
  // for both the current model and candidates.
  deepseekPeakShare: 35 / 168,

  // Minutes one cache write keeps serving reads. Used to count writes per month (one per window).
  // For providers with a write price, the TTL matches the price we store; for automatic-caching
  // providers (no write price) writes cost normal input, so the TTL only sets how often a
  // request pays full price for the prefix.
  cacheTtlMinutes: {
    // We store the "30m write" price. https://developers.openai.com/api/docs/guides/prompt-caching
    openai: 30,
    // We store the 5-minute write price (default TTL).
    // https://platform.claude.com/docs/en/build-with-claude/prompt-caching
    anthropic: 5,
    // Gemini 4 implicit caching is "best-effort ... up to 24 hours"; explicit caches (Gemini 3.5
    // Flash-Lite) default to 1 hour. We use the shorter, conservative 60 minutes for both.
    // https://aistudio.google.com/docs/caching
    google: 60,
    // TODO(verify): Mistral's caching page states no TTL. 60 minutes is our conservative guess.
    // https://docs.mistral.ai/inference/conversations/advanced/prompt-caching
    mistral: 60,
    // DeepSeek: unused caches are cleared "usually within a few hours to a few days" (best effort,
    // no fixed TTL). 60 minutes is a conservative floor. https://api-docs.deepseek.com/guides/kv_cache
    deepseek: 60,
    // Groq: "All cached data automatically expires after 2 hours without use."
    // https://console.groq.com/docs/prompt-caching
    groq: 120,
  },

  // Shortest prefix the provider caches. A repeated prefix below this gets no caching savings.
  minCacheablePrefixTokens: {
    // "The minimum cacheable prompt length is 1,024 tokens for GPT-5.6 and later" (covers GPT-6.x).
    // https://developers.openai.com/api/docs/guides/prompt-caching
    openai: 1024,
    // "512 tokens for Claude Fable 5.2, ... Claude Sonnet 5.5, ... and Claude Haiku 5.5".
    // https://platform.claude.com/docs/en/build-with-claude/prompt-caching
    anthropic: 512,
    // "Requests need at least 4,096 input tokens on Gemini 4 and Gemini 3 models" (covers 3.5
    // Flash-Lite too). https://aistudio.google.com/docs/caching
    google: 4096,
    // "Prompts with fewer than 64 tokens don't have cache hits." (cache blocks are 64 tokens)
    // https://docs.mistral.ai/inference/conversations/advanced/prompt-caching
    mistral: 64,
    // TODO(verify): DeepSeek's KV cache guide states no minimum length.
    // https://api-docs.deepseek.com/guides/kv_cache
    deepseek: 0,
    // TODO(verify): Groq's caching page says the minimum varies by model (reportedly 128–1,024
    // tokens), but we could not read a per-model value for gpt-oss-120b/20b.
    // https://console.groq.com/docs/prompt-caching
    groq: 0,
  },

  // Undefined `batchStacksWithCache` = stacks (batch discount also applies to cache-priced tokens).
  // Groq is the only provider whose docs say the two discounts don't stack, and it is explicitly
  // `false` in the pricing data. The others describe batch as a flat "% off" with no exception for
  // cached tokens, so we read it literally. This is the more generous choice; worth confirming per
  // provider before quoting batch + caching savings as firm.
  batchStacksWithCacheDefault: true,

  // Below $50/month in total savings the advice isn't worth acting on; we say "already efficient".
  minMeaningfulSavingsUsd: 50,

  // Above $1,000/month the report highlights the savings (and the lead-capture CTA gets stronger).
  highSavingsUsd: 1000,
};
