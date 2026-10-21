'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, getToken } from '@/lib/api';
import { SocketProvider, useSocket } from '@/lib/socket-context';
import { Brand } from '@/components/Header';
import { ThemeToggle } from '@/components/ThemeToggle';
import { NotificationBell } from '@/components/NotificationBell';
import { AssignmentPopup } from '@/components/AssignmentPopup';
import { CustomerDrawer } from '@/components/CustomerDrawer';
import { playDing } from '@/lib/notify';
import { reportError } from '@/lib/toast';
import { KycPanel } from '@/components/dashboard/KycPanel';
import { TicketsPanel } from '@/components/dashboard/TicketsPanel';
import { ChatPanel } from '@/components/dashboard/ChatPanel';
import { ClientsPanel } from '@/components/dashboard/ClientsPanel';
import { ProvidersPanel } from '@/components/dashboard/ProvidersPanel';
import { SocialTradingPanel } from '@/components/dashboard/SocialTradingPanel';
import { TasksPanel } from '@/components/dashboard/TasksPanel';
import { ChangelogPanel } from '@/components/dashboard/ChangelogPanel';
import { AcademyPanel } from '@/components/dashboard/AcademyPanel';
import { AuditPanel } from '@/components/dashboard/AuditPanel';
import { StaffMenu } from '@/components/dashboard/StaffMenu';
import { Sidebar, sidebarTabOrder } from '@/components/dashboard/Sidebar';
import { OverviewPanel } from '@/components/dashboard/OverviewPanel';
import { StaffChatPanel } from '@/components/dashboard/StaffChatPanel';
import { CommandPalette, useTabDigitShortcuts } from '@/components/dashboard/CommandPalette';
import type { Tab } from '@/components/dashboard/types';
import { STAFF_CHAT_AVAILABLE, type StaffChatShare } from '@/lib/staffChatShare';

export default function Dashboard() {
  return (
    <SocketProvider>
      <DashboardContent />
    </SocketProvider>
  );
}

function DashboardContent() {
  const router = useRouter();
  const { socket, offline } = useSocket();
  const [tab, setTab] = useState<Tab>('overview');
  const [me, setMe] = useState<any>(null);
  const [drawerCustomerId, setDrawerCustomerId] = useState<string | null>(null);
  const [pendingTicketId, setPendingTicketId] = useState<string | null>(null);
  const [jumpTo, setJumpTo] = useState<{ tab: Tab; entityId: string } | null>(null);
  const [stats, setStats] = useState<any>(null);
  // null = not loaded yet (or failed): never rendered as zero, so a failed fetch can't read as an empty queue.
  const [tasksUnread, setTasksUnread] = useState<number | null>(null);
  const [statsFailed, setStatsFailed] = useState(false);
  const [tasksFailed, setTasksFailed] = useState(false);
  const [staffChatUnread, setStaffChatUnread] = useState(0);
  const [staffChatShare, setStaffChatShare] = useState<StaffChatShare | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [tasksInitialCustomerId, setTasksInitialCustomerId] = useState<string | null>(null);
  // OS-aware shortcut label. `null` during SSR so the kbd doesn't render
  // until we know the platform — avoids hydration mismatch and the brief
  // ⌘ → Ctrl flash on Windows/Linux.
  const [shortcutLabel, setShortcutLabel] = useState<string | null>(null);
  useEffect(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    setShortcutLabel(/Mac|iPhone|iPad|iPod/.test(ua) ? '⌘K' : 'Ctrl+K');
  }, []);
  const loadStats = useCallback(() => {
    api('/api/stats/dashboard')
      .then((r) => { setStats(r); setStatsFailed(false); })
      .catch((e) => { setStatsFailed(true); reportError('بارگذاری آمار صف‌ها ناموفق بود', e); });
  }, []);
  const loadTasksUnread = useCallback(() => {
    api('/api/tasks/unread-count')
      .then((r) => { setTasksUnread(r.count || 0); setTasksFailed(false); })
      .catch((e) => { setTasksFailed(true); reportError('بارگذاری شمار یادداشت‌ها ناموفق بود', e); });
  }, []);
  const loadStaffChatUnread = useCallback(() => {
    api('/api/staff-chat/unread-count').then((response) => setStaffChatUnread(response.count || 0)).catch((e) => reportError('بارگذاری شمار گفتگوی کارکنان ناموفق بود', e));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const p = new URLSearchParams(window.location.search);
    const t = p.get('tab');
    const ticketId = p.get('ticketId');
    const shareType = p.get('shareType');
    const shareId = p.get('shareId');
    const shareLabel = p.get('shareLabel');
    if (t && ['overview', 'kyc', 'tickets', 'chat', 'clients', 'providers', 'social_trading', 'internal_notes', 'academy', 'changelog', 'audit'].includes(t)) {
      setTab(t as Tab);
    }
    if (ticketId) setPendingTicketId(ticketId);
    if (shareId && shareType && ['customer', 'ticket', 'task', 'account_request'].includes(shareType)) {
      setStaffChatShare({
        type: shareType as StaffChatShare['type'],
        id: shareId,
        label: shareLabel || 'مورد اشتراکی',
      });
    }
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (tab === 'overview') url.searchParams.delete('tab');
    else url.searchParams.set('tab', tab);
    if (pendingTicketId) url.searchParams.set('ticketId', pendingTicketId);
    else url.searchParams.delete('ticketId');
    window.history.replaceState({}, '', url);
  }, [tab, pendingTicketId]);

  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    api('/api/auth/me').then((r) => {
      if (!['support', 'admin'].includes(r.user.role)) { router.push('/'); return; }
      setMe(r.user);
    }).catch(() => router.push('/login'));
  }, [router]);

  useEffect(() => {
    const handler = (e: Event) => {
      const t = (e as CustomEvent).detail;
      if (['overview', 'kyc', 'tickets', 'chat', 'clients', 'providers', 'social_trading', 'internal_notes', 'academy', 'changelog', 'audit'].includes(t)) setTab(t);
    };
    window.addEventListener('switch-tab', handler);
    return () => window.removeEventListener('switch-tab', handler);
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      if (!STAFF_CHAT_AVAILABLE) return;
      setStaffChatShare((event as CustomEvent<StaffChatShare>).detail);
      setTab('staff_chat');
    };
    window.addEventListener('staff-chat:share', handler);
    return () => window.removeEventListener('staff-chat:share', handler);
  }, []);

  useEffect(() => { if (me) { loadStats(); loadTasksUnread(); if (STAFF_CHAT_AVAILABLE) loadStaffChatUnread(); } }, [me, loadStats, loadTasksUnread, loadStaffChatUnread]);

  useEffect(() => {
    if (!socket || !me || !STAFF_CHAT_AVAILABLE) return;
    const refresh = () => loadStaffChatUnread();
    socket.on('staff-chat:unread', refresh);
    return () => { socket.off('staff-chat:unread', refresh); };
  }, [socket, me, loadStaffChatUnread]);

  useEffect(() => {
    const h = () => loadTasksUnread();
    window.addEventListener('tasks:badge-refresh', h);
    return () => window.removeEventListener('tasks:badge-refresh', h);
  }, [loadTasksUnread]);

  // Single socket subscription for dashboard-level events.
  useEffect(() => {
    if (!socket || !me) return;
    const onTasksUpdate = () => loadTasksUnread();
    const onDashUpdate = (data: { type?: string; guest?: boolean; guestName?: string; roomId?: string }) => {
      loadStats();
      playDing();
      if (data?.guest && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        const notification = new Notification('چت مهمان جدید', {
          body: data.guestName ? `${data.guestName} منتظر پاسخ است.` : 'یک مهمان وب‌سایت منتظر پاسخ است.',
          tag: data.roomId ? `guest-chat-${data.roomId}` : 'guest-chat',
        });
        notification.onclick = () => {
          window.focus();
          setTab('chat');
          notification.close();
        };
      }
      window.dispatchEvent(new CustomEvent('panel:refresh', { detail: data?.type || 'all' }));
    };
    socket.on('tasks:update', onTasksUpdate);
    socket.on('dashboard:update', onDashUpdate);
    return () => {
      socket.off('tasks:update', onTasksUpdate);
      socket.off('dashboard:update', onDashUpdate);
    };
  }, [socket, me, loadStats, loadTasksUnread]);

  useEffect(() => {
    const h = (e: Event) => {
      const id = (e as CustomEvent).detail as string;
      setTasksInitialCustomerId(id);
      setTab('internal_notes');
    };
    window.addEventListener('tasks:open-create', h);
    return () => window.removeEventListener('tasks:open-create', h);
  }, []);

  // Cmd/Ctrl+K opens the palette. `e.code` covers non-Latin layouts (Persian
  // reports `e.key` as 'ن'); `e.key` still matches layouts that remap letters.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && (e.code === 'KeyK' || e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Same order the sidebar renders (and prints digits for).
  const visibleTabs = useMemo<Tab[]>(() => sidebarTabOrder(me?.role), [me?.role]);
  useTabDigitShortcuts(visibleTabs, setTab);

  if (!me) return <div className="min-h-screen flex items-center justify-center text-sm text-[var(--ink-3)]" role="status">در حال بارگذاری داشبورد…</div>;

  return (
    <div className="staff-dashboard">
      {offline && (
        <div role="status" className="text-center text-sm py-2 px-4" style={{ background: 'var(--surface-2)', color: 'var(--status-elevated)' }}>
          اتصال زنده قطع شده — تلاش برای اتصال مجدد…
        </div>
      )}
      <header className="portal-staff-header">
        <div className="portal-staff-header-frame flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-4"><Brand /><span className="eyebrow hidden md:inline">داشبورد</span></div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="portal-search-trigger inline-flex items-center gap-2 rounded-lg border border-[var(--line)] hover:border-[var(--line-bright)] text-[var(--ink-3)] text-xs px-2 sm:px-3 py-1.5 transition-colors"
              title={shortcutLabel ? `جستجوی سریع (${shortcutLabel})` : 'جستجوی سریع'}
              aria-label="جستجوی سریع"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span className="hidden sm:inline">جستجو</span>
              {shortcutLabel && (
                <kbd className="hidden md:inline border border-[var(--line)] rounded px-1 py-0.5 text-[10px] leading-none">{shortcutLabel}</kbd>
              )}
            </button>
            <ThemeToggle />
            <NotificationBell role={me.role} />
            <StaffMenu me={me} onMeChange={setMe} />
          </div>
        </div>
      </header>
      <div className="portal-staff-workspace py-6 md:py-8 flex flex-col md:flex-row gap-6 md:gap-8 items-stretch md:items-start">
        <Sidebar
          tab={tab}
          setTab={setTab}
          role={me.role}
          badges={{
            kyc:            stats?.pendingKyc || 0,
            tickets:        stats?.openTickets || 0,
            chat:           stats?.pendingChats || 0,
            staff_chat:     staffChatUnread,
            internal_notes: tasksUnread || 0,
          }}
        />
        <main id="portal-content" tabIndex={-1} className="flex-1 min-w-0">
          {tab === 'overview' && <OverviewPanel me={me} stats={stats} tasksUnread={tasksUnread} failed={statsFailed || tasksFailed} onRetry={() => { loadStats(); loadTasksUnread(); }} setTab={setTab} />}
          {tab === 'kyc' && <KycPanel openDrawer={setDrawerCustomerId} jumpToId={jumpTo?.tab === 'kyc' ? jumpTo.entityId : null} clearJump={() => setJumpTo(null)} />}
          {tab === 'tickets' && <TicketsPanel me={me} openDrawer={setDrawerCustomerId} pendingTicketId={pendingTicketId || (jumpTo?.tab === 'tickets' ? jumpTo.entityId : null)} clearPending={() => { setPendingTicketId(null); setJumpTo(null); }} />}
          {tab === 'chat' && <ChatPanel me={me} openDrawer={setDrawerCustomerId} jumpToId={jumpTo?.tab === 'chat' ? jumpTo.entityId : null} clearJump={() => setJumpTo(null)} />}
          {STAFF_CHAT_AVAILABLE && tab === 'staff_chat' && (
            <StaffChatPanel
              me={me}
              onUnreadChange={loadStaffChatUnread}
              sharedContext={staffChatShare}
              clearSharedContext={() => {
                setStaffChatShare(null);
                const url = new URL(window.location.href);
                url.searchParams.delete('shareType');
                url.searchParams.delete('shareId');
                url.searchParams.delete('shareLabel');
                window.history.replaceState({}, '', url);
              }}
            />
          )}
          {tab === 'clients' && <ClientsPanel openDrawer={setDrawerCustomerId} />}
          {tab === 'providers' && <ProvidersPanel />}
          {tab === 'social_trading' && <SocialTradingPanel openDrawer={setDrawerCustomerId} />}
          {tab === 'internal_notes' && <TasksPanel me={me} openDrawer={setDrawerCustomerId} initialCustomerId={tasksInitialCustomerId} clearInitialCustomer={() => setTasksInitialCustomerId(null)} />}
          {tab === 'academy' && <AcademyPanel />}
          {tab === 'changelog' && <ChangelogPanel />}
          {tab === 'audit' && me.role === 'admin' && <AuditPanel onJump={(target: { tab: Tab; entityId: string }) => { setJumpTo(target); setTab(target.tab); }} />}
        </main>
      </div>
      <CustomerDrawer customerId={drawerCustomerId} onClose={() => setDrawerCustomerId(null)}
        onJumpToTicket={(id) => { setPendingTicketId(id); setTab('tickets'); setDrawerCustomerId(null); }} />
      <AssignmentPopup />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelect={(r) => {
          setPaletteOpen(false);
          if (r.kind === 'client') { setTab('clients'); setDrawerCustomerId(r.id); }
          else if (r.kind === 'ticket') { setPendingTicketId(r.id); setTab('tickets'); }
          else if (r.kind === 'post') { setTab('academy'); }
        }}
      />
    </div>
  );
}
