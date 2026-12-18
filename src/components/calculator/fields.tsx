import type { ReactNode } from "react";

/** Shared input styling. text-base (16px) stops iOS Safari zooming in on focus. */
export const controlClass = (invalid: boolean) =>
  [
    "block w-full rounded-md border bg-white px-3 py-2 text-base text-zinc-900",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600",
    "dark:bg-zinc-900 dark:text-zinc-100",
    invalid ? "border-red-600 dark:border-red-500" : "border-zinc-300 dark:border-zinc-700",
  ].join(" ");

type FieldProps = {
  /** id of the control; help and error text get `${id}-help` / `${id}-error`. */
  id: string;
  label: string;
  help?: string;
  error?: string;
  /** Renders the control, given the attributes that tie it to its help and error text. */
  children: (a11y: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode;
};

/**
 * Label + control + help + inline error. The control is described by its help and error text
 * (aria-describedby) and marked aria-invalid while it has an error, so screen readers announce both.
 */
export function Field({ id, label, help, error, children }: FieldProps) {
  const describedBy = [help ? `${id}-help` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
        {label}
      </label>
      {children({
        id,
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        ...(error ? { "aria-invalid": true as const } : {}),
      })}
      {help && (
        <p id={`${id}-help`} className="text-sm text-zinc-600 dark:text-zinc-400">
          {help}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

type TextInputProps = {
  id: string;
  label: string;
  help?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  /** "numeric" for whole numbers, "decimal" for percentages: picks the right mobile keyboard. */
  inputMode: "numeric" | "decimal";
  suffix?: string;
};

/**
 * A text input for numbers. type="text" rather than type="number" so people can type "1,000",
 * the scroll wheel can't change values by accident, and our own validation gives the messages.
 */
export function NumberField({
  id,
  label,
  help,
  error,
  value,
  onChange,
  inputMode,
  suffix,
}: TextInputProps) {
  return (
    <Field id={id} label={label} help={help} error={error}>
      {(a11y) => (
        <div className="relative">
          <input
            {...a11y}
            type="text"
            inputMode={inputMode}
            autoComplete="off"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className={`${controlClass(Boolean(error))} ${suffix ? "pr-9" : ""}`}
          />
          {suffix && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-zinc-500"
            >
              {suffix}
            </span>
          )}
        </div>
      )}
    </Field>
  );
}
