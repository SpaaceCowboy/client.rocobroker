'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { io } from 'socket.io-client';
import {
  Bell, MessageSquare, Ticket as TicketIcon, ClipboardList, TrendingUp,
} from 'lucide-react';
import { api, API, getToken, handleAuthInvalidate } from '@/lib/api';
import { useSocket } from '@/lib/socket-context';
import { playDing } from '@/lib/notify';

type Notif = {
  id: string;
  _id?: string;
  type: 'chat' | 'ticket' | 'kyc' | 'social_trading' | string;
  title: string;
  body?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  link?: string | null;
  readAt?: string | null;
  createdAt: string;
};

const ICON_PROPS = { size: 16, strokeWidth: 1.8 } as const;

function typeIconNode(type: string) {
  switch (type) {
    case 'chat':
    case 'guest_chat': return <MessageSquare {...ICON_PROPS} />;
    case 'ticket': return <TicketIcon {...ICON_PROPS} />;
    case 'kyc': return <ClipboardList {...ICON_PROPS} />;
    case 'social_trading': return <TrendingUp {...ICON_PROPS} />;
    default: return <Bell {...ICON_PROPS} />;
  }
}

function timeAgo(iso: string): string {
  const d = new Date(iso).getTime();
  const s = Math.floor((Date.now() - d) / 1000);
  if (s < 60) return 'همین الان';
  if (s < 3600) return Math.floor(s / 60) + ' دقیقه پیش';
  if (s < 86400) return Math.floor(s / 3600) + ' ساعت پیش';
  return Math.floor(s / 86400) + ' روز پیش';
}

export function NotificationBell({ role: _role }: { role: 'client' | 'support' | 'admin' }) {
  const router = useRouter();
  const { socket: sharedSocket } = useSocket();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [tab, setTab] = useState<'unread' | 'history'>('unread');
  const [loaded, setLoaded] = useState(false);
  // Tick every minute so timeAgo strings stay current without a full reload.
  const [, setMinuteTick] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = setInterval(() => setMinuteTick((t) => t + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await api('/api/notifications?limit=100');
      setItems(data.notifications || []);
      setLoaded(true);
    } catch {
      setLoaded(true);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Use the SocketProvider's shared socket when available (dashboard);
  // fall back to a local socket on pages that have no provider (client header).
  useEffect(() => {
    let owned = false;
    let s = sharedSocket;

    if (!s) {
      const token = getToken();
      if (!token) return;
      s = io(API, { auth: { token } });
      s.on('auth:invalidate', handleAuthInvalidate);
      owned = true;
    }

    const onNotif = (n: Notif) => {
      setItems((prev) => [n, ...prev]);
      playDing();
    };
    s.on('notification:new', onNotif);

    return () => {
      s!.off('notification:new', onNotif);
      if (owned) s!.disconnect();
    };
  }, [sharedSocket]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const unread = items.filter((n) => !n.readAt);
  const history = items.filter((n) => n.readAt);
  const visible = tab === 'unread' ? unread : history;

  async function handleClick(n: Notif) {
    setOpen(false);
    if (!n.readAt) {
      try { await api(`/api/notifications/${n.id}/read`, { method: 'POST' }); } catch {}
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
    }
    if (!n.link) return;
    if (n.link.startsWith('/dashboard?tab=')) {
      const t = n.link.split('tab=')[1];
      // Push with tab in URL so the dashboard reads it on mount (cross-page),
      // then dispatch immediately for in-page tab switches.
      router.push(`/dashboard?tab=${t}`);
      window.dispatchEvent(new CustomEvent('switch-tab', { detail: t }));
    } else {
      router.push(n.link);
    }
  }

  async function clearAll() {
    try { await api('/api/notifications/read-all', { method: 'POST' }); } catch {}
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: now })));
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="btn btn-ghost btn-icon" onClick={() => setOpen(!open)} aria-label="اعلان‌ها">
        <Bell size={16} strokeWidth={1.8} />
        {unread.length > 0 && (
          <span className="badge" style={{ position: 'absolute', top: 2, insetInlineStart: 2, minWidth: 14, height: 14, fontSize: 9, padding: '0 4px' }}>
            {unread.length}
          </span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: '100%', left: 0,
          width: 360, maxHeight: 460, overflowY: 'auto',
          background: 'var(--surface)', border: '1px solid var(--line-strong)',
          borderRadius: 14, boxShadow: '0 16px 48px rgba(0,0,0,0.3)',
          zIndex: 50, padding: 8, marginTop: 8,
        }}>
          {/* Tabs */}
          <div className="flex items-center justify-between px-2 pt-1 pb-2 gap-2">
            <div className="flex gap-1">
              <button
                onClick={() => setTab('unread')}
                className={`text-xs px-3 py-1.5 rounded-full transition ${tab === 'unread' ? 'bg-[var(--surface-2)] text-[var(--ink)]' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'}`}
              >
                جدید {unread.length > 0 && <span className="opacity-70">({unread.length})</span>}
              </button>
              <button
                onClick={() => setTab('history')}
                className={`text-xs px-3 py-1.5 rounded-full transition ${tab === 'history' ? 'bg-[var(--surface-2)] text-[var(--ink)]' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'}`}
              >
                تاریخچه
              </button>
            </div>
            {tab === 'unread' && unread.length > 0 && (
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
            <p className="text-xs text-[var(--ink-3)] px-3 py-6 text-center">
              {tab === 'unread' ? 'اعلان جدیدی ندارید.' : 'تاریخچه‌ای وجود ندارد.'}
            </p>
          )}

          {visible.map((n) => (
            <div
              key={n.id}
              onClick={() => handleClick(n)}
              className="flex gap-3 items-start px-3 py-3 rounded-lg hover:bg-[var(--surface-2)] transition text-sm cursor-pointer group"
              style={{ opacity: n.readAt ? 0.7 : 1 }}
            >
              <span className="mt-0.5 text-[var(--ink-2)]">{typeIconNode(n.type)}</span>
              <div className="flex-1 min-w-0">
                <div className="font-medium">{n.title}</div>
                {n.body && <div className="text-xs text-[var(--ink-3)] mt-0.5 truncate">{n.body}</div>}
                <div className="text-[10px] text-[var(--ink-3)] mt-1">{timeAgo(n.createdAt)}</div>
              </div>
              {!n.readAt && (
                <span style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: 'var(--accent)', marginTop: 6, flexShrink: 0,
                }} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
