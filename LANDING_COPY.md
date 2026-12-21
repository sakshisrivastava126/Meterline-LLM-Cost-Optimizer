# Landing copy

## Hero headline

Find out what your LLM API bill should be

## Subheadline

Describe your workloads. We price them across 16 models from 6 providers and show which changes cut your spend, and why.

## Primary CTA

**Calculate savings** (secondary: "Try an example", which fills in a sample workload and shows the results straight away)

## Social proof (mocked)

> **Mocked for this draft: not real customers, quotes or numbers. Replace before launch or show it clearly labelled as mocked.**
>
> "We were sending ticket tagging to our flagship model. The report showed the same job on a small model for a fraction of the cost." (mocked quote, Head of Engineering, Series A SaaS company)
>
> **1,200 workloads analysed · $3.4M in yearly savings found** (mocked figures)

## FAQ

### Is my data stored?

Only if you choose to save. The form is kept in your own browser so it survives a reload. When you save or share a report, we store the workload numbers (models, volumes, token counts) and the calculated savings, under a random link that anyone with the link can open. If you enter your email, it's stored with your optional company, role and spend band in a separate table and is never shown on the public report. If you use the plain-English box, your text is sent to Google's Gemini API on its free tier, which may use it to improve Google's models, so don't paste confidential details. TODO(Sakshi): add how someone can ask for their email or report to be deleted.

### How accurate is this?

Prices come from each provider's official pricing page, and every price shows the date it was checked ([pricing sources](PRICING_SOURCES.md)). Quality tiers per task come from public benchmarks and leaderboards, with sources for each placement ([model tiers](MODEL_TIERS.md)). The savings are estimates from the volumes you enter, not a guarantee: benchmarks don't know your prompts, so test a recommended model on your own traffic before switching.

### Do you need my API key or access to my account?

No. You describe your usage (or fill in the form), and everything is calculated from published prices. We never connect to your provider accounts.

### Which models and providers are covered?

16 models from OpenAI, Anthropic, Google, Mistral, DeepSeek and Groq (open-weight models), with each provider's flagship, mid-tier and smallest model where it publishes a price. The levers are cheaper models, prompt caching, batch pricing and routing easy requests to a smaller model.

### Why is it free, and what is Meterline?

Meterline sells committed-use LLM capacity at a discount and runs a gateway that routes each request to the cheapest model that can handle it. The calculator is free and shows what you can save on your own first; Meterline's offer is always shown separately, and only highlighted when the savings are large.
