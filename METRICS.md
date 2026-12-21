# Metrics

## North Star: qualified reports per week

A **qualified report** is a report that is saved (or emailed) **and** shows at least $1,000/month in self-serve savings, **or** any report that leads to a Meterline call request.

**Why not daily active users:** teams use this a few times a year (when the bill jumps, a model launches, or a budget review comes up), so DAU would reward the wrong thing. What matters to Meterline is how many teams with large, fixable spend it meets each week. "Qualified" filters out curiosity visits and tiny workloads. A save means the person cared enough to keep or share the result, and starts the growth loop: saved reports have a public link with the savings in the preview image.

## Input metrics

1. **Visitor → calculated report rate:** is the input easy enough? Split by manual form vs plain-English intake, and by AI fallbacks.
2. **Report → save/share rate:** are the results trusted and worth sharing? This drives the `/r/[id]` link-preview loop.
3. **Report → email/lead rate,** split by kind (save, Meterline call, price alert). The call rate on high-savings reports is closest to revenue.

## What to instrument first

The database already records outcomes: `reports` (with their savings) and `leads` (by `kind`), so "qualified reports per week" is one query today. What's missing is the top of the funnel. First, add cookieless event counts for:

- `page_view` with referrer (which channel works);
- `calculate` (manual vs intake, savings band);
- `intake_result` (success or failure reason);
- `share_click` and `report_view` on `/r/[id]` with referrer (the share loop).

No personal data goes into events.

## What would make me change direction

These thresholds are assumptions to check against real data, not measured numbers:

- **Under 1 in 10 reports with ≥ $1,000/month self-serve savings after ~500 reports:** visitors aren't Meterline's buyers. Change audience and channels, not the product.
- **Report → save/share under ~5%:** people don't trust the result. Fix trust first: clearer sources and trade-offs.
- **Call requests under ~2% of qualified reports:** a calculator, not a lead source. Test a different offer, such as "we'll set up routing for you".

_Assumption — not yet validated with customers: the thresholds are starting points to revisit after the first week of real traffic._
