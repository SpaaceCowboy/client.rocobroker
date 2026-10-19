'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { SiteHeader } from './Header';

export function FormSection({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-3 mb-8 pb-3 border-b border-[var(--line)]">
        <span className="section-num">{n}</span>
        <span className="text-[var(--ink-3)]">/</span>
        <h3 className="text-base font-semibold">{title}</h3>
      </div>
      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-6">{children}</div>
    </div>
  );
}

export function Field({ label, required, children, full }: { label: string; required?: boolean; children: React.ReactNode; full?: boolean }) {
  return (
    <label className={`field ${full ? 'sm:col-span-2' : ''}`}>
      <span className="field-label">{required && <span className="req">*</span>}{label}</span>
      {children}
    </label>
  );
}

export function FileField({
  label, file, onChange, onClear, full,
}: {
  label: string;
  file?: File;
  onChange: (e: any) => void;
  onClear?: () => void;
  full?: boolean;
}) {
  // CC4 — thumbnail preview for image uploads. `createObjectURL` is a
  // blob URL we must revoke on unmount or when the file changes to avoid
  // leaks. The preview only appears for images (image/* accept anyway).
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className={`file-field-wrap ${full ? 'sm:col-span-2' : ''}`}>
      <label className="file-field">
        {preview ? (
          <img
            src={preview}
            alt=""
            className="shrink-0 w-12 h-12 rounded object-cover border border-[var(--line)]"
            aria-hidden
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="field-label" style={{ marginBottom: 4 }}>{label}</div>
          <div className="file-name truncate">{file ? file.name : 'فایلی انتخاب نشده'}</div>
          {!file && <div className="text-[10px] text-[var(--ink-3)] mt-1">حداکثر ۱۰ مگابایت</div>}
        </div>
        <div className="file-cta">{file ? 'تغییر' : 'انتخاب فایل ↑'}</div>
        <input type="file" accept="image/*" onChange={onChange} />
      </label>
      {file && onClear && (
        <button
          type="button"
          onClick={onClear}
          className="btn btn-ghost btn-sm text-[var(--ink-3)] hover:text-[var(--danger)] mt-1 px-2"
          aria-label="حذف فایل انتخاب‌شده"
        >حذف</button>
      )}
    </div>
  );
}


export function DoneScreen() {
  return (
    <>
      <SiteHeader />
      <main id="portal-content" tabIndex={-1} className="max-w-2xl mx-auto px-6 py-24 text-center fade-up">
        <div className="eyebrow mb-6">درخواست ثبت شد</div>
        <h1 className="display text-6xl md:text-7xl mb-8 leading-none">
          <span className="display-i">موفق</span>.
        </h1>
        <p className="text-[15px] text-[var(--ink-2)] leading-8 max-w-md mx-auto mb-10">
          درخواست شما ثبت شد و توسط تیم پشتیبانی بررسی خواهد شد. نتیجه از طریق تماس یا تیکت اعلام می‌شود.
        </p>
        <Link href="/" className="btn btn-outline">بازگشت به صفحه اصلی</Link>
      </main>
    </>
  );
}
