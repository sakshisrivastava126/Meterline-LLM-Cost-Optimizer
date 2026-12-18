/*
 * Development-only error descriptions for the server log. They are never put in a response: the
 * browser only ever sees `{ ok: false, reason }`.
 */

/** Longest message logged; provider errors can embed whole JSON bodies. */
const MAX_LOGGED = 600;

/** Anything shaped like a Google API key ("AIza" + 35 characters), in case one is echoed back. */
const GOOGLE_KEY_PATTERN = /AIza[0-9A-Za-z_-]{35}/g;

/** Replaces every secret value, and anything shaped like a Google API key, with "[redacted]". */
export function redact(text: string, secrets: readonly string[]): string {
  let out = text.replace(GOOGLE_KEY_PATTERN, "[redacted]");
  for (const secret of secrets) {
    if (secret.length >= 8) out = out.split(secret).join("[redacted]");
  }
  return out;
}

/**
 * "status 400: <message>" for SDK ApiErrors (they carry an HTTP `status`), "<Name>: <message>" for
 * other errors, with secrets redacted and the length capped. No stack trace.
 */
export function describeError(error: unknown, secrets: readonly string[]): string {
  let text: string;
  if (error instanceof Error) {
    const status = (error as Error & { status?: unknown }).status;
    text =
      typeof status === "number"
        ? `status ${status}: ${error.message}`
        : `${error.name}: ${error.message}`;
  } else {
    text = `non-Error thrown: ${String(error)}`;
  }
  const safe = redact(text.replace(/\s+/g, " ").trim(), secrets);
  return safe.length > MAX_LOGGED ? `${safe.slice(0, MAX_LOGGED)}…` : safe;
}
