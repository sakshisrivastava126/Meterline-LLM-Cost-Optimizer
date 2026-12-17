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
