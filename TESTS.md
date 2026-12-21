# Tests

All tests are unit and integration tests run with [Vitest](https://vitest.dev). None of them call a real LLM, database, rate limiter or email provider: those are injected and replaced with fakes.

**Total: 147 tests in 15 files, all passing** (`npm test`, run on 2026-12-21).

## How to run

```bash
npm install
npm test                                     # all tests, once
npx vitest run src/engine/engine.test.ts     # one file
npx vitest                                   # watch mode
```

CI (`.github/workflows/ci.yml`) runs lint, typecheck, format check and the tests on every push and pull request to `main`.

## Highlights

**Cost engine** ([src/engine/engine.test.ts](src/engine/engine.test.ts), 19 tests). These use a small fixture catalog with round prices, so every expected number can be checked by hand.

- **No double counting:** "never double counts: lever savings add up to current − optimised, to the cent".
- **Lever interaction:**
  - caching is priced on the recommended model, not the replaced one;
  - routing is skipped when the line was already downgraded;
  - batch is billed on the uncached price when a provider doesn't stack the two discounts.
- Base cost matches a hand-calculated example; long-context and peak/off-peak rates are applied; no caching saving below the provider's minimum prefix.
- Downgrade picks the cheapest **eligible** model, and doesn't move when the current model is already cheapest. Cost ties go to the current provider, then to the higher quality tier.
- The "already efficient" and "high savings" flags use self-serve savings only.

**LLM output validation** ([src/intake/schema.test.ts](src/intake/schema.test.ts), 15 tests, and [src/intake/handle.test.ts](src/intake/handle.test.ts), 14 tests):

- `parseIntakeOutput` rejects:
  - malformed JSON;
  - model ids that aren't in the catalog, or models paired with the wrong provider;
  - out-of-range numbers and numbers sent as strings (no coercion);
  - unknown `inferred` field names;
  - 0 lines or more than 10.
- It strips extra keys, and accepts JSON wrapped in a Markdown json code fence, but nothing else around it.
- The worked example in the prompt passes the schema it teaches.
- The schema sent to Gemini has no numeric bounds or array limits (the fix for the "too many states" rejection), while Zod still rejects out-of-bounds answers.
- The route returns `invalid_output` for output that fails the schema, and `timeout`, `llm_error`, `rate_limited`, `cap_reached` or `disabled` in the matching cases, without leaking provider messages.

## Every test file

| File                                                                   | Tests | What it covers                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------------------------------- | ----: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [src/engine/engine.test.ts](src/engine/engine.test.ts)                 |    19 | Cost engine: lever order and no double counting, base cost, downgrade eligibility and tie-breaks, routing rules, caching on the recommended model and minimum prefix, batch stacking, long-context and off-peak rates, efficiency flags, provider-switch flag, `formatUsd` rounding.                              |
| [src/engine/schema.test.ts](src/engine/schema.test.ts)                 |     9 | Zod schema for a workload line and a workload: valid lines, inclusive 0–1 shares, unknown providers and task types, fractional/NaN/negative counts, 1–10 lines.                                                                                                                                                   |
| [src/engine/defaultContext.test.ts](src/engine/defaultContext.test.ts) |     2 | The engine with real prices and tiers: a flagship classification line downgrades without double counting; a frontier line stays on a frontier model.                                                                                                                                                              |
| [src/data/pricing.test.ts](src/data/pricing.test.ts)                   |    14 | Pricing catalog integrity: unique ids, https source and valid checked date for every model, one flagship/mid/small per provider, positive prices, cache reads below input, batch discounts in (0, 1), off-peak below peak, long-context above standard, lookups, provider check.                                  |
| [src/data/tiers.test.ts](src/data/tiers.test.ts)                       |     8 | Quality tiers: every priced model placed for all six task types; every placement sourced; every strong/frontier placement backed by a source not on the model maker's own site; eligibility nests; small models never frontier.                                                                                   |
| [src/intake/schema.test.ts](src/intake/schema.test.ts)                 |    15 | LLM output validation (above), the prompt text and its delimiters, and the conversion of extracted lines into form values.                                                                                                                                                                                        |
| [src/intake/handle.test.ts](src/intake/handle.test.ts)                 |    14 | `POST /api/intake` with a fake LLM, limiter and counter: feature flag, input length, rate limit, spend cap, timeout, provider error, invalid output, success with the prompt version, fail closed, development-only logging with the key redacted.                                                                |
| [src/intake/spend.test.ts](src/intake/spend.test.ts)                   |     7 | Daily spend cap: worst-case estimate, reserve then settle with the actual cost, thinking tokens covered, estimate kept on timeout, refusal over the cap, UTC day keys.                                                                                                                                            |
| [src/intake/gemini.test.ts](src/intake/gemini.test.ts)                 |     4 | Gemini adapter: minimal thinking, capped JSON output, temperature 0, thinking tokens counted as output, finish reason, missing usage.                                                                                                                                                                             |
| [src/intake/debug.test.ts](src/intake/debug.test.ts)                   |     3 | Development error descriptions: keeps HTTP status, drops stack traces, redacts the API key and anything shaped like one, caps long messages.                                                                                                                                                                      |
| [src/reports/reports.test.ts](src/reports/reports.test.ts)             |    13 | `POST /api/reports` with a fake store: save, invalid lines, oversize body, rate limit, fail closed, id collision retry, and **the stored report is the server-computed one even when the client sends fake numbers**. Also report ids (length, URL-safe, no collisions in 10,000), share-image text, share links. |
| [src/leads/leads.test.ts](src/leads/leads.test.ts)                     |    11 | `POST /api/leads` with fake stores and mailer: save + store + send, reuse of an already saved report, invalid email and other bad input, honeypot, rate limit, email failure keeps the lead and link, **contact details never reach the public report data**. Also the email subject and link for each kind.      |
| [src/results/results.test.ts](src/results/results.test.ts)             |     9 | Results page logic: lever chart order and percentages, committed savings kept out of the bars, all-zero savings without dividing by zero, `<1%` shares, and the CTA choice for high-savings, efficient and other reports.                                                                                         |
| [src/workload/formValues.test.ts](src/workload/formValues.test.ts)     |    10 | Form → engine input: number parsing, percentages to fractions, per-field error messages, model must exist for the provider, 1–10 lines, the default and example workloads are valid.                                                                                                                              |
| [src/workload/store.test.ts](src/workload/store.test.ts)               |     9 | Form persistence in `localStorage`: restore after reload, corrupt or blocked storage falls back to defaults, unknown saved models replaced, last calculated inputs restored (not the report), reset.                                                                                                              |
