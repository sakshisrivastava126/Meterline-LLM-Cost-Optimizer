# Go-to-market (draft)

## Target user

**The CTO or founding engineer at a seed to Series A startup** that has an LLM feature in production and spends roughly **$1k–20k a month** on LLM APIs. They chose a model at launch, usually a flagship, and haven't revisited it. They own the bill but have no time or team to benchmark alternatives.

Below $1k/month the savings aren't worth their time. Above $20k/month there is usually a platform team or a direct provider contract already.

TODO(Sakshi): confirm or adjust this from the customer conversations: who actually owned the bill, and what the spend was.

## The moment they need this

The trigger is a **bill that jumped**: usage grew, a new feature shipped with long prompts, or the CFO/investor update asks "why is our OpenAI line up 3×?". Secondary triggers are a new model launch ("is the new small model good enough for us?") and a budget or fundraising review.

What they search for: "reduce OpenAI API costs", "LLM cost calculator", "cheaper alternative to GPT-[x] for classification", "prompt caching savings", "OpenAI batch API worth it".

TODO(Sakshi): add the words customers actually used to describe this moment (quotes from CUSTOMER_CONVERSATIONS.md).

## Where they spend time

- **Hacker News**: Show HN, and threads about model launches and API pricing.
- **X**: AI engineering and indie-founder circles; replies under provider pricing announcements.
- **Reddit**: r/LocalLLaMA (cost and model comparisons), r/OpenAI, r/startups.
- **Newsletters and podcasts**: Latent Space (newsletter, podcast and Discord), and AI engineering newsletters.
- **Communities**: provider developer Discords and forums, Indie Hackers, and the founder's own LinkedIn network, which is where my outreach found people who pay for LLM APIs this week.

TODO(Sakshi): add the specific communities, newsletters or X accounts the people I spoke to mentioned.

## First 100 users in 30 days, no paid budget

1. **Week 1: personal network and conversations (~20 users).** Send the live link to everyone from this week's LinkedIn and WhatsApp outreach and the developers who build for startups. Ask each to run their real workload and forward the report to one founder friend. Shared reports carry the savings figure in the link preview, so each forward is an ad.
2. **Week 1: Show HN (~30–50 users).** "Show HN: a calculator for what your LLM API bill should be". Lead with the honest angle: official prices with dates, independent benchmarks, and an "already efficient" answer instead of invented savings. Answer every comment the same day.
3. **Week 2: reply where the pain is posted (~20 users).** Search X and Reddit daily for "API bill", "OpenAI costs", "prompt caching". Reply with a saved report for a workload like theirs (not a bare link), using the example workload or their own numbers.
4. **Week 2–3: one data post (~10–20 users).** For example: "Prompt caching would cut 60%-prefix chat workloads by X% on each provider", generated from the engine with sources, posted on X and LinkedIn and pitched to one AI engineering newsletter.
5. **Week 4: Product Hunt launch** with the share-image loop built in.

## A channel only Meterline can use

**Meterline's own gateway and billing relationships.** Meterline already sees prospects in sales calls and customers' usage through its gateway. Sales can send a prospect a pre-filled report of their own workload ("here's what you'd save on your own, and here's what we add") as the follow-up after a first call. Existing gateway customers can get a quarterly "your stack vs. today's prices" report. No outside tool has that usage data or that sales relationship.

## Good week-1 numbers

Assumptions, to be replaced with real data:

- 300–500 visitors, mostly from Show HN and direct shares;
- 40% of visitors calculate a report (about 150);
- 10% of reports are saved or shared (about 15);
- 3–5 email leads, and at least 1 Meterline call request from a high-savings report;
- 1 or more reports shared by someone I didn't contact directly. This is the real signal that the loop works.
