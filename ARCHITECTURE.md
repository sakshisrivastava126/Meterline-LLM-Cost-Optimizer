# Architecture

LLM Cost Optimizer is one Next.js 16 app (App Router, TypeScript) deployed on Vercel. The cost math runs as deterministic TypeScript in the browser. Three small server routes handle the parts that need secrets: AI intake, saving reports and capturing leads.

## System diagram

```mermaid
flowchart LR
  B["Browser<br/>form + localStorage<br/>deterministic cost engine"]

  subgraph V["Next.js on Vercel"]
    P["/ (calculator page)"]
    I["POST /api/intake"]
    R["POST /api/reports"]
    L["POST /api/leads"]
    S["/r/[id] (public report)<br/>+ opengraph-image / twitter-image"]
    X["proxy.ts<br/>(malformed report ids → 404)"]
  end

  G["Google Gemini API<br/>gemini-3.5-flash-lite"]
  U["Upstash Redis<br/>rate limits + daily spend counter"]
  DB["Supabase Postgres<br/>reports, leads (RLS on)"]
  E["Resend<br/>transactional email"]

  B --> P
  B -->|plain-English text| I
  B -->|"{ lines }"| R
  B -->|"email + { lines } or reportId"| L
  I --> U
  I --> G
  R --> U
  R --> DB
  L --> U
  L --> DB
  L --> E
  X --> S
  S --> DB
```

## Data flow: plain-English input to final report

1. **Describe.** The visitor types a description (10–2,000 characters) or fills in the form by hand. Form state is saved in `localStorage`, so it survives reloads.
2. **Extract (`POST /api/intake`).** The server checks the feature flag, the input length, the per-IP rate limit and the daily spend cap, then calls Gemini with a fixed prompt and a JSON response schema (see [PROMPTS.md](PROMPTS.md)).
3. **Validate.** The model's answer is treated as untrusted input. Zod checks every field, every bound and that the model belongs to the provider, with no type coercion. Anything that fails becomes `invalid_output`, and the visitor falls back to the manual form with a clear message.
4. **Review.** Extracted values fill the form, with an "Estimated" badge on every value the model guessed. Nothing is calculated until the visitor checks the values and presses Calculate.
5. **Calculate.** `calculateReport(lines, context)` runs in the browser: plain TypeScript with no AI, priced from [PRICING_SOURCES.md](PRICING_SOURCES.md) and [MODEL_TIERS.md](MODEL_TIERS.md). Only the inputs are persisted, never the report; after a reload the report is recalculated from them.
6. **Results.** Headline numbers, a lever chart, a per-workload breakdown with the top 3 model options, and one call to action: save, price-drop alert, or Meterline when self-serve savings are over $1,000/month.
7. **Save (`POST /api/reports`).** The browser sends only `{ lines }`. The server validates them, **recomputes the report itself**, and stores both under a random 12-character id (72 bits).
8. **Share (`/r/[id]`).** A server-rendered, read-only page with a dynamically generated 1200×630 Open Graph image showing the annual self-serve savings (or "already efficient"), plus Twitter/X card tags.
9. **Email (`POST /api/leads`).** Email is asked for only after results are shown. The server saves the report if needed, stores the lead in a separate table, then sends a plain HTML + text email through Resend with the report link. If the email fails, the lead and report are still saved and the link is shown on screen.

## Why this stack

- **One deployable unit.** Next.js gives the static calculator page, the API routes, the server-rendered share page and Open Graph image generation (`next/og`) in one repo and one Vercel deploy. There is no separate backend to run.
- **Secrets stay on the server.** The Gemini, Supabase secret, Upstash and Resend keys are read only in route handlers and `server-only` modules. Nothing secret is in the client bundle, and the build fails if a client component imports `src/server/supabase.ts`.
- **Free tiers.** Vercel, Supabase, Upstash, Resend and the Gemini API all have free tiers that cover a launch.
- **TypeScript end to end.** The engine, the Zod schemas, the API contracts and the UI share types. Each Zod schema is the single source of truth for its shape, and the TypeScript types are derived from it.
- **Deterministic math in the browser.** Results are instant, cost nothing per visitor, and are unit-testable.

## How LLM cost and latency are bounded

The intake is the only part of the app that spends money per visitor, so it has independent limits, each failing closed:

| Bound             | Value                                                                                                                                                                                                                                                                                    |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Model             | `gemini-3.5-flash-lite`, the provider's smallest model                                                                                                                                                                                                                                   |
| Thinking          | Pinned to `MINIMAL`, the lowest level this model allows                                                                                                                                                                                                                                  |
| Output            | 1,000 tokens max, thinking included; temperature 0                                                                                                                                                                                                                                       |
| Latency           | 8 s timeout (AbortController plus `Promise.race`, so the route answers on time even if the SDK doesn't stop)                                                                                                                                                                             |
| Input             | 10–2,000 characters; request body capped at 20,000 characters before JSON parsing                                                                                                                                                                                                        |
| Per IP            | 5 requests/minute (sliding window) and 20/day (fixed window), on Upstash Redis                                                                                                                                                                                                           |
| Per day, globally | `LLM_DAILY_SPEND_CAP_USD`, default **$2**. The worst-case cost (about $0.0032 for a 2,000-character input) is **reserved before the call** with one atomic `INCRBYFLOAT`, then replaced by the actual cost from usage metadata. Two simultaneous requests can't both slip under the cap. |
| Feature flag      | `AI_INTAKE_ENABLED` must be exactly `"true"`                                                                                                                                                                                                                                             |

**Failing closed:** if Upstash is not configured in production, or unreachable at request time, the intake answers `disabled` instead of calling the LLM unprotected. After a timeout or provider error, the reserved estimate stays counted, because Google may still bill.

**When the cap is hit,** the text stays in the box, a message says the AI helper has hit today's limit, focus moves to the first field of the manual form, and the tool works exactly as it does without AI.

The save and lead routes have their own per-IP limits (10 saves/hour, 5 leads/hour) under the same fail-closed rules, plus a 50 KB body limit. The lead form also has a hidden honeypot field.

## Cost engine: lever order and why

Levers are applied in a fixed order, and each lever's saving is "cost before" minus "cost after". Savings therefore always add up exactly to current − optimised; a test checks this to the cent.

1. **Downgrade** first. It's the biggest lever, and every later lever depends on which model the line runs on. It picks the cheapest model whose quality tier meets the line's requirement for that task type.
2. **Routing**, only if the line wasn't downgraded. Otherwise routing "easy" requests on top would claim the same savings twice. It sends a stated share of easy requests (for example 30% for chat, 50% for classification) to the cheapest eligible model from the same provider.
3. **Caching** after the model choice, priced with the cache rates of the model actually in use, never the replaced one. There's no saving below the provider's minimum cacheable prefix.
4. **Batch** after caching, because some providers don't stack the two discounts (Groq bills batched requests at the batch rate on the uncached price).
5. **Meterline committed pricing** last: a flat 20% off whatever remains. Applying it earlier would inflate the earlier levers.

Headline numbers, the "already efficient" (< $50/month) flag and the "high savings" (> $1,000/month) flag all use **self-serve savings only** (levers 1–4). Meterline's discount is always shown separately, so it can never turn an efficient setup into an "inefficient" one.

## Data storage and privacy

- **Server recompute.** A saved report is always computed by the server from validated lines. Numbers or extra fields sent by the browser are ignored, so nobody can publish fake savings under our URL. Line ids typed by the client are replaced with `line-1…n`.
- **Two tables.** `reports` holds workload lines, the computed report, the engine version and the pricing date: no personal data. `leads` holds email, optional company, role and spend band, the lead kind and an optional `report_id`. The public page reads `reports` only, so lead data is never shown on `/r/[id]` or any other page.
- **RLS + grants.** Both tables have Row Level Security on with no policies, and all privileges revoked from `anon` and `authenticated`. The server uses the secret key (the `service_role`), which has exactly `select, insert` granted. We learned that bypassing RLS doesn't grant table privileges by itself.
- **Logs** never contain email addresses or keys: database errors are logged by code, and Resend errors by name and status.

## What changes at 10,000 reports a day

- **Cache identical workloads.** The engine is deterministic, so identical normalised lines always give the same report. Hash the lines to reuse an existing report row, and hash normalised intake text to reuse an extraction instead of calling the LLM again.
- **Paid LLM tier and a higher cap.** At about $0.0032 worst case per extraction, $2/day covers about 600 calls. 10,000 reports/day with, say, half using the intake needs a paid tier and a cap of roughly $16–20/day, with alerts as it approaches.
- **Queue the email.** Send through a queue with retries instead of inline in the request, so a slow or failing provider never slows the response.
- **Database indexes.** Add indexes on `leads(report_id)` and `leads(created_at)`, and on `reports(created_at)` for reporting. Add a retention policy for old reports.
- **Cache OG images.** Saved reports never change, so the generated images can be served with long CDN cache headers instead of rendered per crawler hit.
- **Monitoring.** Error tracking, alerts on 5xx rates, and dashboards for spend, rate-limit hits and email failures.

## Known limitations

- **Email delivery.** Resend's `onboarding@resend.dev` sender only delivers to the Resend account owner's address until a domain is verified and `RESEND_FROM` is set. Until then, other visitors get the on-screen link with "We couldn't send the email just now".
- **Unknown report ids.** Malformed ids get a real 404 from `proxy.ts`. A well-formed but unknown id shows the not-found page with `noindex` and HTTP 200, because with Cache Components the page has already started streaming.
- **Benchmarks are not evals.** Quality tiers come from public benchmarks and leaderboards. They say nothing about a specific team's prompts, so the results say to test before switching.
- **Engine simplifications.** Gemini 4's cache-write charge from 2027-01-12 isn't modelled yet. Some cache minimums and TTLs are conservative guesses marked `TODO(verify)` in `src/engine/assumptions.ts`.
- **Prices go stale.** Prices are as checked on the dates in PRICING_SOURCES.md, and saved reports say so.
- **Sharing is X only.** Reports can be shared with a copyable link and an X post link (built from docs.x.com). There is no LinkedIn button: LinkedIn's official docs only document its JavaScript Share plugin, and a plain share link wasn't verified before submission.
- **Production checks.** Intake, saving and lead capture were checked end to end locally against the real Supabase, Gemini and Resend services. An end-to-end run on the live Vercel URL with production environment variables was not repeated before submission.
- **Lighthouse covers the home page only.** Mobile Lighthouse 13.9.1 on the live URL (21 Dec 2026, default simulated mobile throttling, three runs, identical results): **Performance 99, Accessibility 100, Best Practices 100** (targets 85 / 90 / 90). First Contentful Paint 0.9 s, Largest Contentful Paint 2.1 s, Total Blocking Time 30 ms, Cumulative Layout Shift 0. Shared report pages (`/r/[id]`) were not measured.
