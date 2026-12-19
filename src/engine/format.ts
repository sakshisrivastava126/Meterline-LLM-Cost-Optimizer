const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats a USD amount for display, e.g. 1234.5 → "$1,234.50". The engine keeps full precision;
 * rounding happens only here. -0 (from tiny float differences) is shown as "$0.00".
 */
export function formatUsd(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return usd.format(rounded === 0 ? 0 : rounded);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * "2026-12-16" (or a timestamp starting with that UTC date) → "16 Dec 2026", without the
 * browser's locale, so server and browser render the same text.
 */
export function formatIsoDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return y && m && d && m <= 12 ? `${d} ${MONTHS[m - 1]} ${y}` : iso;
}
