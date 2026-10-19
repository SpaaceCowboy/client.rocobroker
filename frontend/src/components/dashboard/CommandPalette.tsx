'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useModalFocus } from '@/hooks/useModalFocus';
import { api } from '@/lib/api';
import type { Tab } from './types';

type ResultKind = 'client' | 'ticket' | 'post';

type Result = {
  kind: ResultKind;
  id: string;
  title: string;
  subtitle?: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (r: Result) => void;
};

const KIND_LABEL: Record<ResultKind, string> = {
  client: 'کاربر',
  ticket: 'تیکت',
  post:   'پست',
};

// Cross-panel quick-jump. Opens via Cmd/Ctrl+K. Searches clients,
// tickets, and academy posts in parallel; results are flattened
// into one keyboard-navigable list. Selecting a result hands the
// hit back to the page-level handler which switches tab + opens
// the entity.
export function CommandPalette({ open, onClose, onSelect }: Props) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocus(open, dialogRef);

  // Focus & reset whenever the palette opens.
  useEffect(() => {
    if (!open) return;
    setQ('');
    setResults([]);
    setCursor(0);
    queueMicrotask(() => inputRef.current?.focus());
  }, [open]);

  // Debounced parallel fetch. Short queries (1 char) skip the
  // network — they tend to match thousands of rows.
  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    if (term.length < 2) { setResults([]); setLoading(false); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      const [clients, tickets, posts] = await Promise.allSettled([
        api(`/api/stats/clients?search=${encodeURIComponent(term)}&limit=5`),
        api(`/api/tickets?q=${encodeURIComponent(term)}&limit=5`),
        api(`/api/posts?q=${encodeURIComponent(term)}&limit=5`),
      ]);
      const out: Result[] = [];
      if (clients.status === 'fulfilled') {
        for (const c of (clients.value.clients || []).slice(0, 5)) {
          const fullName = [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email || c.mobile || c._id;
          const sub = [c.mobile, c.email].filter(Boolean).join(' · ');
          out.push({ kind: 'client', id: c._id, title: fullName, subtitle: sub });
        }
      }
      if (tickets.status === 'fulfilled') {
        for (const t of (tickets.value.tickets || []).slice(0, 5)) {
          const who = t.client ? ([t.client.firstName, t.client.lastName].filter(Boolean).join(' ') || t.client.email || t.client.mobile) : '';
          out.push({ kind: 'ticket', id: t._id, title: t.subject || '(بدون موضوع)', subtitle: who });
        }
      }
      if (posts.status === 'fulfilled') {
        for (const p of (posts.value.posts || []).slice(0, 5)) {
          out.push({ kind: 'post', id: p._id, title: p.title, subtitle: p.slug });
        }
      }
      setResults(out);
      setCursor(0);
      setLoading(false);
    }, 180);
    return () => clearTimeout(t);
  }, [q, open]);

  const onKey = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(c + 1, Math.max(0, results.length - 1))); return; }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      const r = results[cursor];
      if (r) onSelect(r);
    }
  }, [results, cursor, onClose, onSelect]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4">
      <div
        className="absolute inset-0 bg-[var(--overlay)]"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        aria-modal="true"
        role="dialog"
        aria-label="جستجوی سریع"
        className="relative w-full max-w-xl rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl overflow-hidden"
        onKeyDown={onKey}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--line)]">
          <SearchIcon />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="جستجوی کاربر، تیکت، یا پست…"
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-[var(--ink-3)]"
          />
          <kbd className="hidden sm:inline text-[10px] text-[var(--ink-3)] border border-[var(--line)] rounded px-1.5 py-0.5">Esc</kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          {q.trim().length < 2 ? (
            <EmptyHint />
          ) : loading && results.length === 0 ? (
            <div className="px-4 py-6 text-sm text-[var(--ink-3)]">در حال جستجو…</div>
          ) : results.length === 0 ? (
            <div className="px-4 py-6 text-sm text-[var(--ink-3)]">نتیجه‌ای پیدا نشد.</div>
          ) : (
            <ul className="py-1">
              {results.map((r, i) => (
                <li key={r.kind + r.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setCursor(i)}
                    onClick={() => onSelect(r)}
                    className={
                      'w-full text-right px-4 py-2 flex items-center gap-3 transition-colors ' +
                      (i === cursor ? 'bg-[var(--surface-2)]' : 'hover:bg-[var(--surface-2)]')
                    }
                  >
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-3)] border border-[var(--line)] text-[var(--ink-2)] shrink-0">
                      {KIND_LABEL[r.kind]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm truncate">{r.title}</span>
                      {r.subtitle && (
                        <span className="block text-xs text-[var(--ink-3)] truncate" dir="ltr" style={{ textAlign: 'right' }}>
                          {r.subtitle}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--line)] text-[10px] text-[var(--ink-3)] flex items-center justify-between">
          <span>
            <Kbd>↑↓</Kbd> برای انتخاب · <Kbd>Enter</Kbd> برای باز کردن
          </span>
          <span><Kbd>۱-۹</Kbd> جابه‌جایی تب</span>
        </div>
      </div>
    </div>
  );
}

function EmptyHint() {
  return (
    <div className="px-4 py-6 text-sm text-[var(--ink-3)] space-y-2">
      <div>برای جستجو حداقل ۲ کاراکتر تایپ کنید.</div>
      <div className="text-xs">
        کاربران: نام، ایمیل، موبایل، کد ملی · تیکت‌ها: ایمیل / موبایل · پست‌ها: عنوان
      </div>
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-block border border-[var(--line)] rounded px-1.5 py-0.5 mx-0.5 text-[10px]">{children}</kbd>
  );
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--ink-3)]" aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

// Page-level helper for 1-9 tab shortcuts. Pass an ordered list of
// visible tab ids; key '1' switches to the first, '2' to the second,
// etc. Ignores presses while inside text inputs or under an open modal.
// Matches `e.code`, not `e.key`: on a Persian layout `e.key` is '۱'..'۹'.
export function useTabDigitShortcuts(tabs: Tab[], setTab: (t: Tab) => void) {
  useEffect(() => {
    function isTyping(target: EventTarget | null): boolean {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    }
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing) return;
      if (isTyping(e.target)) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (!m) return;
      const idx = Number(m[1]) - 1;
      const t = tabs[idx];
      if (!t) return;
      e.preventDefault();
      setTab(t);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tabs, setTab]);
}
