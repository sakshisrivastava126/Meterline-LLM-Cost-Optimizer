/**
 * Caveats added after customer conversations (see CUSTOMER_CONVERSATIONS.md): an AI engineer
 * said vendor benchmarks are run on vendors' own data and he tests 3–4 real cases before
 * choosing; both people named latency, and one named usage limits, as deciding factors.
 */
export const TEST_BEFORE_SWITCHING =
  "Tiers come from public benchmarks, which vendors often run on their own data. Test 3–5 of your real prompts on the recommended model before switching.";

export const LATENCY_NOT_MODELLED =
  "Latency and rate limits aren't modelled. Check them for the recommended model before switching.";
