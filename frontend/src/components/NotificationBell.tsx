'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

type Notif = {
  id: string;
  text: string;
  type: 'chat' | 'ticket' | 'kyc';
  action?: string; // URL or dashboard tab to navigate to
};

export function NotificationBell({ role }: { role: 'client' | 'support' | 'admin' }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Load dismissed IDs from sessionStorage
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('dismissed_notifs');
      if (saved) setDismissed(new Set(JSON.parse(saved)));
    } catch {}
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const poll = useCallback(async () => {
    const notifs: Notif[] = [];
    try {
      if (role === 'client') {
        const kyc = await api('/api/kyc/mine').catch(() => null);
        if (kyc?.kyc?.status === 'approved')
          notifs.push({ id: 'kyc-ok', text: 'احراز هویت شما تایید شد', type: 'kyc', action: '/' });
        if (kyc?.kyc?.status === 'rejected')
          notifs.push({ id: 'kyc-rej', text: 'احراز هویت شما رد شد — اصلاح و ارسال مجدد', type: 'kyc', action: '/kyc' });
      } else {
        // Support notifications with actions
        const [kycRes, tixRes, chatRes] = await Promise.all([
          api('/api/kyc?status=pending&limit=1').catch(() => ({ total: 0 })),
          api('/api/tickets?assigned=none&limit=1').catch(() => ({ total: 0 })),
          api('/api/chat/rooms?filter=pending').catch(() => ({ rooms: [] })),
        ]);
        if (kycRes.total > 0)
          notifs.push({
            id: 'kyc-pending',
            text: `${kycRes.total} درخواست KYC در انتظار بررسی`,
            type: 'kyc',
            action: '/dashboard?tab=kyc',
          });
        if (tixRes.total > 0)
          notifs.push({
            id: 'tix-pending',
            text: `${tixRes.total} تیکت در انتظار پذیرش`,
            type: 'ticket',
            action: '/dashboard?tab=tickets',
          });
        if (chatRes.rooms?.length > 0)
          notifs.push({
            id: 'chat-pending',
            text: `${chatRes.rooms.length} چت در انتظار پذیرش`,
            type: 'chat',
            action: '/dashboard?tab=chat',
          });
      }
    } catch {}
    setItems(notifs);
    setLoaded(true);
  }, [role]);

  useEffect(() => {
    if (!open || loaded) return;
    poll();
  }, [open, loaded, poll]);

  useEffect(() => {
    if (!loaded) return;
    const iv = setInterval(poll, 120000);
    return () => clearInterval(iv);
  }, [loaded, poll]);

  // Filter out dismissed
  const visible = items.filter((n) => !dismissed.has(n.id));

  function handleClick(notif: Notif) {
    setOpen(false);
    if (notif.action) {
      // For dashboard tabs, parse the tab param
      if (notif.action.startsWith('/dashboard?tab=')) {
        const tab = notif.action.split('tab=')[1];
        // Navigate to dashboard — the tab will be set via URL or we push and let dashboard read it
        router.push('/dashboard');
        // Use a small delay then dispatch a custom event the dashboard can listen to
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('switch-tab', { detail: tab }));
        }, 100);
      } else {
        router.push(notif.action);
      }
    }
  }

  function dismissOne(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    const next = new Set(dismissed);
    next.add(id);
    setDismissed(next);
    try { sessionStorage.setItem('dismissed_notifs', JSON.stringify([...next])); } catch {}
  }

  function clearAll() {
    const allIds = new Set(items.map((n) => n.id));
    setDismissed(allIds);
    try { sessionStorage.setItem('dismissed_notifs', JSON.stringify([...allIds])); } catch {}
  }

  const typeIcon: Record<string, string> = { chat: '💬', ticket: '🎫', kyc: '📋' };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="btn btn-ghost btn-icon" onClick={() => setOpen(!open)} aria-label="اعلان‌ها">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
        {visible.length > 0 && (
          <span className="badge" style={{ position: 'absolute', top: 2, left: 2, minWidth: 14, height: 14, fontSize: 9, padding: '0 4px' }}>
            {visible.length}
          </span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: '100%', left: 0,
          width: 340, maxHeight: 400, overflowY: 'auto',
          background: 'var(--surface)', border: '1px solid var(--line-strong)',
          borderRadius: 14, boxShadow: '0 16px 48px rgba(0,0,0,0.3)',
          zIndex: 50, padding: 8, marginTop: 8,
        }}>
          {/* Header with clear button */}
          <div className="flex items-center justify-between px-3 pt-2 pb-3">
            <span className="eyebrow">اعلان‌ها</span>
            {visible.length > 0 && (
              <button
                onClick={clearAll}
                className="text-xs text-[var(--ink-3)] hover:text-[var(--ink)] transition"
              >
                پاک کردن همه
              </button>
            )}
          </div>

          {!loaded && <p className="text-xs text-[var(--ink-3)] px-3 py-4">در حال بارگذاری…</p>}

          {loaded && visible.length === 0 && (
            <p className="text-xs text-[var(--ink-3)] px-3 py-6 text-center">اعلان جدیدی ندارید.</p>
          )}

          {visible.map((n) => (
            <div
              key={n.id}
              onClick={() => handleClick(n)}
              className="flex gap-3 items-start px-3 py-3 rounded-lg hover:bg-[var(--surface-2)] transition text-sm cursor-pointer group"
            >
              <span className="mt-0.5">{typeIcon[n.type] || '🔔'}</span>
              <div className="flex-1 min-w-0">
                <div>{n.text}</div>
                {n.action && (
                  <div className="text-xs text-[var(--accent)] mt-1 opacity-0 group-hover:opacity-100 transition">
                    مشاهده ←
                  </div>
                )}
              </div>
              {/* Dismiss single */}
              <button
                onClick={(e) => dismissOne(n.id, e)}
                className="text-[var(--ink-3)] hover:text-[var(--ink)] text-xs opacity-0 group-hover:opacity-100 transition mt-0.5"
                title="حذف"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}