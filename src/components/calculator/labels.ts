import type { QualityRequirement, TaskType } from "@/engine/types";

/** Task types as the form shows them. */
export const TASK_OPTIONS: readonly { value: TaskType; label: string }[] = [
  { value: "chat", label: "Chat / assistant" },
  { value: "classification_extraction", label: "Classification / extraction" },
  { value: "summarisation", label: "Summarisation" },
  { value: "code_generation", label: "Code generation" },
  { value: "rag_qa", label: "Q&A over your documents (RAG)" },
  { value: "agentic", label: "Agents / tool use" },
];

export const QUALITY_OPTIONS: readonly { value: QualityRequirement; label: string }[] = [
  { value: "frontier", label: "Must stay frontier" },
  { value: "good_enough", label: "Good enough is fine" },
  { value: "cheapest", label: "Cheapest that works" },
];
