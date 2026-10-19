'use client';
import { useEffect, useRef, useState } from 'react';
import { X, ZoomIn, ZoomOut } from 'lucide-react';
import { useModalFocus } from '@/hooks/useModalFocus';

export type KycDoc = { key: string; label: string; src: string };
export type KycField = { label: string; value: string; ltr?: boolean };

// Full-size ID viewer for the KYC queue. The declared data sits beside the
// document so the reviewer compares without leaving the image.
export function KycDocViewer({
  docs,
  fields,
  startIndex,
  onClose,
}: {
  docs: KycDoc[];
  fields: KycField[];
  startIndex: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(startIndex);
  const [zoomed, setZoomed] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocus(true, dialogRef);

  const doc = docs[index];

  function go(i: number) {
    setIndex(Math.max(0, Math.min(i, docs.length - 1)));
    setZoomed(false);
  }

  // Capture phase + stopPropagation so Esc closes only the viewer, not the
  // drawer or palette underneath. RTL: the next document is to the left.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(index + 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(index - 1); }
    }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, onClose]);

  if (!doc) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--overlay)] p-3 md:p-6"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="بررسی مدارک هویتی"
        tabIndex={-1}
        className="bg-[var(--bg)] border border-[var(--line)] rounded-lg w-full max-w-6xl h-[90vh] flex flex-col md:flex-row overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-1 min-w-0 min-h-0 flex flex-col">
          <div className="flex items-center justify-between gap-2 p-3 border-b border-[var(--line)]">
            <h2 className="text-sm font-medium">{doc.label}</h2>
            <div className="flex gap-1">
              <button className="btn btn-ghost btn-sm" aria-pressed={zoomed} onClick={() => setZoomed((z) => !z)}>
                {zoomed ? <ZoomOut size={16} strokeWidth={1.8} /> : <ZoomIn size={16} strokeWidth={1.8} />}
                {zoomed ? 'اندازهٔ مناسب' : 'بزرگ‌نمایی'}
              </button>
              <button className="btn btn-ghost btn-sm" onClick={onClose}>
                <X size={16} strokeWidth={1.8} /> بستن
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-auto bg-[var(--surface-2)] flex p-3">
            {/* m-auto, not flex centering: centering clips the start edge of an overflowing image. */}
            <img
              src={doc.src}
              alt={doc.label}
              onClick={() => setZoomed((z) => !z)}
              className={`m-auto ${zoomed ? 'max-w-none cursor-zoom-out' : 'max-w-full max-h-full object-contain cursor-zoom-in'}`}
            />
          </div>
        </div>

        <aside className="md:w-72 shrink-0 max-h-[40%] md:max-h-none border-t md:border-t-0 md:border-s border-[var(--line)] p-4 overflow-auto flex flex-col gap-5">
          <div>
            <h3 className="text-sm font-medium mb-3">مشخصات اعلام‌شده</h3>
            <dl className="space-y-3 text-sm">
              {fields.map((f) => (
                <div key={f.label}>
                  <dt className="eyebrow mb-1">{f.label}</dt>
                  <dd dir={f.ltr ? 'ltr' : undefined} className={f.ltr ? 'mono text-right' : ''}>{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          {/* On phones the document switcher leads, so it isn't buried under the declared data. */}
          <div role="group" aria-label="مدارک" className="order-first md:order-none grid grid-cols-3 md:grid-cols-1 gap-2">
            {docs.map((d, i) => (
              <button
                key={d.key}
                onClick={() => go(i)}
                aria-current={i === index}
                aria-label={d.label}
                className={`rounded border p-1 text-xs text-[var(--ink-2)] ${i === index ? 'border-[var(--accent)]' : 'border-[var(--line)]'}`}
              >
                <img src={d.src} alt="" className="w-full h-16 object-cover rounded-sm" />
                <span className="block mt-1">{d.label}</span>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
