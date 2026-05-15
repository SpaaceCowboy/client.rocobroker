'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { io } from 'socket.io-client';
import { api, API, getToken, handleAuthInvalidate } from '@/lib/api';
import { Brand } from '@/components/Header';
import { ThemeToggle } from '@/components/ThemeToggle';
import { MuteToggle } from '@/components/MuteToggle';
import { NotificationBell } from '@/components/NotificationBell';
import { AssignmentPopup } from '@/components/AssignmentPopup';
import { CustomerDrawer } from '@/components/CustomerDrawer';
import { playDing } from '@/lib/notify';
import { StatCard } from '@/components/dashboard/StatCard';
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
import type { Tab } from '@/components/dashboard/types';

export default function Dashboard() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('kyc');
  const [me, setMe] = useState<any>(null);
  const [drawerCustomerId, setDrawerCustomerId] = useState<string | null>(null);
  const [pendingTicketId, setPendingTicketId] = useState<string | null>(null);
  const [jumpTo, setJumpTo] = useState<{ tab: Tab; entityId: string } | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [tasksUnread, setTasksUnread] = useState(0);
  const [tasksInitialCustomerId, setTasksInitialCustomerId] = useState<string | null>(null);
  const loadStats = useCallback(() => { api('/api/stats/dashboard').then(setStats).catch(() => {}); }, []);
  const loadTasksUnread = useCallback(() => {
    api('/api/tasks/unread-count').then((r) => setTasksUnread(r.count || 0)).catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const p = new URLSearchParams(window.location.search);
    const t = p.get('tab');
    if (t && ['kyc', 'tickets', 'chat', 'clients', 'providers', 'social_trading', 'internal_notes', 'academy', 'changelog', 'audit'].includes(t)) {
      setTab(t as Tab);
    }
  }, []);

  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    api('/api/auth/me').then((r) => {
      if (!['support', 'admin'].includes(r.user.role)) { router.push('/'); return; }
      setMe(r.user);
    }).catch(() => router.push('/login'));
  }, [router]);
//ss
  useEffect(() => {
    const handler = (e: Event) => {
      const t = (e as CustomEvent).detail;
      if (['kyc', 'tickets', 'chat', 'clients', 'providers', 'social_trading', 'internal_notes', 'academy', 'changelog', 'audit'].includes(t)) setTab(t);
    };
    window.addEventListener('switch-tab', handler);
    return () => window.removeEventListener('switch-tab', handler);
  }, []);

  useEffect(() => { if (me) { loadStats(); loadTasksUnread(); } }, [me, loadStats, loadTasksUnread]);

  useEffect(() => {
    const h = () => loadTasksUnread();
    window.addEventListener('tasks:badge-refresh', h);
    return () => window.removeEventListener('tasks:badge-refresh', h);
  }, [loadTasksUnread]);

  useEffect(() => {
    const token = getToken();
    if (!token || !me) return;
    const s = io(API, { auth: { token } });
    s.on('tasks:update', () => loadTasksUnread());
    return () => { s.disconnect(); };
  }, [me, loadTasksUnread]);

  useEffect(() => {
    const h = (e: Event) => {
      const id = (e as CustomEvent).detail as string;
      setTasksInitialCustomerId(id);
      setTab('internal_notes');
    };
    window.addEventListener('tasks:open-create', h);
    return () => window.removeEventListener('tasks:open-create', h);
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token || !me) return;
    const s = io(API, { auth: { token } });
    s.on('auth:invalidate', handleAuthInvalidate);
    s.on('dashboard:update', () => {
      loadStats();
      playDing();
      window.dispatchEvent(new CustomEvent('panel:refresh', { detail: 'all' }));
    });
    return () => { s.disconnect(); };
  }, [me, loadStats]);

  if (!me) return null;

  return (
    <>
      <header className="border-b border-[var(--line)]">
        <div className="max-w-6xl mx-auto px-6 md:px-10 pt-5 flex items-center justify-between">
          <div className="flex items-baseline gap-4"><Brand /><span className="eyebrow hidden md:inline">داشبورد</span></div>
          <div className="flex items-center gap-2">
            <NotificationBell role={me.role} />
            <MuteToggle /><ThemeToggle />
            <StaffMenu me={me} onMeChange={setMe} />
          </div>
        </div>
        {stats && (
          <div className="max-w-6xl mx-auto px-6 md:px-10 py-4 grid grid-cols-2 sm:grid-cols-5 gap-3">
            <StatCard label="KYC در انتظار" value={stats.pendingKyc} color="var(--status-pending)" onClick={() => setTab('kyc')} />
            <StatCard label="تیکت باز" value={stats.openTickets} color="var(--status-active)" onClick={() => setTab('tickets')} />
            <StatCard label="چت در انتظار" value={stats.pendingChats} color="var(--status-elevated)" onClick={() => setTab('chat')} />
            <StatCard label="کاربران امروز" value={stats.totalClientsToday} color="var(--accent)" />
            <StatCard label="کل کاربران" value={stats.totalClients} color="var(--ink-3)" />
          </div>
        )}
        <nav className="max-w-6xl mx-auto px-6 md:px-10 flex gap-6">
          {([['kyc', 'KYC'], ['tickets', 'تیکت‌ها'], ['chat', 'چت‌ها'], ['clients', 'کاربران'], ['providers', 'ارائه‌دهندگان'], ['social_trading', 'سوشال تریدینگ'], ['internal_notes', 'یادداشت‌های داخلی'], ['academy', 'آکادمی'], ['changelog', 'تغییرات اخیر'],
            ...(me.role === 'admin' ? [['audit', 'لاگ عملیات']] : []),
          ] as [Tab, string][]).map(([t, l]) => (
            <button key={t} className="tab" data-active={tab === t} onClick={() => setTab(t)}>
              {l}
              {t === 'internal_notes' && tasksUnread > 0 && (
                <span style={{ marginInlineStart: 6, background: 'var(--status-pending)', color: '#fff', borderRadius: 999, padding: '1px 7px', fontSize: 10, fontWeight: 700 }}>{tasksUnread}</span>
              )}
            </button>
          ))}
        </nav>
      </header>
      <main className="max-w-6xl mx-auto px-6 md:px-10 py-10">
        {tab === 'kyc' && <KycPanel openDrawer={setDrawerCustomerId} jumpToId={jumpTo?.tab === 'kyc' ? jumpTo.entityId : null} clearJump={() => setJumpTo(null)} />}
        {tab === 'tickets' && <TicketsPanel me={me} openDrawer={setDrawerCustomerId} pendingTicketId={pendingTicketId || (jumpTo?.tab === 'tickets' ? jumpTo.entityId : null)} clearPending={() => { setPendingTicketId(null); setJumpTo(null); }} />}
        {tab === 'chat' && <ChatPanel me={me} openDrawer={setDrawerCustomerId} jumpToId={jumpTo?.tab === 'chat' ? jumpTo.entityId : null} clearJump={() => setJumpTo(null)} />}
        {tab === 'clients' && <ClientsPanel openDrawer={setDrawerCustomerId} />}
        {tab === 'providers' && <ProvidersPanel />}
        {tab === 'social_trading' && <SocialTradingPanel openDrawer={setDrawerCustomerId} />}
        {tab === 'internal_notes' && <TasksPanel me={me} openDrawer={setDrawerCustomerId} initialCustomerId={tasksInitialCustomerId} clearInitialCustomer={() => setTasksInitialCustomerId(null)} />}
        {tab === 'academy' && <AcademyPanel />}
        {tab === 'changelog' && <ChangelogPanel />}
        {tab === 'audit' && me.role === 'admin' && <AuditPanel onJump={(target: { tab: Tab; entityId: string }) => { setJumpTo(target); setTab(target.tab); }} />}
      </main>
      <CustomerDrawer customerId={drawerCustomerId} onClose={() => setDrawerCustomerId(null)}
        onJumpToTicket={(id) => { setPendingTicketId(id); setTab('tickets'); setDrawerCustomerId(null); }} />
      <AssignmentPopup />
    </>
  );
}
