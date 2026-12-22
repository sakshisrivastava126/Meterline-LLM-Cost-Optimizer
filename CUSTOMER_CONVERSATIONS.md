# Customer conversations

Conversations with people who build products on LLM APIs. Quotes are as close to their words as my notes allow; conversation 1 was in Hindi/Hinglish and is translated.

## Conversation 1 — Phone call, 19 Dec 2026

**Name:** Shubham Kumar
**Role:** AI engineer (full-stack); builds agents and RAG systems for early-stage founders and evaluates LLM output quality
**Company stage:** Freelance / consultant working with early-stage startups
**Approximate monthly LLM spend:** Not shared; he didn't give concrete numbers
**Format:** ~15-minute phone call. Quotes are translated from Hindi/Hinglish from my notes, close to his wording.

**What he said:**

- Model choice starts with **the client's budget**, then he tests candidates against a small set of the client's own cases: "We choose the model based on the client's budget, then test it on 3–4 test cases to decide how the LLM performs."
- For RAG he evaluates each stage separately: "What is the retriever retrieving, what is the generator generating, and do they actually match?"
- He doesn't trust vendor benchmarks: "The benchmarks companies launch are run on their own datasets. That doesn't mean the model will perform well for other companies. The day it generates proper results for _your_ company, that's the best model."
- Latency matters alongside cost and quality.
- On cost: "Prompt caching is very important. Without it you're spending a lot." He also mentioned KV caching.

**Most surprising thing:** He chooses models **budget-first, then checks quality**, not quality-first. And he treats public benchmarks as a starting point at best; a model is only "best" once it works on the client's own data.

**What it changed in the product:**

- Added a "Test before switching" note to every recommendation: benchmark-based tiers are a starting point, so run 3–5 of your own real prompts on the recommended model before switching.
- Confirmed the independent-evidence rule in MODEL_TIERS.md (vendor-published scores alone can't make a model "strong").
- Reinforced that caching is worth showing as its own lever in the results.

## Conversation 2 — Phone call, 20 Dec 2026

**Name:** Rahul Raj
**Role:** Senior software developer; his product includes a customer-facing chatbot
**Company stage:** Early-stage; the product is currently going through a patent process
**Approximate monthly LLM spend:** $0. The chatbot currently runs on Gemini's free tier
**Format:** ~10-minute phone call. His answers were short; quotes are his words.

**What he said:**

- The chatbot handles shipping requests: it looks up a user's order and gives current status and delivery details, for about **100 users a day**.
- Asked whether he compared other models before choosing Gemini's free tier: "No."
- Asked what would make him move to a paid model: "Usage limit."
- Asked how he'd choose a model once he pays: "Usage limit, latency, and decent answers."
- After seeing the tool: "Good tool."

**Most surprising thing:** He never compared models. He picked a free tier by default, and the only thing that would make him reconsider is hitting its usage limit. Price comparison isn't on his radar until then. Like the AI engineer in conversation 1, he named **latency** as a deciding factor, which my tool doesn't measure.

**What it changed in the product:**

- Added a note to the results page's Assumptions: "Latency and rate limits aren't modelled. Check them for the recommended model before switching."
- Added "teams about to outgrow a free tier" as an early-user segment in GTM.md. They need to know what paid usage will cost _before_ the limit hits.

## Conversation 3 — Async via LinkedIn messages (added after the deadline)

> Received on 22 Dec 2026, the day after the submission deadline. Questions were sent on 19 Dec. Added for completeness; it was not part of the original submission.

**Name:** Satya Mohan Mosalikanti
**Role:** Freelance AI developer; builds RAG apps, agents and workflow automation for startups and businesses
**Company stage:** Freelance / agency work for clients
**Approximate monthly LLM spend:** Not given; the client pays, and it depends on their requirements and team size
**Format:** Written answers over LinkedIn messages. Quotes are his words.

**What he said:**

- He picks a model by task: "suppose purpose is research bot and needs elaborate answer or explanation based on document I use gemini model, for coding I use claude and for overall best performance gpt"
- On who pays: "Api bills are always on client as they use the application I built for them… based on that info we calculate the cost"
- On RAG cost: "most of the cost come from improper indexing of vector databases if done right costs could be minimal… building proper architecture is most viable factor"
- On switching: he once moved a self-hosted project from a 37B to a 7B model; "obviously it wasn't that efficient but gave answer faster"
- On trusting a "save 40%" claim: a founder "would probably ask about the cost for switching the model… and asks the tradeoffs after the change. What are we changing the model for what do we gain and what do we loose."

**Most surprising thing:** "A typical founder would spend more on expensive model if switching means to loose efficiency." Savings alone don't sell a switch; the founder weighs the migration effort and the risk to quality.

**What it would change in the product (not built, came after the deadline):**

- Show an estimated one-time switching cost next to each recommendation, so the saving is a net figure.
- A pre-build estimate mode for consultants quoting clients, who need costs before anything is running.
- Third conversation to mention speed, which supports adding latency as the next feature.
