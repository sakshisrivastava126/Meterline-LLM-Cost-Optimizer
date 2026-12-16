# LLM Cost Optimizer (working title)

LLM Cost Optimizer is a free calculator that shows engineering teams how much they could save on their LLM API bill: switching to cheaper models that still meet their quality bar, prompt caching, batch pricing, and routing easy requests to a small model. It's built for founders and engineering leads at early-stage startups whose LLM spend is growing faster than anyone has time to manage.

- **Live app:** https://meterline-llm-cost-optimizer-three.vercel.app
- **Demo video:** _coming soon_

## Screenshots

## Quick start

### Prerequisites

- Node.js 22+
- Accounts for: Supabase, Upstash Redis, Resend, and one LLM provider

### Run locally

```bash
npm install
cp .env.example .env.local
npm run dev                  # http://localhost:3111
```

### Checks

```bash
npm run lint
npm run typecheck
npm test
```

### Deploy

1. Push to GitHub and import the repo in Vercel.
2. Add the environment variables below in Vercel's project settings.
3. Every push to `main` deploys automatically. CI runs lint, type-check and tests.

### Environment variables

| Variable                    | Purpose                                                  |
| --------------------------- | -------------------------------------------------------- |
| `LLM_API_KEY`               | Server-side key for plain-English intake                 |
| `AI_INTAKE_ENABLED`         | `false` turns off AI intake; the manual form still works |
| `LLM_DAILY_SPEND_CAP_USD`   | Hard daily cap on LLM spend                              |
| `SUPABASE_URL`              | Supabase project URL                                     |
| `SUPABASE_ANON_KEY`         | Public Supabase key                                      |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for writing reports and leads            |
| `RESEND_API_KEY`            | Sends the report email                                   |
| `UPSTASH_REDIS_REST_URL`    | Rate limiting and spend counter                          |
| `UPSTASH_REDIS_REST_TOKEN`  | Rate limiting and spend counter                          |

## Decisions

1. **Deterministic cost engine, LLM only for intake.** Savings figures have to be reproducible and traceable to a pricing page, and an LLM can produce different numbers on each run. Using AI only to parse free text keeps each request cheap, keeps the engine fully unit-testable, and means the tool still works if the AI is switched off.
2. {decision}
3. {decision}
4. {decision}
5. {decision}

## Project docs

- [Architecture](ARCHITECTURE.md)
- [Build log](BUILD_LOG.md)
- [Tests](TESTS.md)
- [Pricing sources](PRICING_SOURCES.md)
- [Model tiers](MODEL_TIERS.md)
- [Prompts](PROMPTS.md)
- [Retro](RETRO.md)
