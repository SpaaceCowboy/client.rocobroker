'use client';
import { useId } from 'react';
import { normalizeAmountInput } from '@/lib/amount';

// Numeric input for money and counts: Persian digits are converted as typed, and a
// bad value shows its error instead of being coerced to 0 on save.
export function AmountField({
  label,
  value,
  onChange,
  error,
  integer = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  integer?: boolean;
}) {
  const id = useId();
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        className={`field-input mono ${error ? 'border-[var(--danger)]' : ''}`}
        dir="ltr"
        inputMode={integer ? 'numeric' : 'decimal'}
        value={value}
        onChange={(e) => onChange(normalizeAmountInput(e.target.value, { integer }))}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && <span id={`${id}-error`} role="alert" className="block text-xs text-[var(--danger)] mt-1">{error}</span>}
    </label>
  );
}
