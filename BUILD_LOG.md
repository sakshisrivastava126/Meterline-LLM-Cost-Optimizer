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

## Day 3 — 2026-12-18

**Hours worked:** 5

**Shipped today:**

- Built multi-line form (continued from Day 2) including model selector, easy-to-understand prompts, real-time form checks and ‘Try an example’ functionality. Form data is also stored (in browser) using localStorage so that it persists between sessions.
- Linked form to cost engine to perform analysis in-browser. If self-serve cost savings are less than $50/month an unembellished message is shown stating that “you’re already saving efficiently”.
- Added easy to understand customer information gathering process – including calling Gemini 3.5 Flash-Lite, defining a JSON schema, validating responses using Zod, displaying ‘Estimated’ indicators for guessed answers and providing an opportunity to check gathered data prior to analysing it.
- Provided a back-up option to use the non-AI form. Appropriate messages are displayed to inform users when various issues occur (AI not enabled, API rate limit exceeded, max daily usage reached, timeout and/or errors from AI service).
- Also implemented anti-abuse measures including limiting requests per IP address (5 per minute, 20 per day). There is also a maximum input length (2000 characters) and a pre-call daily limit on how much is spent on LLMs (in production the AI will turn off if Redis is not set up).
- Created a PROMPTS.md file containing details of the prompt along with schema definition. Included the first real instance of something that didn’t work!
- Initiated creation of (full) results display including summary statistics, line-by-line data and top 3 model comparison. Also included a graph to illustrate leverage and action buttons based on cost savings (to be edited if not completed).
- Passed 111 tests (none of which actually make calls to real LLMs).
- Contacted customers – both via social media posts and via direct messages. One customer committed to speaking with me tomorrow.

**Learned:**

- Gemini does not like a complex schema for structuring model responses. Limits on numbers and arrays are also considered part of this complexity. To overcome this issue – I made changes to send a less complex schema to Gemini. Number and array restrictions were then validated using my own Zod checks – ensuring that nothing became more lax.
- Closing down (rather than leaving systems open) provides a more secure approach. Should the rate limiter not be accessible in production then the AI turns off (rather than continuing to run without protection).
- Adding (test only) log statements is useful. Initially I did not do this and so all errors resulted in the same generic message – “AI support encountered an issue”. This made it difficult to ascertain reasons for any problems.

**Stuck on:**

- The initial genuine customer data collection request resulted in a 502 error (around half a second later). I initially thought that either my API key or model designation may have been incorrect. Using test only logs (with hidden API key) revealed that Google was returning an error stating "schema produces a constraint that has too many states". Stripping out number and array restrictions from the Gemini schema resolved this issue.
- Arranged to speak to customers on a Friday. However, most of those I contacted could not speak before my cut-off date.

**Tomorrow:**

- Speak to customer (document this on the same day)
- Store customer reports in Supabase. Provide customers with a shareable link to each report (with customer details and business name stripped out).
- Collect customer emails following provision of results. Include a link to the customer report (using Resend) within the email.
- Create variable Open Graph image (showing cost saving details) and add Twitter/X meta tags.
- Configure Upstash and Vercel to set environment variables – enabling data collection (intake) to function on the production version of the website. (Remove this section if this has already been completed today).

## Day 4 — 2026-12-19

**Hours worked:** 6

**Shipped today:**

- Created a complete results interface including key head-line information (present, optimised and annual self-serve savings) and ‘recommended action’ cards (with one line explanation) for each workload. Also created a top-three models table (cost & quality and compromise) and a customised SVG graph showing savings for each lever – together with a ‘View as table’ option for screen-readers.
- Added ‘if already efficient’ and low-savings price-reduction prompts, along with ‘Save this report’ (as default) and a Meterline section for savings >$1,000 per month.
- Revised the Meterline prompt to take advantage of its routing functionality (to realise savings – without needing to make any changes) rather than just the 20% discount.
- Configured Supabase and created a ‘reports’ table with Row Level Security – the public key cannot access or modify this.
- Saved reports receive both a public URL (/r/) and a read-only copy. There is also a dynamic Open Graph image (with savings amount) and Twitter/X metadata.
- Each saved report is re-calculated by the server and so no-one can post false savings reports using our URLs (tested with a $9,999,999 false claim).
- 136 tests passed.
- Customer: For example, spoke to an AI product developer working with start-ups – or did not. Sent some queries via WhatsApp to an AI/ML professional who requested them.

**Learned:**

- A shared URL is key to driving further engagement – hence the savings amount must be displayed in the preview. Simple URLs are not clicked.
- Never rely on data sent from a user’s browser. Server-side re-calculation is low-cost and prevents people posting false reports.
- In Supabase, avoiding Row Level Security does not provide access to a table – the server key still requires specific permissions to be allowed to do so.
- Meterline provides an automated way of switching (to realise savings) via its router – not just providing a 20% off discount. Initially, however, the prompt was based around the discount and appeared to suggest that a $92/month ‘extra’ was available alongside $2,359/month in savings.

**Stuck on:**

- Initial attempt to save a report failed as the relevant table had not been created (as I had not executed the SQL). Then, a second error occurred – ‘permission denied’ as the database migration had never provided permission for the server role. Adding ‘grant select, insert … to service_role’ resolved this.
- More recently, Supabase refers to two types of keys as ‘publishable’ and ‘secret’ – rather than ‘anon’ and ‘service_role’, which required some investigation.
- Customers also made contact at the weekend. Whilst agreeing, they frequently did not specify when.

**Tomorrow:**

- Add all the required environment variables (Upstash, Supabase, Gemini and SITE_URL) to Vercel and re-deploy – to enable AI input and report saving functionality on the production website.
- Capture emails following report generation and store in Supabase. An email from Resend includes a link to the relevant report. Also allow customers to sign-up for price reduction notifications.
- Test Lighthouse on phones and address any issues below required standards.
- Document customer contacts and then create GTM.md, UNIT_ECONOMICS.md, METRICS.md, LANDING_COPY.md, ARCHITECTURE.md, TESTS.md and RETRO.md.
- Take screenshots and produce a demonstration video for the README.

## Day 5 — 2026-12-20

**Hours worked:** 3

**Shipped today:**

- Email including (optional) firm, position and price band – requested only after user views their analysis.
- Leads also stored in a Supabase ‘leads’ table (with Row Level Security) – contacts never displayed on any reports.
- Email re-sent with a link to the saved report. Three variations of text are used for ‘save report’, ‘call Meterline’ and ‘price drop alert’.
- Even if emails cannot be sent, leads and reports are saved and the link is displayed.
- Anti-spam – a concealed ‘trap’ field and restriction to 5 entries per IP address per hour.
- Reports described without using ‘you’ (or similar) when referring to another person’s information.
- End-to-end testing confirmed that leads were successfully stored (correctly) and the public key was restricted. No contacts were displayed on /r/.
- 147 tests successful.
- Customers: Sent queries to two AI developers (who develop for start-ups) – both responded (and are responding).

**Learned:**

- Separate personal information (such as email addresses) from public information to ensure that no-one can discover who generated a report via a link.
- Save leads prior to emailing. Should emails not go through then users still receive their link and nothing is lost.
- A concealed trap is a low-cost method to prevent basic automated programmes from submitting information – avoiding the need for a CAPTCHA.

**Stuck on:**

- For around one hour the app could not locate the ‘leads’ table. I thought perhaps I was working on the incorrect project and that my local cache may have been out of date. However, when I made a database query to check for tables in ‘information_schema.tables’ – zero rows were returned. In fact the SQL had never executed. Once I re-ran the migration the problem was resolved.
- I had configured Resend but neglected to enter its key into .env.local. As a result the initial test used the "here's your link" alternative (and did not send any email).

**Tomorrow:**

- Add all environment variables to Vercel and re-deploy. Then test receiving, storing and emailing using the live URL.
- Run Lighthouse (for mobile) and correct any issues below required standard.
- Produce screenshots and a video to support the README.
- Document customer interactions. Also produce GTM.md, UNIT_ECONOMICS.md, METRICS.md, LANDING_COPY.md, ARCHITECTURE.md, TESTS.md and RETRO.md.
- Do final checks and deliver by evening.

## Day 6 — 2026-12-21

**Hours worked:** X

**Shipped today:**

- Produced and finalised ARCHITECTURE.md, TESTS.md, README.md (including 3 screen shots), LANDING COPY.md, METRICS.md, GTM.md, UNIT ECONOMICS.md and RETRO.md.
- Also documented two customer discussions and stated why a third could not be completed.
- Implemented improvements based on customer comments – a ‘test before switching’ comment relating to suggested products and a statement that latency and rate limiting are not modelled.
- Inserted a statement beneath the plain English section stating that information is sent to Gemini’s free version.
- Deleted a link to share on LinkedIn (only X shares). Added production variables to Vercel and re-deployed.

**Learned:**

- Even brief customer discussions can affect the product. Both mentioned latency (which my tool does not analyse) and one pointed out that companies test their own data against each other’s performance metrics.
- Being open about areas where I do not have information produces more reliable documentation.

**Stuck on:**

- Securing sufficient customer discussions – around 20 people were approached and 2 had discussions. Two did not respond in time and one made an appointment after the cut-off date.
- As discussed above, more time was taken than expected to complete both the documentation and checks – and therefore I did not perform a Lighthouse analysis or make a video to demonstrate prior to submitting.

**Tomorrow:**

- I will submit. Then I will perform a Lighthouse analysis of the published site, confirm that a send domain has been set-up in Resend (to allow emails to be sent to any email address) and contact those who responded after the cut-off date.
