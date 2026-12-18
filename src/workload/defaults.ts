import type { FormLine } from "./formValues";

/**
 * A fresh id for a form line. crypto.randomUUID needs a secure context (https or localhost), so
 * fall back to a random string elsewhere, e.g. when the dev server is opened over a LAN IP.
 */
export function newLineId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `line-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * A new, blank-ish line: a mid-tier model on a typical chat workload, so the form is valid as soon
 * as it appears and the user only edits what differs.
 */
export function defaultLine(id: string = newLineId()): FormLine {
  return {
    id,
    provider: "openai",
    modelId: "gpt-6.2-sol",
    taskType: "chat",
    quality: "good_enough",
    requestsPerMonth: "100,000",
    avgInputTokens: "1,000",
    avgOutputTokens: "300",
    repeatedPrefixPct: "30",
    deferrablePct: "0",
  };
}

/**
 * "Try an example": an illustrative two-line workload (not customer data) so a first-time visitor
 * sees a full result in one click.
 * 1. A support chatbot: a long, identical system prompt + help-centre context, answers needed now.
 * 2. Nightly ticket tagging: short labels, every request can wait for the batch API.
 */
export function exampleLines(): FormLine[] {
  return [
    {
      id: newLineId(),
      provider: "anthropic",
      modelId: "claude-sonnet-5-5",
      taskType: "chat",
      quality: "good_enough",
      requestsPerMonth: "300,000",
      avgInputTokens: "2,500",
      avgOutputTokens: "300",
      repeatedPrefixPct: "60",
      deferrablePct: "0",
    },
    {
      id: newLineId(),
      provider: "openai",
      modelId: "gpt-6.2-sol",
      taskType: "classification_extraction",
      quality: "cheapest",
      requestsPerMonth: "150,000",
      avgInputTokens: "1,200",
      avgOutputTokens: "40",
      repeatedPrefixPct: "50",
      deferrablePct: "100",
    },
  ];
}
