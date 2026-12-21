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

## Conversation 3 — not completed

Over the week I contacted about 20 people who pay for LLM APIs (LinkedIn, WhatsApp, alumni groups). Two conversations were completed (above). Two other people agreed and received written questions on 19 Dec but hadn't replied before the deadline, and one booked a call for 28 Dec, after the deadline. I chose to submit two real conversations rather than invent a third.
