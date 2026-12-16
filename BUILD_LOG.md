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
