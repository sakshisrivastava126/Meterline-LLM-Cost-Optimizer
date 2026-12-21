# Go-to-market (draft)

## Target user

**The CTO or founding engineer at a seed to Series A startup** that has an LLM feature in production and spends roughly **$1k–20k a month** on LLM APIs. They chose a model at launch and haven't revisited it, and have no time to benchmark alternatives.

Below $1k/month the savings aren't worth their time. Above $20k/month there is usually a platform team or a direct provider contract already.

**From the conversations** ([CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md)): model choice starts from budget, not quality. Conversation 1 picks models "based on the client's budget", then tests a few real cases. Conversation 2 never compared models, runs on Gemini's free tier, and would only move to paid at the "usage limit".

_Assumption — not yet validated with customers: the bill owner and the $1k–20k band. Neither person shared a paid spend._

**Early-user segment: teams on a free tier (e.g. Gemini free) about to outgrow it** (conversation 2). They need to know what paid usage will cost on each model before the limit hits.

## The moment they need this

The trigger is a **bill that jumped**: usage grew, a new feature shipped with long prompts, or the CFO/investor update asks "why is our OpenAI line up 3×?". A new model launch is a secondary trigger.

What they search for: "reduce OpenAI API costs", "LLM cost calculator", "cheaper alternative to GPT-[x] for classification", "prompt caching savings", "OpenAI batch API worth it".

Backed by conversation 2: **hitting a free tier's usage limit**.

_Assumption — not yet validated with customers: the other triggers and the search phrases._

## Where they spend time

- **Hacker News**: Show HN, and threads about model launches and API pricing.
- **X**: AI engineering and indie-founder circles; replies under provider pricing announcements.
- **Reddit**: r/LocalLLaMA (cost and model comparisons), r/OpenAI, r/startups.
- **Newsletters**: Latent Space and other AI engineering newsletters.
- **Communities**: provider developer Discords, Indie Hackers, and my LinkedIn network, where this week's outreach found people who pay for LLM APIs.

_Assumption — not yet validated with customers: this list is where I expect the target user to be, not channels customers named._

## First 100 users in 30 days, no paid budget

1. **Week 1: personal network and conversations (~20 users).** Send the link to everyone from this week's LinkedIn and WhatsApp outreach. Ask each to run their real workload and forward the report to one founder friend. Shared reports carry the savings figure in the link preview, so each forward is an ad.
2. **Week 1: Show HN (~30–50 users).** "Show HN: a calculator for what your LLM API bill should be". Lead with the honest angle: dated official prices, independent benchmarks, and an "already efficient" answer instead of invented savings.
3. **Week 2: reply where the pain is posted (~20 users).** Search X and Reddit daily for "API bill", "OpenAI costs", "prompt caching". Reply with a saved report for a workload like theirs, not a bare link.
4. **Week 2–3: one data post (~10–20 users).** For example: "Prompt caching would cut 60%-prefix chat workloads by X% on each provider", generated from the engine with sources, posted on X and LinkedIn and pitched to one AI engineering newsletter.
5. **Week 4: Product Hunt launch** with the share-image loop built in.

## A channel only Meterline can use

**Meterline's own gateway and billing relationships.** Meterline already sees prospects in sales calls and customers' usage through its gateway. Sales can send a prospect a pre-filled report of their own workload ("here's what you'd save on your own, and here's what we add") as the follow-up after a first call. Gateway customers can get a quarterly "your stack vs. today's prices" report. No outside tool has that data or relationship.

## Good week-1 numbers

Assumptions, to be replaced with real data:

- 300–500 visitors, mostly from Show HN and direct shares;
- 40% of visitors calculate a report (about 150);
- 10% of reports are saved or shared (about 15);
- 3–5 email leads, and at least 1 Meterline call request from a high-savings report;
- 1 or more reports shared by someone I didn't contact directly. This is the real signal that the loop works.
