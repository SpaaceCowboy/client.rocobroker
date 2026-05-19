// UI2 — toast region. Top-end (= top-left under RTL), stack of up to 3,
// auto-dismiss per toast `durationMs`. Replaces inline `<div class="alert">`
// chrome over time — no forced migration.
'use client';
import { useEffect, useState } from 'react';
import { subscribe, type Toast } from '@/lib/toast';

const MAX_STACK = 3;

const STYLES: Record<Toast['kind'], { border: string; icon: string; iconColor: string }> = {
  success: { border: 'var(--status-done)',    icon: '✓', iconColor: 'var(--status-done)' },
  error:   { border: 'var(--danger)',         icon: '!', iconColor: 'var(--danger)' },
  info:    { border: 'var(--status-active)',  icon: 'i', iconColor: 'var(--status-active)' },
};

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);

  useEffect(() => {
    return subscribe((t) => {
      setItems((prev) => [...prev.slice(-(MAX_STACK - 1)), t]);
      setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== t.id));
      }, t.durationMs);
    });
  }, []);

  function dismiss(id: number) {
    setItems((prev) => prev.filter((x) => x.id !== id));
  }

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      style={{
        position: 'fixed',
        top: 16,
        // RTL = top-end = top-left
        left: 16,
        zIndex: 200,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        pointerEvents: 'none',
      }}
    >
      {items.map((t) => {
        const s = STYLES[t.kind];
        return (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className="toast-item"
            style={{
              pointerEvents: 'auto',
              minWidth: 240,
              maxWidth: 360,
              background: 'var(--surface)',
              border: `1px solid var(--line)`,
              borderInlineStart: `3px solid ${s.border}`,
              borderRadius: 10,
              padding: '10px 12px',
              boxShadow: '0 10px 30px -10px rgba(0,0,0,0.4)',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: 13,
              color: 'var(--ink)',
            }}
          >
            <span
              aria-hidden
              style={{
                flexShrink: 0,
                width: 20, height: 20, borderRadius: '50%',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                background: 'var(--surface-2)',
                color: s.iconColor,
                fontWeight: 700,
                fontSize: 12,
                lineHeight: 1,
              }}
            >{s.icon}</span>
            <span style={{ flex: 1, lineHeight: 1.55 }}>{t.message}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="بستن"
              style={{
                flexShrink: 0,
                background: 'transparent',
                border: 0,
                color: 'var(--ink-3)',
                cursor: 'pointer',
                fontSize: 14,
                padding: '0 4px',
              }}
            >×</button>
          </div>
        );
      })}
      <style jsx>{`
        .toast-item {
          animation: toast-in 220ms cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes toast-in {
          from { opacity: 0; transform: translateY(-6px); }
          to   { opacity: 1; transform: none; }
        }
      `}</style>
    </div>
  );
}
