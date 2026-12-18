import { MODELS } from "@/data/pricing";
import { PROVIDER_LABELS } from "@/engine/labels";
import type { ModelPrice, Provider } from "@/engine/types";
import {
  modelKey,
  parseModelKey,
  type FormField,
  type FormLine,
  type LineErrors,
} from "@/workload/formValues";
import { Field, NumberField, controlClass } from "./fields";
import { QUALITY_OPTIONS, TASK_OPTIONS } from "./labels";

/** Models grouped by provider, in catalog order, for the grouped select. */
const MODEL_GROUPS: readonly { provider: Provider; models: readonly ModelPrice[] }[] =
  MODELS.reduce<{ provider: Provider; models: ModelPrice[] }[]>((groups, m) => {
    const group = groups.find((g) => g.provider === m.provider);
    if (group) group.models.push(m);
    else groups.push({ provider: m.provider, models: [m] });
    return groups;
  }, []);

const TOKEN_HELP = "~750 words ≈ 1,000 tokens.";

/** DOM id of a line's control, so the calculator can focus the first invalid field. */
export const fieldId = (lineId: string, field: FormField) => `wl-${lineId}-${field}`;

type Props = {
  line: FormLine;
  index: number;
  errors: LineErrors;
  /** Fields the AI intake guessed; each shows an "Estimated" badge. */
  estimated: readonly FormField[];
  /** The phrase from the user's description this line came from, if it came from the AI intake. */
  sourceQuote?: string;
  canRemove: boolean;
  onChange: (patch: Partial<Omit<FormLine, "id">>) => void;
  onRemove: () => void;
};

/** One workload line: a fieldset with every input for that line. */
export function WorkloadLineFields({
  line,
  index,
  errors,
  estimated,
  sourceQuote,
  canRemove,
  onChange,
  onRemove,
}: Props) {
  const id = (field: FormField) => fieldId(line.id, field);
  const title = `Workload ${index + 1}`;

  return (
    // The card is a div so <legend> can stay the fieldset's first child (what screen readers expect)
    // while the Remove button sits beside it.
    <div className="relative rounded-lg border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-950">
      {canRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${title}`}
          className="absolute top-3 right-3 rounded-md px-2 py-1 text-sm font-medium text-zinc-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600 sm:top-4 sm:right-4 dark:text-zinc-300"
        >
          Remove
        </button>
      )}
      <fieldset>
        <legend className="mb-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
          {title}
        </legend>
        {sourceQuote && (
          <p className="-mt-2 mb-4 text-sm text-zinc-600 italic dark:text-zinc-400">
            From your description: &ldquo;{sourceQuote}&rdquo;
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field
              id={id("model")}
              label="Model you use today"
              help="Grouped by provider."
              error={errors.model}
              estimated={estimated.includes("model")}
            >
              {(a11y) => (
                <select
                  {...a11y}
                  value={modelKey(line.provider, line.modelId)}
                  onChange={(e) => {
                    const parsed = parseModelKey(e.target.value);
                    if (parsed) onChange(parsed);
                  }}
                  className={controlClass(Boolean(errors.model))}
                >
                  {MODEL_GROUPS.map((g) => (
                    <optgroup key={g.provider} label={PROVIDER_LABELS[g.provider]}>
                      {g.models.map((m) => (
                        <option key={m.id} value={modelKey(m.provider, m.id)}>
                          {m.displayName}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              )}
            </Field>
          </div>

          <Field
            id={id("taskType")}
            label="What it does"
            help="Model quality is judged per task."
            error={errors.taskType}
            estimated={estimated.includes("taskType")}
          >
            {(a11y) => (
              <select
                {...a11y}
                value={line.taskType}
                onChange={(e) => {
                  const option = TASK_OPTIONS.find((o) => o.value === e.target.value);
                  if (option) onChange({ taskType: option.value });
                }}
                className={controlClass(Boolean(errors.taskType))}
              >
                {TASK_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}
          </Field>

          <Field
            id={id("quality")}
            label="Quality you need"
            help="How much quality you'd trade for a lower bill."
            error={errors.quality}
            estimated={estimated.includes("quality")}
          >
            {(a11y) => (
              <select
                {...a11y}
                value={line.quality}
                onChange={(e) => {
                  const option = QUALITY_OPTIONS.find((o) => o.value === e.target.value);
                  if (option) onChange({ quality: option.value });
                }}
                className={controlClass(Boolean(errors.quality))}
              >
                {QUALITY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}
          </Field>

          <div className="sm:col-span-2">
            <NumberField
              id={id("requestsPerMonth")}
              label="Requests per month"
              help="API calls this workload makes in a month."
              error={errors.requestsPerMonth}
              estimated={estimated.includes("requestsPerMonth")}
              value={line.requestsPerMonth}
              onChange={(v) => onChange({ requestsPerMonth: v })}
              inputMode="numeric"
            />
          </div>

          <NumberField
            id={id("avgInputTokens")}
            label="Average input tokens per request"
            help={`Everything you send, including the system prompt. ${TOKEN_HELP}`}
            error={errors.avgInputTokens}
            estimated={estimated.includes("avgInputTokens")}
            value={line.avgInputTokens}
            onChange={(v) => onChange({ avgInputTokens: v })}
            inputMode="numeric"
          />
          <NumberField
            id={id("avgOutputTokens")}
            label="Average output tokens per request"
            help={`What the model writes back. ${TOKEN_HELP}`}
            error={errors.avgOutputTokens}
            estimated={estimated.includes("avgOutputTokens")}
            value={line.avgOutputTokens}
            onChange={(v) => onChange({ avgOutputTokens: v })}
            inputMode="numeric"
          />

          <NumberField
            id={id("repeatedPrefixPct")}
            label="Repeated prefix (%)"
            help="Share of each prompt that's the same every time, e.g. system prompt."
            error={errors.repeatedPrefixPct}
            estimated={estimated.includes("repeatedPrefixPct")}
            value={line.repeatedPrefixPct}
            onChange={(v) => onChange({ repeatedPrefixPct: v })}
            inputMode="decimal"
            suffix="%"
          />
          <NumberField
            id={id("deferrablePct")}
            label="Can wait up to 24h (%)"
            help="Share of requests that don't need an answer right away, e.g. nightly jobs."
            error={errors.deferrablePct}
            estimated={estimated.includes("deferrablePct")}
            value={line.deferrablePct}
            onChange={(v) => onChange({ deferrablePct: v })}
            inputMode="decimal"
            suffix="%"
          />
        </div>
      </fieldset>
    </div>
  );
}
