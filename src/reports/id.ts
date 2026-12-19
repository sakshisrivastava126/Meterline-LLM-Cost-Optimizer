/**
 * Report ids: 12 characters from the 64-character URL-safe alphabet (A–Z, a–z, 0–9, "-", "_").
 * 12 × 6 bits = 72 random bits from the platform CSPRNG, so ids can't be guessed or enumerated.
 * 256 is a multiple of 64, so `byte % 64` picks every character with equal probability.
 */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export const REPORT_ID_LENGTH = 12;

export const REPORT_ID_PATTERN = /^[A-Za-z0-9_-]{12}$/;

export function newReportId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(REPORT_ID_LENGTH));
  let id = "";
  for (const byte of bytes) id += ALPHABET[byte % ALPHABET.length];
  return id;
}

export const isReportId = (value: string | undefined): value is string =>
  value !== undefined && REPORT_ID_PATTERN.test(value);
