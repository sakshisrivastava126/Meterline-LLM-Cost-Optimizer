import type { Provider } from "./types";

/** Provider names as shown to users; shared by the engine's reason text and the UI. */
export const PROVIDER_LABELS: Readonly<Record<Provider, string>> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq",
};
