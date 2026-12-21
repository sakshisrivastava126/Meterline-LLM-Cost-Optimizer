# Unit economics (draft)

Every number is an **assumption** (A1, A2, …) unless it comes from the brief.

## What a converted customer is worth to Meterline

Meterline's revenue from a customer is its **margin on the committed capacity** it sells and routes. It's not the customer's whole API bill, so "ARR" below means Meterline's margin.

- **A1. Spend routed through Meterline:** $8,000/month per customer. This is the middle of the target range ($1k–20k/month in [GTM.md](GTM.md)), after the customer's own savings.
- **A2. Meterline's margin:** 10% of routed spend (assumed range 8–12%).
- **A3. Customer lifetime:** 24 months.

Margin per customer = $8,000 × 10% = **$800/month = $9,600/year**.
Lifetime value = $800 × 24 = **$19,200** (range at 8–12% margin: $15,360–$23,040).

## Customer acquisition cost per channel

The tool runs on free tiers (LLM capped at $2/day), so the main cost is people's time.

- **A4. Cost of time:** $50/hour for founder/marketing time, $100/hour for sales time.
- **A5. Each Meterline call** takes 2 hours of sales time (prep, call, follow-up) = $200.

| Channel (from GTM.md)                       | Monthly effort   |      Monthly cost | Reports/month (A6) | Calls (A7 = 2%) | Customers (A8 = 25%) | CAC                                   |
| ------------------------------------------- | ---------------- | ----------------: | -----------------: | --------------: | -------------------: | ------------------------------------- |
| Show HN, X, Reddit replies, data posts      | 20 h             |            $1,000 |                600 |              12 |                    3 | ($1,000 + 12 × $200) / 3 = **$1,133** |
| Personal network and forwarded reports      | 10 h             |              $500 |                100 |               2 |                  0.5 | ($500 + 2 × $200) / 0.5 = **$1,800**  |
| Meterline sales follow-ups (Meterline-only) | 5 min per report | $8.33 × 40 ≈ $333 |                 40 |   10 (A9 = 25%) |                  2.5 | ($333 + 10 × $200) / 2.5 ≈ **$933**   |

A6–A9 are assumptions:

- **A6** is the reports per month from each channel.
- **A7:** 2% of public reports lead to a booked call.
- **A8:** 25% of calls become paying customers.
- **A9:** prospects already talking to sales book a call far more often, at 25%.

## Conversion rates needed to be profitable

Rule: **LTV ≥ 3 × CAC**, so CAC must be at most $19,200 / 3 = **$6,400**.

For the public channels, the cost per report is $1,000 / 600 ≈ $1.67, plus $200 per call. With call → customer at 25%:

- CAC = ($1.67 / report→call rate + $200) / 0.25
- CAC ≤ $6,400 needs $1.67 / r ≤ $1,400, so **report → call ≥ about 0.12%**.

So profitability is easy if calls convert at 25%. The harder constraint is volume, not margin.

If call → customer is only 10%: CAC = ($1.67 / r + $200) / 0.10 ≤ $6,400 needs $1.67 / r ≤ $440, so r ≥ about 0.38%. That's still well below the assumed 2%. The real risk is that visitors aren't Meterline's buyers at all, which [METRICS.md](METRICS.md) watches.

## What must be true for $1M ARR in 18 months

- Customers needed: $1,000,000 / $9,600 ≈ **105 paying customers** by month 18 (ignoring churn).
- At 25% call → customer: **420 calls** in 18 months ≈ 23 calls/month.
- At 2% report → call: **21,000 reports** in 18 months ≈ 1,170 reports/month ≈ 39/day.
- If half the calls come from the Meterline-only sales channel instead, at 25% report → call: 210 calls needs only 840 reports from that channel. The public tool then needs 10,500 reports ≈ 580/month.

For this to work, all of these have to hold:

1. Enough of the traffic is Meterline's buyer: at least about 1 in 10 reports shows ≥ $1,000/month in savings.
2. The share loop works: saved reports bring new visitors. Otherwise about 40 reports a day needs a steady stream of launches and posts.
3. Meterline's gateway really captures the savings the report promises, so calls close at around 25%.
4. The margin holds at around 10% while providers keep cutting prices.

_Assumption — not yet validated with customers: A1 (typical spend) and A7 (call rate) in particular are estimates, not figures from customer conversations._
