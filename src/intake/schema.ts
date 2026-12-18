import { z } from "zod";
import {
  MAX_WORKLOAD_LINES,
  MIN_WORKLOAD_LINES,
  providerSchema,
  qualitySchema,
  taskTypeSchema,
  workloadLineSchema,
} from "@/engine/schema";
import type { ModelPrice } from "@/engine/types";

/*
 * What the intake LLM must return, validated before anything reaches the form.
 *
 * An intake line is a WorkloadLine without `id` (ids are created in the browser, not by the model)
 * plus `inferred`, the fields the model guessed rather than read, and an optional `sourceQuote`.
 * Bounds come from workloadLineSchema, so the form and the intake can never disagree. There is no
 * coercion: "40000" (a string) is rejected, not converted.
 */

/** WorkloadLine fields the model fills in; `inferred` may only name these. */
export const INTAKE_FIELDS = [
  "provider",
  "modelId",
  "taskType",
  "quality",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "repeatedPrefixShare",
  "deferrableShare",
] as const;

export type IntakeField = (typeof INTAKE_FIELDS)[number];

/** Longest sourceQuote kept; the whole input is at most 2,000 characters. */
export const MAX_SOURCE_QUOTE = 300;

/** Shape only. Unknown keys are stripped (zod's default for objects). */
const intakeLineShape = workloadLineSchema.omit({ id: true }).extend({
  /** Every field the model guessed rather than read from the text. Duplicates are removed. */
  inferred: z
    .array(z.enum(INTAKE_FIELDS))
    .max(INTAKE_FIELDS.length * 2)
    .transform((fields) => [...new Set(fields)]),
  /** The phrase from the user's text this line came from. */
  sourceQuote: z.string().max(MAX_SOURCE_QUOTE).optional(),
});

export type IntakeLine = z.infer<typeof intakeLineShape>;

/** Error messages for the catalog checks, so tests (and logs) can tell them apart. */
export const UNKNOWN_MODEL = "modelId is not in the catalog";
export const PROVIDER_MISMATCH = "modelId belongs to a different provider";

/** Intake line schema that also checks the model against `catalog`. */
export const intakeLineSchemaFor = (catalog: readonly ModelPrice[]) =>
  intakeLineShape.superRefine((line, ctx) => {
    const model = catalog.find((m) => m.id === line.modelId);
    if (!model) ctx.addIssue({ code: "custom", message: UNKNOWN_MODEL, path: ["modelId"] });
    else if (model.provider !== line.provider) {
      ctx.addIssue({ code: "custom", message: PROVIDER_MISMATCH, path: ["provider"] });
    }
  });

/** The model's whole answer: an object with 1–10 lines. */
export const intakeOutputSchemaFor = (catalog: readonly ModelPrice[]) =>
  z.object({
    lines: z.array(intakeLineSchemaFor(catalog)).min(MIN_WORKLOAD_LINES).max(MAX_WORKLOAD_LINES),
  });

export type IntakeParseResult =
  | { ok: true; lines: IntakeLine[] }
  | { ok: false; error: "malformed_json" | "schema"; issues: string[] };

/**
 * Validates the model's raw answer: a JSON string (parsed here) or an already-parsed value.
 * Tolerates a ```json fence around the JSON; nothing else is repaired.
 */
export function parseIntakeOutput(raw: unknown, catalog: readonly ModelPrice[]): IntakeParseResult {
  let value = raw;
  if (typeof raw === "string") {
    const unfenced = raw
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");
    try {
      value = JSON.parse(unfenced);
    } catch {
      return { ok: false, error: "malformed_json", issues: ["Output is not valid JSON"] };
    }
  }
  const parsed = intakeOutputSchemaFor(catalog).safeParse(value);
  if (parsed.success) return { ok: true, lines: parsed.data.lines };
  return {
    ok: false,
    error: "schema",
    issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
  };
}

/**
 * JSON Schema sent to Gemini as `responseJsonSchema`, so generation is constrained to the catalog's
 * ids and the allowed enums. Written by hand because Gemini supports only a subset of JSON Schema
 * (no "$schema", no custom refinements).
 *
 * Deliberately WITHOUT numeric bounds (minimum/maximum) or array length limits (minItems/maxItems):
 * with them, Gemini refused every request with 400 INVALID_ARGUMENT, "The specified schema produces
 * a constraint that has too many states for serving", naming "integers or numbers with
 * minimum/maximum bounds" and "long array length limits" as typical causes (found in testing,
 * 2026-12-18; see PROMPTS.md "What didn't work"). The bounds aren't lost: the Zod schema above
 * enforces every bound and the 1–10 line limit on every answer, and the prompt states them.
 * The enums stay, because they keep the model to catalog ids.
 */
export function intakeJsonSchema(catalog: readonly ModelPrice[]) {
  return {
    type: "object",
    properties: {
      lines: {
        type: "array",
        items: {
          type: "object",
          properties: {
            provider: { type: "string", enum: [...providerSchema.options] },
            modelId: { type: "string", enum: catalog.map((m) => m.id) },
            taskType: { type: "string", enum: [...taskTypeSchema.options] },
            quality: { type: "string", enum: [...qualitySchema.options] },
            requestsPerMonth: { type: "integer" },
            avgInputTokens: { type: "integer" },
            avgOutputTokens: { type: "integer" },
            repeatedPrefixShare: { type: "number" },
            deferrableShare: { type: "number" },
            inferred: { type: "array", items: { type: "string", enum: [...INTAKE_FIELDS] } },
            sourceQuote: { type: "string" },
          },
          required: [...INTAKE_FIELDS, "inferred"],
        },
      },
    },
    required: ["lines"],
  };
}
