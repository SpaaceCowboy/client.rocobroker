'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useModalFocus } from '@/hooks/useModalFocus';

export type ChangeRow = { label: string; before: string; after: string; ltr?: boolean };

// Shared confirmation for sensitive edits and destructive actions. Money edits
// require an audit reason by default; client-visible reasons have an explicit hint.
export function ConfirmChangeModal({
  title,
  description,
  changes,
  busy,
  error,
  onConfirm,
  onCancel,
  requireReason = true,
  destructive = false,
  confirmLabel = 'تایید و ذخیره',
  reasonLabel = 'دلیل تغییر (الزامی)',
  reasonHint = 'در لاگ عملیات ثبت می‌شود و برای کاربر نمایش داده نمی‌شود.',
}: {
  title: string;
  description: string;
  changes: ChangeRow[];
  busy: boolean;
  error?: string;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
  requireReason?: boolean;
  destructive?: boolean;
  confirmLabel?: string;
  reasonLabel?: string;
  reasonHint?: string;
}) {
  const [reason, setReason] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocus(true, dialogRef);
  const ready = !requireReason || reason.trim().length >= 3;

  // Capture phase so Esc closes only this dialog, never a panel behind it.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!busy) onCancel(); }
    }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [busy, onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4" onClick={() => !busy && onCancel()}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-change-title"
        tabIndex={-1}
        className="bg-[var(--bg)] border border-[var(--line)] rounded-lg p-5 w-full max-w-md max-h-[90vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-change-title" className="text-lg font-semibold mb-2">{title}</h2>
        <p className="text-sm text-[var(--ink-2)] mb-4">{description}</p>
        <div className="space-y-2 border-t border-[var(--line)] pt-3 mb-4 text-sm">
          {changes.map((c) => (
            <div key={c.label} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="eyebrow min-w-[8rem]">{c.label}</span>
              <span className="sr-only">قبل:</span>
              <bdi dir={c.ltr ? 'ltr' : undefined} className={`text-[var(--ink-3)] ${c.ltr ? 'mono' : ''}`}>{c.before}</bdi>
              <ArrowLeft size={14} strokeWidth={1.8} aria-hidden className="text-[var(--ink-3)] self-center" />
              <span className="sr-only">بعد:</span>
              <bdi dir={c.ltr ? 'ltr' : undefined} className={`font-medium ${c.ltr ? 'mono' : ''}`}>{c.after}</bdi>
            </div>
          ))}
        </div>
        {requireReason && <label className="field">
          <span className="field-label">{reasonLabel}</span>
          <textarea className="field-input" rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          <span className="block text-xs text-[var(--ink-3)] mt-1">{reasonHint}</span>
        </label>}
        {error && <div className="alert mt-3" role="alert">{error}</div>}
        <div className="flex gap-2 justify-end mt-4">
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={onCancel}>انصراف</button>
          <button className={`btn btn-sm ${destructive ? 'bg-[var(--danger)] text-[var(--bg)]' : 'btn-primary'}`} disabled={busy || !ready} onClick={() => onConfirm(reason.trim())}>
            {busy ? 'در حال اعمال…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
