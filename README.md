# LLM Cost Optimizer

LLM Cost Optimizer is a free web app that shows engineering teams what their LLM API bill should be. Describe your workloads in plain English or with a form, and it prices them across 16 models from 6 providers: which cheaper models still meet your quality bar, and what prompt caching, batch pricing and routing would save. It's built for founders and engineering leads at early-stage startups whose LLM spend is growing faster than anyone has time to manage, and it doubles as a lead-generation tool for Meterline.

- **Live app:** https://meterline-llm-cost-optimizer-three.vercel.app

**Demo video:** https://drive.google.com/file/d/1KbUVXuWomn6GsF_s0vdGERK27UVT_x6g/view?usp=sharing

## Screenshots

Results for the built-in example workload (1280px wide):

![Results for the example workload: $2,359.50 a month in self-serve savings, the Meterline call-to-action and the savings breakdown by lever](docs/screenshots/results-example.png)

A small workload where the changes checked would save under $50 a month, so the app says the setup is already efficient instead of inventing savings:

![Results saying the setup is already efficient, with the breakdown showing why caching and batch don't apply](docs/screenshots/results-efficient.png)

The plain-English intake after Extract: the AI fills in the form, and every guessed field carries an "Estimated" badge for the user to check before calculating:

![The plain-English box with the Gemini data-use note, and the filled-in workload form with Estimated badges](docs/screenshots/intake-estimated.png)

## Quick start

### Prerequisites

- Node.js 22+ (the version CI uses)
- For the full app: a Google Gemini API key, a Supabase project, an Upstash Redis database and a Resend account. The calculator itself works without any of them.

### Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the values you have
npm run dev                  # http://localhost:3111
```

In development, missing Upstash settings fall back to in-memory rate limits, so intake, saving and lead capture can be tried locally. Saving and lead capture need Supabase.

### Database

Run the migrations once, in order, in the Supabase dashboard (SQL Editor → New query → paste → Run):

1. [supabase/migrations/001_reports.sql](supabase/migrations/001_reports.sql): saved reports
2. [supabase/migrations/002_leads.sql](supabase/migrations/002_leads.sql): leads

### Checks

```bash
npm run lint
npm run typecheck
npm run format:check
npm test
npm run build
```

### Deploy

1. Push to GitHub and import the repo in Vercel.
2. Add the environment variables below in Vercel's project settings. In production, the AI intake and the save/lead routes fail closed (turn themselves off) without Upstash.
3. Every push to `main` deploys automatically. CI runs lint, typecheck, format check and tests.

### Environment variables

| Variable                    | Purpose                                                                                                                     |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `LLM_API_KEY`               | Server-only Gemini API key for the plain-English intake                                                                     |
| `AI_INTAKE_ENABLED`         | `"true"` turns the AI intake on; anything else leaves only the manual form                                                  |
| `LLM_DAILY_SPEND_CAP_USD`   | Hard daily cap on LLM spend in USD (default $2); intake turns off for the day once reached                                  |
| `SITE_URL`                  | Public origin for share URLs and Open Graph images, e.g. `https://your-domain` (falls back to `localhost:3111`)             |
| `SUPABASE_URL`              | Supabase project URL                                                                                                        |
| `SUPABASE_ANON_KEY`         | Supabase publishable key (`sb_publishable_…`); subject to RLS, not used by the app yet                                      |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key (`sb_secret_…`); server-only, reads and writes reports and leads                                        |
| `RESEND_API_KEY`            | Server-only Resend key for the report email                                                                                 |
| `RESEND_FROM`               | Email sender once a domain is verified; defaults to `onboarding@resend.dev`, which only delivers to your own Resend address |
| `UPSTASH_REDIS_REST_URL`    | Upstash Redis for rate limits and the daily spend counter                                                                   |
| `UPSTASH_REDIS_REST_TOKEN`  | Upstash Redis token (server-only)                                                                                           |

## Decisions

1. **Deterministic cost engine; the LLM only parses the plain-English intake.** Savings figures have to be reproducible and traceable to a pricing page, and an LLM can give different numbers on each run. Using AI only to turn free text into form values keeps each request cheap, keeps the engine fully unit-testable, and means the tool still works with the AI switched off. The extracted values are validated with Zod and reviewed by the user, with every guessed value marked "Estimated", before anything is calculated.
2. **"Strong" and "frontier" tiers need independent evidence.** A recommendation is only as strong as its weakest source. If a "save 95%" switch rested on the vendor's own benchmark, a reader would stop trusting the whole report. So every strong or frontier placement in [MODEL_TIERS.md](MODEL_TIERS.md) needs at least one source not on the model maker's own site (a leaderboard or third-party benchmark), and a test enforces it. The trade-off: some models are placed lower than their vendors claim.
3. **Self-serve savings and Meterline's discount are kept apart.** The headline, the "already efficient" flag (< $50/month) and the "high savings" flag (> $1,000/month) use only changes a team can make on its own: cheaper model, routing, caching, batch. Meterline's assumed 20% committed discount is always shown separately. When it was counted, the discount alone made any workload over $250/month look "not efficient", which broke the brief's rule not to invent savings.
4. **The server recomputes every shared report.** `POST /api/reports` accepts only the workload lines and computes the report itself, ignoring any numbers the browser sends. Recomputing costs almost nothing and means nobody can publish fake savings under our URL. A test sends a $9,999,999 claim and checks it isn't stored. Contact details live in a separate `leads` table, so a shared report never reveals who made it.
5. **Abuse protection fails closed, on a free-tier model.** The intake uses Gemini 3.5 Flash-Lite on Google's free tier, with minimal thinking, a 1,000-token output cap and an 8 s timeout. Each call's worst-case cost is reserved against a $2/day cap before the call is made, and per-IP limits run on Upstash Redis. If the limiter is missing or unreachable in production, the AI turns off rather than running unprotected, and the manual form keeps the tool working. The trade-off: an outage of the limiter takes the AI helper down with it.

## Project docs

- [Architecture](ARCHITECTURE.md)
- [Build log](BUILD_LOG.md)
- [Tests](TESTS.md)
- [Pricing sources](PRICING_SOURCES.md)
- [Model tiers](MODEL_TIERS.md)
- [Prompts](PROMPTS.md)
- [Retro](RETRO.md)
- [Customer conversations](CUSTOMER_CONVERSATIONS.md)
- [Go-to-market](GTM.md)
- [Unit economics](UNIT_ECONOMICS.md)
- [Metrics](METRICS.md)
- [Landing copy](LANDING_COPY.md)
