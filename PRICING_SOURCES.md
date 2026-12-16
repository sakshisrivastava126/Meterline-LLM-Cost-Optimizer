# Pricing sources

All prices in USD per 1M tokens, taken from official provider pages. Checked dates are shown per line.

Prices are the standard tier at the shortest-context rate. Long-context rates, off-peak windows and other quirks are listed under each provider. Where a provider has different cache prices per model, there is one caching line per model. The engine's data lives in [`src/data/pricing.ts`](src/data/pricing.ts) and must match this file exactly.

## OpenAI

- GPT-6.3 Astra (`gpt-6.3-astra`): input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- GPT-6.2 Sol (`gpt-6.2-sol`): input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- GPT-6 Luna (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Prompt caching (GPT-6.3 Astra): write $10.00 (30-minute) / read $0.40 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Prompt caching (GPT-6.2 Sol): write $2.50 (30-minute) / read $0.10 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Prompt caching (GPT-6 Luna): write $0.125 (30-minute) / read $0.01 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Batch: 50% off input and output (derived: the page prints Batch prices at exactly half of Standard, e.g. Astra $4.00 / $20.00) — https://developers.openai.com/api/docs/pricing — checked 2026-12-16

Notes:

- Cache write prices above are the "Short context 30m write" column. 12h cache write: Astra $20.00, Sol $5.00, Luna $0.25. The engine assumes the 30-minute tier.
- Long context (above 272K input tokens): Astra $16.00 / $60.00 (cached $0.80), Sol $4.00 / $15.00 (cached $0.20), Luna $0.20 / $0.75 (cached $0.02). For GPT-6.3 Astra, long-context rates apply to the whole request.
- Background requests get 30% (2-hour window) or 40% (8-hour window) off Standard. Fast, Ultrafast and Flex tiers exist. None of these are treated as batch pricing.

## Anthropic

- Claude Fable 5.2 (`claude-fable-5-2`): input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Claude Haiku 5.5 (`claude-haiku-5-5`): input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Prompt caching (Claude Fable 5.2): write $10.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Prompt caching (Claude Sonnet 5.5): write $2.50 / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Prompt caching (Claude Haiku 5.5): write $0.125 / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Batch: 50% off input and output ("a 50 percent discount on both input and output tokens") — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16

Notes:

- The write prices above are for the 5-minute cache. 1-hour cache writes cost Fable 5.2 $16.00, Sonnet 5.5 $4.00, Haiku 5.5 $0.20.
- Claude Haiku 5.5 above 100,000 prompt tokens: input $0.50 / output $2.50, cache write $0.625 (5-minute) / $1.00 (1-hour), cache read $0.05. Prompt length counts all input tokens, including cache reads and writes.
- Claude Opus 5.5 ($4.00 / $20.00) is current but not in the catalog: one model per tier, and Sonnet 5.5 is the mid-tier pick. Claude Mythos 5.2 is "limited availability".

## Google (Gemini)

- Gemini 4 Carbon (`gemini-4-carbon`): input $4.00 / output $20.00 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- Gemini 4 Hydrogen (`gemini-4-hydrogen`): input $1.50 / output $7.50 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`): input $0.30 / output $2.50 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- Prompt caching (Gemini 4 Carbon): write n/a (implicit caching only; no write surcharge until 2027-01-12) / read $0.20 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- Prompt caching (Gemini 4 Hydrogen): write n/a (implicit caching only; no write surcharge until 2027-01-12) / read $0.075 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- Prompt caching (Gemini 3.5 Flash-Lite): write n/a (no write charge; storage $1.00 per 1M tokens per hour) / read $0.03 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- Batch: 50% off input and output ("Batch API (50% cost reduction)"; per-model Batch prices are exactly half) — https://aistudio.google.com/docs/pricing — checked 2026-12-16

Notes:

- https://ai.google.dev/gemini-api/docs/pricing redirects (301) to the URL above.
- Output prices include thinking tokens.
- Gemini 4 caching, as of 2026-12-16 (https://aistudio.google.com/docs/caching):
  - Gemini 4 only has implicit (automatic) caching. Explicit caches aren't supported, now or after 2027-01-12.
  - Until 2027-01-11, "Cache writes have no surcharge today" and there are no storage fees.
  - From 2027-01-12, implicit cache writes cost 1.25x the base input rate, with a 5-minute minimum TTL for the 0.05x read price. A request can turn off cache writes and pay 1.0x instead. Batch jobs are excluded from this change for now.
  - Implicit caching only activates for prompts of at least 4,096 input tokens.
- Not picked: Gemini 3.8 Flash ($0.75 / $3.75, rising to $1.50 / $7.50 on 2027-01-01); gemini-2.5-flash-lite ($0.10 / $0.40, "requires prior Gemini 2.5 model usage"); gemini-3.1-flash-lite ($0.25 / $1.50, shutdown 2027-05-07 per https://aistudio.google.com/docs/deprecations).

## Mistral

- Mistral Large 4 (`mistral-large-4-0`): input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
- Mistral Small 4 (`mistral-small-4-0-26-03`): input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
- Ministral 3 3B (`ministral-3-3b-25-12`): input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
- Prompt caching (Mistral Large 4): write n/a (no write charge described) / read $0.07 per 1M tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-16
- Prompt caching (Mistral Small 4): no cached rate listed (pricing table shows "-"); excluded from caching savings — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
- Prompt caching (Ministral 3 3B): no cached rate listed (pricing table shows "-"); excluded from caching savings — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
- Batch: 50% off ("Run asynchronous inference on large workloads at a 50% discount") — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-16

Notes:

- https://mistral.ai/pricing links to the docs table for API prices. Its FAQ example ("Mistral Large costs $0.5 /M tokens in and $1.5 /M tokens out") doesn't match the docs table; the docs table is used.
- Mistral Medium 3.5 is deprecated (alternative: Mistral Large 4), per https://docs.mistral.ai/getting-started/models/models_overview/.
- Model ids are the first id on each model's docs page, e.g. https://docs.mistral.ai/models/ministral-3-3b-25-12.

## DeepSeek

- DeepSeek V4 Pro (`deepseek-v4-pro`): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- DeepSeek V4 Pro off-peak: input $0.66 / output $1.98 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- DeepSeek V4.1 Flash (`deepseek-flash`): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- DeepSeek V4.1 Flash off-peak: input $0.15 / output $0.60 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Prompt caching (DeepSeek V4 Pro): write n/a (automatic context caching; no separate cache-write price listed) / read $0.044 per 1M tokens (off-peak $0.022) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Prompt caching (DeepSeek V4.1 Flash): write n/a (automatic context caching; no separate cache-write price listed) / read $0.006 per 1M tokens (off-peak $0.003) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Batch: not listed in official pricing documentation; excluded from savings — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16

Notes:

- DeepSeek lists only two models, so there is no mid-tier entry.
- Caching is automatic and on by default, as described in the caching guide: https://api-docs.deepseek.com/guides/kv_cache.
- The main lines show peak prices. Peak window: Monday to Friday, 01:00–04:00 and 06:00–10:00 UTC, excluding Chinese public holidays. All other hours are off-peak. Peak = 2x off-peak. This is a time window, not batch pricing. The cost engine decides how to blend the two (Day 2).
- `deepseek-v4-pro` maps to DeepSeek-V4-Pro-0813 and `deepseek-flash` to DeepSeek-V4.1-Flash-1214.

## Groq (hosted open-weight)

- GPT OSS 120B (`openai/gpt-oss-120b`): input $0.33 / output $0.71 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-16
- GPT OSS 20B (`openai/gpt-oss-20b`): input $0.17 / output $0.36 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-16
- Prompt caching (GPT OSS 120B): write n/a ("no additional cost") / read $0.17 per 1M tokens — https://console.groq.com/docs/model/openai/gpt-oss-120b — checked 2026-12-16
- Prompt caching (GPT OSS 20B): write n/a ("no additional cost") / read $0.09 per 1M tokens — https://console.groq.com/docs/model/openai/gpt-oss-20b — checked 2026-12-16
- Batch: 50% off ("Pricing is at a 50% cost discount compared to synchronous API pricing") — https://console.groq.com/docs/batch — checked 2026-12-16

Notes:

- https://groq.com/pricing has no per-model price table, so prices come from the models docs page.
- Llama 3.3 70B and Llama 3.1 8B show "ContactSales" instead of a price, so they aren't in the catalog. The only other priced LLM, `qwen/qwen3.8-27b` ($0.80 / $4.00), is a Preview model and costs more than GPT OSS 120B, so there is no mid-tier entry.
- Batch does not stack with caching: "The batch discount does not stack with prompt caching discounts. All batch tokens are billed at the 50% batch rate regardless of cache status." (https://console.groq.com/docs/batch). In the data this is `batchStacksWithCache: false`.
- Caching is "provided at no additional cost" and supported only on the gpt-oss models: https://console.groq.com/docs/prompt-caching. Cached-input prices are printed on each model page.
