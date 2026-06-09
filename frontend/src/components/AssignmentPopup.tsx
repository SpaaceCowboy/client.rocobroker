'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { io } from 'socket.io-client';
import { ClipboardList, CheckCircle2, Ticket, MessageSquare, Bell, X } from 'lucide-react';
import { api, API, getToken, handleAuthInvalidate } from '@/lib/api';
import { useSocket } from '@/lib/socket-context';
import { playDing } from '@/lib/notify';

type AssignmentNotif = {
  id: string;
  _id?: string;
  type: string;
  title: string;
  body?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  link?: string | null;
  readAt?: string | null;
  createdAt: string;
};

const ICON_PROPS = { size: 18, strokeWidth: 1.8 } as const;

function kindIconNode(type: string) {
  switch (type) {
    case 'assignment_task':      return <ClipboardList {...ICON_PROPS} />;
    case 'assignment_task_done': return <CheckCircle2 {...ICON_PROPS} className="text-[var(--success)]" />;
    case 'assignment_ticket':    return <Ticket {...ICON_PROPS} />;
    case 'assignment_chat':      return <MessageSquare {...ICON_PROPS} />;
    default:                     return <Bell {...ICON_PROPS} />;
  }
}

// Replay window for popups shown on mount/login. Older unread
// assignment notifications stay in the bell but don't pop again,
// so the user isn't blasted with stale toasts after a long absence.
const REPLAY_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24h

function isAssignment(n: { type?: string }): boolean {
  return !!n.type && n.type.startsWith('assignment_');
}

export function AssignmentPopup() {
  const router = useRouter();
  const { socket: sharedSocket } = useSocket();
  const [items, setItems] = useState<AssignmentNotif[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());

  function enqueue(n: AssignmentNotif) {
    const id = n.id || n._id;
    if (!id) return;
    if (seenIdsRef.current.has(id)) return;
    seenIdsRef.current.add(id);
    setItems((prev) => [...prev, { ...n, id }]);
    playDing();
  }

  // Replay-on-mount: pull recent unread assignment notifications so users
  // who log in AFTER being assigned still get a popup.
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    // SEC12 — server-side type filter; backend now matches LIKE 'assignment_%'.
    api('/api/notifications?unread=1&limit=20&typePrefix=assignment_').then((r) => {
      const now = Date.now();
      (r.notifications || []).forEach((n: AssignmentNotif) => {
        if (!isAssignment(n)) return; // defensive: server already filtered
        if (n.readAt) return;
        const age = now - new Date(n.createdAt).getTime();
        if (age > REPLAY_MAX_AGE_MS) return;
        enqueue(n);
      });
    }).catch(() => {});
  }, []);

  // Use the SocketProvider's shared socket when available (dashboard);
  // fall back to a local socket when used without a provider.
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

    const onNotif = (n: AssignmentNotif) => {
      if (!isAssignment(n)) return;
      enqueue(n);
    };
    s.on('notification:new', onNotif);

    return () => {
      s!.off('notification:new', onNotif);
      if (owned) s!.disconnect();
    };
  }, [sharedSocket]);

  async function dismiss(n: AssignmentNotif) {
    setItems((prev) => prev.filter((x) => x.id !== n.id));
    try { await api(`/api/notifications/${n.id}/read`, { method: 'POST' }); } catch {}
  }

  async function open(n: AssignmentNotif) {
    await dismiss(n);
    if (!n.link) return;
    if (n.link.startsWith('/dashboard?tab=')) {
      const t = n.link.split('tab=')[1];
      // Push with tab in URL for cross-page navigation; dispatch immediately
      // for in-page tab switches.
      router.push(`/dashboard?tab=${t}`);
      window.dispatchEvent(new CustomEvent('switch-tab', { detail: t }));
    } else {
      router.push(n.link);
    }
  }

  if (items.length === 0) return null;

  return (
    <div
      style={{
        position: 'fixed',
        insetInlineEnd: 16,
        bottom: 16,
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        maxWidth: 'min(92vw, 380px)',
      }}
    >
      {items.map((n) => (
        <div
          key={n.id}
          role="alertdialog"
          style={{
            background: 'var(--surface)',
            color: 'var(--ink)',
            border: '1px solid var(--line-strong)',
            borderRadius: 14,
            boxShadow: '0 20px 60px rgba(0,0,0,0.35)',
            padding: 14,
            animation: 'assignment-pop-in 280ms cubic-bezier(0.2, 0.9, 0.3, 1.2)',
          }}
        >
          <div className="flex items-start gap-3">
            <div
              className="text-[var(--ink-2)]"
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: 'var(--surface-2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {kindIconNode(n.type)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold">{n.title}</div>
              {n.body && (
                <div className="text-xs text-[var(--ink-2)] mt-1" style={{ wordBreak: 'break-word' }}>
                  {n.body}
                </div>
              )}
            </div>
            <button
              className="btn btn-ghost btn-sm btn-icon"
              onClick={() => dismiss(n)}
              aria-label="بستن"
              style={{ flexShrink: 0 }}
            >
              <X size={16} strokeWidth={1.8} />
            </button>
          </div>
          <div className="flex gap-2 justify-end mt-3">
            <button className="btn btn-ghost btn-sm" onClick={() => dismiss(n)}>بعداً</button>
            <button className="btn btn-primary btn-sm" onClick={() => open(n)}>مشاهده</button>
          </div>
        </div>
      ))}
      <style jsx global>{`
        @keyframes assignment-pop-in {
          0%   { transform: translateY(20px) scale(0.92); opacity: 0; }
          60%  { transform: translateY(-4px) scale(1.02); opacity: 1; }
          100% { transform: translateY(0)   scale(1);     opacity: 1; }
        }
      `}</style>
    </div>
  );
}
