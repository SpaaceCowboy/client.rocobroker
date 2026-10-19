// UI4 — display-time number formatting. Use these for any number that
// the user *reads* (counters, balances, ages); keep raw ASCII for any
// number the user *types* (inputs, URLs, ids). `Intl.NumberFormat` is
// the canonical way to render Persian numerals plus locale separators.

const NUM_FA = new Intl.NumberFormat('fa-IR');

export function formatNumber(n: number | string | null | undefined): string {
  if (n === null || n === undefined || n === '') return '';
  const num = typeof n === 'string' ? Number(n) : n;
  if (!Number.isFinite(num as number)) return '';
  return NUM_FA.format(num as number);
}

// Decimal-aware formatter for things like balances and percentages. The
// `Intl.NumberFormat` instance is per-call because the options vary by
// caller; cost is negligible.
export function formatDecimal(
  n: number | string | null | undefined,
  fractionDigits = 2,
  minFractionDigits = 0,
): string {
  if (n === null || n === undefined || n === '') return '';
  const num = typeof n === 'string' ? Number(n) : n;
  if (!Number.isFinite(num as number)) return '';
  return new Intl.NumberFormat('fa-IR', {
    minimumFractionDigits: minFractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(num as number);
}

// Wallet balances — currency symbol stays in latin so it's recognisable
// (USDT/USD).
export function formatCurrency(
  n: number | string | null | undefined,
  currency = 'USDT',
  fractionDigits = 2,
): string {
  const num = formatDecimal(n, fractionDigits);
  return num ? `${num} ${currency}` : '';
}
