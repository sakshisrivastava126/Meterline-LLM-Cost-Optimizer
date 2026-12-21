# Retro (draft)

## 1. The hardest bug: Gemini's "too many states" 502

On Day 3, the first real plain-English request failed. I pasted the example from the brief ("We run a support bot on GPT-4-class models…") and got HTTP 502 `llm_error` in about half a second, every time.

**What I suspected.** Because it failed so fast, I thought the request never reached the model: a wrong API key, or a wrong model id string. Both looked fine.

**What I tried.** The real problem was that I couldn't see anything. Every failure showed the same generic error message, by design, so no provider details leak to the browser. So I added development-only server logging of the underlying provider error: the HTTP status and message, with the API key redacted, and never sent to the browser. That's its own commit (`chore(intake): log provider error causes in development without exposing them`).

**What worked.** The log showed Google's `400 INVALID_ARGUMENT`: "The specified schema produces a constraint that has too many states for serving". Google's message even named the typical causes: long array length limits and numbers with minimum/maximum bounds. My response schema had both: bounds on all five numeric fields (up to 1,000,000,000) and `minItems`/`maxItems` on the lines array. Constrained decoding turns those into a state machine, and mine was too big.

The fix was to send Gemini a simpler schema, keeping the enums but dropping the numeric bounds and array limits. Zod keeps enforcing every one of those limits on the answer, so nothing got looser. The same input then returned HTTP 200 in about 4.6 seconds with two valid lines. I bumped the prompt version to `intake-v3` and added a regression test that the schema sent to Gemini has no `minimum`, `maximum`, `minItems` or `maxItems`.

What I took away: without the dev logs I would have kept guessing at keys and model names. Making failures visible to me, while keeping them invisible to users, was the actual fix.

## 2. A decision I reversed: counting Meterline's discount in the savings flags

On Day 2 the engine first counted all five levers in the total savings, including Meterline's flat 20% committed discount. The "already efficient" (< $50/month) and "high savings" (> $1,000/month) flags were based on that total.

**What changed my mind.** When I looked at the output, the 20% discount alone made any workload over $250/month look "not efficient", even when the team was already on the cheapest model that met their quality bar. That broke the brief's rule not to invent savings. The 20% isn't something a team can do on its own; it's Meterline's offer. Showing it as part of "your savings" would hide the honest "you're already efficient" answer, and anyone who checked the numbers would stop trusting the rest.

**What I did.** I split the totals into self-serve savings (downgrade, routing, caching, batch) and committed savings (the Meterline lever), and based both flags on self-serve savings only (`fix(engine): base efficiency flags on self-serve savings, not committed discount`). On the results page, the headline is always self-serve, and Meterline's discount appears on its own line: "+ $X a month more with Meterline's committed pricing (assumed 20% off list). Not included above."

A smaller reversal on Day 4 came from the same idea. The high-savings CTA first said "Talk to Meterline about capturing $92.10/month more", which undersold Meterline next to $2,359/month of self-serve savings. I reframed it around Meterline's gateway, which captures the savings without the migration work, with the discount on top.

## 3. How the intake prompt evolved

The prompt went through three versions, and the input that broke it was the brief's own example: "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."

- **`intake-v1`.** The first prompt was extraction only, with the 16 catalog model ids, fixed defaults for anything the text doesn't say (for example, a "long system prompt" is 2,000 tokens), an `inferred` list for every guessed field, and delimiters around the user's text against prompt injection. The brief's example is the worked example, and a test checks that the example's answer passes the schema it teaches.
- **`intake-v2`.** Gemini 3.5 Flash-Lite can't turn thinking off completely, and thinking tokens are billed as output and count against the 1,000-token cap. So I pinned thinking to `MINIMAL` and counted thinking tokens in the spend estimate.
- **`intake-v3`.** On the first live test, the brief's example returned HTTP 502 every time. Gemini rejected the response schema as having "too many states" because of the numeric bounds and array limits. I removed them from the schema sent to Gemini and kept them in Zod. The same input then returned two valid lines that matched the worked example closely.

The main lesson: the JSON schema I give the model and the schema I validate with don't have to be the same. The model gets the simplest schema that steers it; my code enforces the strict one. The full prompt, schema and history are in [PROMPTS.md](PROMPTS.md).

## 4. How I used AI coding tools

**Which tools, for what.**

- Claude Code in VS Code: building the app task by task. It wrote code, tests and docs, ran lint, typecheck, tests and the build after each task, and drove headless Chrome to check the UI at 390px and 1280px.
- Claude in the browser: planning the tasks and the specs I handed to Claude Code.
- ChatGPT: once, to audit my pricing data on Day 1.

**What I didn't trust them with.**

- **Prices and benchmark numbers.** Every price had to come from the provider's official page, with a checked date, and I told Claude Code to write `TODO(verify)` instead of guessing.
- **Customer conversations.** Those are mine, and the file has no AI-written content.
- **Commits.** Claude Code was not allowed to run any command that changes git state. After each task it gave me the files to stage and a suggested commit message, and I made every commit myself after reviewing the diff.

**When they were wrong and I caught it.**

- On Day 1, ChatGPT's pricing audit reversed itself on which DeepSeek Flash version was current, and cited a third-party site for Gemini prices. I stopped using it as a source and re-checked everything against official pages only.
- On Day 4, Claude Code's first database migration had no grant for the server role. Saving failed with "permission denied for table reports" because bypassing Row Level Security doesn't grant table privileges by itself. We added `grant select, insert … to service_role`, and the leads migration had it from the start.

## 5. Self-rating (1–10)

- **Discipline — 8/10.** I committed and logged every day and kept going through setbacks, but several days ran late and I pulled the customer work in too close to the deadline.
- **Code quality — 7/10.** The code is typed, tested (147 tests) and checked by CI on every push, but much of it was written by an AI coding agent under my direction and review, so my own hands-on depth is still growing.
- **Design sense — 7/10.** The results page is clear and honest (big numbers, an "already efficient" message, accessible chart), but I relied on the agent's defaults for much of the styling. Mobile Lighthouse scored 99/100/100.
- **Problem-solving — 8/10.** I debugged real issues methodically: the Gemini schema rejection via dev-only logging, and the Supabase table that "didn't exist" via an information_schema query.
- **Product thinking — 8/10.** I kept the numbers honest (self-serve vs Meterline savings, independent-evidence tiers, server-side recompute) and changed the product based on customer feedback, but I only completed two of the three conversations.
