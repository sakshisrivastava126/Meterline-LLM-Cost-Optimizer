import {
  MAX_REQUESTS_PER_MONTH,
  MAX_TOKENS_PER_REQUEST,
  MAX_WORKLOAD_LINES,
  MIN_WORKLOAD_LINES,
  providerSchema,
  workloadLineSchemaFor,
} from "@/engine/schema";
import type {
  ModelPrice,
  Provider,
  QualityRequirement,
  TaskType,
  WorkloadLine,
} from "@/engine/types";

/*
 * The form keeps what the user typed (strings, percentages 0–100); the engine wants validated
 * numbers and fractions 0–1. This module is the only place that converts between the two, so the
 * conversion can be tested without React.
 */

/** One workload line as the form holds it. Numeric fields are the raw text from the inputs. */
export type FormLine = {
  id: string;
  provider: Provider;
  modelId: string;
  taskType: TaskType;
  quality: QualityRequirement;
  requestsPerMonth: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  /** 0–100, as typed. Stored on WorkloadLine as repeatedPrefixShare (0–1). */
  repeatedPrefixPct: string;
  /** 0–100, as typed. Stored on WorkloadLine as deferrableShare (0–1). */
  deferrablePct: string;
};

/** Form fields that can show an inline error. The provider + model select is one field. */
export type FormField =
  | "model"
  | "taskType"
  | "quality"
  | "requestsPerMonth"
  | "avgInputTokens"
  | "avgOutputTokens"
  | "repeatedPrefixPct"
  | "deferrablePct";

export type LineErrors = Partial<Record<FormField, string>>;

export type ConversionResult =
  | { ok: true; lines: WorkloadLine[] }
  | {
      ok: false;
      /** Field errors keyed by FormLine.id; lines without errors are absent. */
      errors: Record<string, LineErrors>;
      /** An error about the workload as a whole (e.g. too many lines). */
      formError?: string;
    };

/** Order in which fields appear on screen, so "first error" means the first one a user sees. */
export const FIELD_ORDER: readonly FormField[] = [
  "model",
  "taskType",
  "quality",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "repeatedPrefixPct",
  "deferrablePct",
];

const fmt = (n: number) => n.toLocaleString("en-US");

const REQUIRED = "Required.";
const FIELD_MESSAGES: Record<FormField, string> = {
  model: "Pick a model from the list.",
  taskType: "Pick a task type.",
  quality: "Pick a quality requirement.",
  requestsPerMonth: `Enter a whole number from 0 to ${fmt(MAX_REQUESTS_PER_MONTH)}.`,
  avgInputTokens: `Enter a whole number of tokens from 0 to ${fmt(MAX_TOKENS_PER_REQUEST)}.`,
  avgOutputTokens: `Enter a whole number of tokens from 0 to ${fmt(MAX_TOKENS_PER_REQUEST)}.`,
  repeatedPrefixPct: "Enter a percentage from 0 to 100.",
  deferrablePct: "Enter a percentage from 0 to 100.",
};

/** WorkloadLine keys mapped back to the form field that shows their error. */
const SCHEMA_TO_FIELD: Partial<Record<PropertyKey, FormField>> = {
  provider: "model",
  modelId: "model",
  taskType: "taskType",
  quality: "quality",
  requestsPerMonth: "requestsPerMonth",
  avgInputTokens: "avgInputTokens",
  avgOutputTokens: "avgOutputTokens",
  repeatedPrefixShare: "repeatedPrefixPct",
  deferrableShare: "deferrablePct",
};

/** The form field that shows a WorkloadLine key (provider and modelId share the model select). */
export const formFieldFor = (key: string): FormField | undefined => SCHEMA_TO_FIELD[key];

/**
 * Reads a number the way people type it: surrounding spaces, thousands separators ("1,000" or
 * "1 000") and a trailing "%" are allowed. Returns null for empty input and NaN for anything else
 * that isn't a plain decimal number (so "1e6", "abc" and "12abc" are rejected, unlike Number()).
 */
export function parseNumberInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/%$/, "").replace(/[,\s]/g, "");
  if (cleaned === "") return null;
  return /^-?\d+(\.\d+)?$/.test(cleaned) ? Number(cleaned) : Number.NaN;
}

/** The select's value for a model. Ids may contain "/" (Groq's "openai/gpt-oss-120b"), so ":" separates. */
export const modelKey = (provider: Provider, modelId: string) => `${provider}:${modelId}`;

/** Inverse of modelKey; null if the provider part isn't a known provider. */
export function parseModelKey(key: string): { provider: Provider; modelId: string } | null {
  const at = key.indexOf(":");
  if (at < 0) return null;
  const provider = providerSchema.safeParse(key.slice(0, at));
  const modelId = key.slice(at + 1);
  return provider.success && modelId !== "" ? { provider: provider.data, modelId } : null;
}

const NUMERIC_FIELDS = [
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "repeatedPrefixPct",
  "deferrablePct",
] as const satisfies readonly FormField[];

/**
 * Converts form lines to engine input: strings → numbers, percentages (0–100) → fractions (0–1),
 * then validates every line with the shared Zod schema against `catalog` (so the model must exist
 * for the chosen provider). Returns either all lines or per-field error messages; never throws.
 */
export function toWorkloadLines(
  formLines: readonly FormLine[],
  catalog: readonly ModelPrice[],
): ConversionResult {
  if (formLines.length < MIN_WORKLOAD_LINES || formLines.length > MAX_WORKLOAD_LINES) {
    return {
      ok: false,
      errors: {},
      formError: `Add between ${MIN_WORKLOAD_LINES} and ${MAX_WORKLOAD_LINES} workloads.`,
    };
  }

  const schema = workloadLineSchemaFor(catalog);
  const lines: WorkloadLine[] = [];
  const errors: Record<string, LineErrors> = {};

  for (const form of formLines) {
    const lineErrors: LineErrors = {};
    const num: Record<(typeof NUMERIC_FIELDS)[number], number> = {
      requestsPerMonth: Number.NaN,
      avgInputTokens: Number.NaN,
      avgOutputTokens: Number.NaN,
      repeatedPrefixPct: Number.NaN,
      deferrablePct: Number.NaN,
    };
    for (const field of NUMERIC_FIELDS) {
      const value = parseNumberInput(form[field]);
      if (value === null) lineErrors[field] = REQUIRED;
      else if (Number.isNaN(value)) lineErrors[field] = FIELD_MESSAGES[field];
      else num[field] = value;
    }

    const parsed = schema.safeParse({
      id: form.id,
      provider: form.provider,
      modelId: form.modelId,
      taskType: form.taskType,
      quality: form.quality,
      requestsPerMonth: num.requestsPerMonth,
      avgInputTokens: num.avgInputTokens,
      avgOutputTokens: num.avgOutputTokens,
      // The form shows percentages; the engine works in fractions.
      repeatedPrefixShare: num.repeatedPrefixPct / 100,
      deferrableShare: num.deferrablePct / 100,
    });

    if (parsed.success) {
      lines.push(parsed.data);
      continue;
    }
    for (const issue of parsed.error.issues) {
      const field = SCHEMA_TO_FIELD[issue.path[0] ?? ""];
      // A parse error ("Required.") already explains the problem better than the schema's.
      if (field && !lineErrors[field]) lineErrors[field] = FIELD_MESSAGES[field];
    }
    errors[form.id] = lineErrors;
  }

  return Object.keys(errors).length === 0 ? { ok: true, lines } : { ok: false, errors };
}
