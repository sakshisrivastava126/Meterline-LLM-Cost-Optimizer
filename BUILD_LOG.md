## Day 1 — 2026-12-16

**Hours worked:** 6 hours

**Shipped today:**

- Set up a Next.js 16 project (with TypeScript, Tailwind, Vitest and Prettier).
- Replaced the default project README with the project structure – then formatted and corrected links.
- Defined a GitHub Actions process to perform code lints, type checks, formatting checks and run tests.
- Edited the README to update decisions and add the web address.
- Defined key types and Zod definitions for workload line data – and wrote validation tests for these.
- Added prices for 16 models (for 6 different providers) – verifying each price against the relevant provider’s web site.
- Pricing information was collated into a separate PRICING_SOURCES.md file.
- Published to Vercel – https://meterline-llm-cost-optimizer-three.vercel.app
- Started customer outreach on LinkedIn: sent call requests to people who pay for LLM APIs; one founder agreed and is scheduling a call

**Learned:**

- LLM prices vary in more ways than simply by the number of input/output tokens. For example DeepSeek applies a x2 premium during certain busy periods. Groq also provides a bulk pricing discount which does not combine with their cache discount. And from 2027-01-12 Gemini 4 alters its cache policy. Rather than ‘flattening’ these details I have defined new typed properties to capture them – as the cost calculation process must recognise them.
- Sometimes different official sites provide differing information. For example, Mistral’s Frequently Asked Questions contains older pricing details than those shown in their documentation. For each figure I identify which official site it came from. Where there are conflicting details between sites I highlight this.
- The CI environment always starts with a fresh computer – meaning that any local machine cached data (such as Next.js auto-generated types) needs to be re-created within CI. Hence type checking begins by executing ‘next typegen’.

**Stuck on:**

- I was unable to locate 18 models (as requested in the brief). Both DeepSeek and Groq (for Llama) display ‘Contact Sales’ rather than model specific pricing. Rather than making up a ‘middle range’ of models I elected to transparently recognise the limited numbers of models available (just 16). Reasons for this choice are explained in PRICING_SOURCES.md.
- Determining which sites to rely upon proved challenging. At one point I used ChatGPT to help verify information – but this then provided contradictory information regarding DeepSeek’s Flash model. It also referenced a non-official site for Gemini pricing. To resolve this I reverted to only using official sites and personally verified any contentious data.

**Tomorrow:**

- Define the cost calculation process using a specific sequence of cost control levers (degrade, route, cache, bulk, commit). Also create a test to confirm that cost savings are not double counted.
- Create MODEL_TIERS.md – associating a source for each model tier.
- Determine answers for remaining issues – including how to combine DeepSeek’s on and off peak pricing; smallest prompts which can be cached; and whether to allow (and in what order) bulk and cache discounts to be combined (default behaviour).
- Develop multi-line workload input form – including functionality to save data to browser local storage.
- Continue to progress marketing – and arrange another meeting.

## Day 2 — 2026-12-17

**Hours worked:** 5

**Shipped today:**

- Built cost engine – using 5 levers (downgrade, routing, cache, batch and finally committed discount) in sequence. Savings from each lever is ‘pre-lever cost’ less ‘post-lever cost’, and so cannot be double-counted.
- Split out self-serve (downgrade, route, cache and batch) and Meterline’s 20% committed discount savings. Used self-serve savings to determine ‘already efficient’ and ‘high savings’.
- Created MODEL_TIERS.md file containing details of 16 models across 6 tasks. Source(s) for each model tier were identified and areas where decisions had to be made were noted.
- Introduced requirement that for ‘strong’ and ‘frontier’ model recommendations there should be at least one external (not just provider provided) source (for instance leaderboard or benchmark).
- Identified changes of provider in recommendations. For each of the top 3 recommended models provided a brief summary of the pros and cons of making that choice (for example, needing to generate a new API key and re-test prompts; and noting data location for DeepSeek).
- Integrated actual prices and model tiers into the engine. Now 52 tests successfully run (including checking that savings aren’t double counted).
- Customer contact – one customer refused to proceed. Another arranged to meet me on 28th Dec (after my deadline – so I requested they move this forward). A third provided me with their phone number.

**Learned:**

- That levers do affect each other. Cache savings must be determined for the recommended model (rather than the model being replaced). And routing is only relevant if a model hasn’t already been downgraded.
- As good as the weakest supporting information for a recommendation is. If a recommendation claimed to offer 95% savings but was supported only by the vendors own benchmark results then customers would lose confidence in the whole analysis.
- Including Meterline’s discount as providing savings would obscure the genuine "you're already efficient" message. Hence these must be presented in separate sections.

**Stuck on:**

- Initially my routing rule never activated as there was never a lower cost model available to route to (as no downgrade had occurred). I then modified the routing process to use the ‘cheapest’ quality level to simplify requesting models.
- Several leaderboards (SWE-bench, LiveCodeBench and BFCL) use JavaScript to retrieve data – and so couldn’t be analysed automatically. Both coding and agentic tiers are more reliant on LMArena, Artificial Analysis and Aider for data.
- Identifying further customers to contact prior to the 21st. Only one customer managed to arrange to meet me after my deadline.

**Tomorrow:**

- Develop multi-line work request form (stored in browser’s local storage) and link to engine.
- Provide simple interface for entering data – make LLM request (with JSON response). Validate data entered. Allow customer to check/modify data. If required revert to paper-based form for entry.
- Implement anti-abuse functionality – limit requests per IP address, restrict maximum input length and set a daily limit on expenditure on LLMs.
- Further contact customers to secure 3 appointments (prior to 20th).
