import { toAscii } from '@/lib/validate';

// Typed money amounts. Persian/Arabic digits and separators are converted as the
// user types, so «۱۲۵۰٫۵» becomes 1250.5 instead of being silently deleted.
export function normalizeAmountInput(v: string, { integer = false }: { integer?: boolean } = {}): string {
  const s = toAscii(v).replace(/٫/g, '.').replace(/[٬,\s]/g, '').replace(/[−–‐]/g, '-');
  return integer ? s.replace(/[^0-9]/g, '') : s.replace(/[^0-9.\-]/g, '');
}

// Strict, mirrors the backend's parseDecimal: null for '', '-', '1.2.3', more than
// 12 integer digits or 8 decimals. Kept as text so no float round-trip touches money.
export function parseAmount(v: string): string | null {
  const s = normalizeAmountInput(v);
  return /^-?\d{1,12}(\.\d{1,8})?$/.test(s) ? s.replace(/^-0(\.0+)?$/, '0') : null;
}

export function parseCount(v: string): number | null {
  const s = normalizeAmountInput(v, { integer: true });
  return /^\d{1,9}$/.test(s) ? Number(s) : null;
}

// '1250.00000000' → '1250'; used for initial input values and exact comparison.
export function canonAmount(v: unknown): string {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(v ?? '0'));
  if (!m) return '0';
  const int = m[2].replace(/^0+(?=\d)/, '');
  const frac = (m[3] || '').replace(/0+$/, '');
  const out = int + (frac ? `.${frac}` : '');
  return out === '0' ? '0' : m[1] + out;
}

export const sameAmount = (a: unknown, b: unknown) => canonAmount(a) === canonAmount(b);

export function amountError(v: string): string | undefined {
  if (v.trim() === '') return 'مقدار را وارد کنید.';
  return parseAmount(v) === null ? 'عدد معتبر وارد کنید (حداکثر ۸ رقم اعشار).' : undefined;
}

export function countError(v: string): string | undefined {
  if (v.trim() === '') return 'مقدار را وارد کنید.';
  return parseCount(v) === null ? 'یک عدد صحیح و نامنفی وارد کنید.' : undefined;
}
