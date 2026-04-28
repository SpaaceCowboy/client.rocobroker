'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { io, Socket } from 'socket.io-client';
import { api, API, fileUrl, clearToken, getToken } from '@/lib/api';
import { Brand } from '@/components/Header';
import { ThemeToggle } from '@/components/ThemeToggle';
import { MuteToggle } from '@/components/MuteToggle';
import { NotificationBell } from '@/components/NotificationBell';
import { Avatar } from '@/components/Avatar';
import { CustomerDrawer } from '@/components/CustomerDrawer';
import { formatMessageTime } from '@/lib/time';
import { playDing, updateTitleBadge } from '@/lib/notify';

type Tab = 'kyc' | 'tickets' | 'chat' | 'clients' | 'audit';
type TicketFilter = 'pending' | 'mine' | 'closed';
type ChatFilter = 'pending' | 'mine' | 'closed';

const ticketStatusFa: Record<string, string> = { open: 'باز', in_progress: 'در حال بررسی', escalated_tech: 'ارجاع فنی', resolved: 'حل‌شده', closed: 'بسته' };
const ticketStatusColor: Record<string, string> = { open: 'pending', in_progress: 'active', escalated_tech: 'elevated', resolved: 'done', closed: 'denied' };
const categoryFa: Record<string, string> = { general: 'عمومی', technical: 'فنی', financial: 'مالی', social_trading: 'سوشال تریدینگ', kyc: 'احراز هویت', other: 'سایر' };
const kycStatusColor: Record<string, string> = { pending: 'pending', approved: 'done', rejected: 'denied' };

export default function Dashboard() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('kyc');
  const [me, setMe] = useState<any>(null);
  const [drawerCustomerId, setDrawerCustomerId] = useState<string | null>(null);
  const [pendingTicketId, setPendingTicketId] = useState<string | null>(null);
  const [jumpTo, setJumpTo] = useState<{ tab: Tab; entityId: string } | null>(null);
  const [stats, setStats] = useState<any>(null);
  const loadStats = useCallback(() => { api('/api/stats/dashboard').then(setStats).catch(() => {}); }, []);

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
      if (['kyc', 'tickets', 'chat', 'clients', 'audit'].includes(t)) setTab(t);
    };
    window.addEventListener('switch-tab', handler);
    return () => window.removeEventListener('switch-tab', handler);
  }, []);

  useEffect(() => { if (me) loadStats(); }, [me, loadStats]);

  useEffect(() => {
    const token = getToken();
    if (!token || !me) return;
    const s = io(API, { auth: { token } });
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
            <span className="text-sm text-[var(--ink-2)] hidden md:inline me-2">{me.email}</span>
            <NotificationBell role={me.role} />
            <MuteToggle /><ThemeToggle />
            <button className="btn-ghost" onClick={() => { clearToken(); router.push('/'); }}>خروج</button>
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
          {([['kyc', 'KYC'], ['tickets', 'تیکت‌ها'], ['chat', 'چت‌ها'], ['clients', 'کاربران'],
            ...(me.role === 'admin' ? [['audit', 'لاگ عملیات']] : []),
          ] as [Tab, string][]).map(([t, l]) => (
            <button key={t} className="tab" data-active={tab === t} onClick={() => setTab(t)}>{l}</button>
          ))}
        </nav>
      </header>
      <main className="max-w-6xl mx-auto px-6 md:px-10 py-10">
        {tab === 'kyc' && <KycPanel openDrawer={setDrawerCustomerId} jumpToId={jumpTo?.tab === 'kyc' ? jumpTo.entityId : null} clearJump={() => setJumpTo(null)} />}
        {tab === 'tickets' && <TicketsPanel me={me} openDrawer={setDrawerCustomerId} pendingTicketId={pendingTicketId || (jumpTo?.tab === 'tickets' ? jumpTo.entityId : null)} clearPending={() => { setPendingTicketId(null); setJumpTo(null); }} />}
        {tab === 'chat' && <ChatPanel me={me} openDrawer={setDrawerCustomerId} jumpToId={jumpTo?.tab === 'chat' ? jumpTo.entityId : null} clearJump={() => setJumpTo(null)} />}
        {tab === 'clients' && <ClientsPanel openDrawer={setDrawerCustomerId} />}
        {tab === 'audit' && me.role === 'admin' && <AuditPanel onJump={(target: { tab: Tab; entityId: string }) => { setJumpTo(target); setTab(target.tab); }} />}
      </main>
      <CustomerDrawer customerId={drawerCustomerId} onClose={() => setDrawerCustomerId(null)}
        onJumpToTicket={(id) => { setPendingTicketId(id); setTab('tickets'); setDrawerCustomerId(null); }} />
    </>
  );
}

function StatCard({ label, value, color, onClick }: { label: string; value: number; color: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="sheet sheet-pad text-center hover:border-[var(--line-bright)] transition"
      style={{ padding: '12px 8px', cursor: onClick ? 'pointer' : 'default' }}>
      <div className="text-2xl font-semibold" style={{ color }}>{value}</div>
      <div className="eyebrow mt-1">{label}</div>
    </button>
  );
}

function ClientName({ user, openDrawer }: { user: any; openDrawer: (id: string) => void }) {
  if (!user) return <span className="text-[var(--ink-3)]">—</span>;
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
  return (
    <button onClick={(e) => { e.stopPropagation(); openDrawer(user._id || user.id); }}
      className="inline-flex items-center gap-2 hover:text-[var(--accent)] transition" title="پروفایل">
      <Avatar name={name} size={22} />
      <span className="text-sm font-medium underline decoration-[var(--line-strong)] underline-offset-4 hover:decoration-[var(--accent)]">{name}</span>
    </button>
  );
}

/* ══════ KYC ══════ */
function KycPanel({ openDrawer, jumpToId, clearJump }: { openDrawer: (id: string) => void; jumpToId?: string | null; clearJump?: () => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [status, setStatus] = useState('pending');
  const [selected, setSelected] = useState<any>(null);
  const [reason, setReason] = useState('');
  const load = useCallback(() => { api(`/api/kyc?status=${status}`).then((r) => setItems(r.items)).catch(() => {}); }, [status]);
  useEffect(() => { load(); setSelected(null); }, [status, load]);

  useEffect(() => {
    if (!jumpToId) return;
    // Try to find in current items first, otherwise load all statuses
    const found = items.find((k) => k._id === jumpToId);
    if (found) { setSelected(found); clearJump?.(); return; }
    api(`/api/kyc/${jumpToId}`).then((r) => { if (r.kyc) { setSelected(r.kyc); setStatus(r.kyc.status); } }).catch(() => {});
    clearJump?.();
  }, [jumpToId]);
  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent).detail; if (d === 'kyc' || d === 'all') load(); };
    window.addEventListener('panel:refresh', h); return () => window.removeEventListener('panel:refresh', h);
  }, [load]);

  async function review(decision: 'approved' | 'rejected') {
    if (!selected) return;
    await api(`/api/kyc/${selected._id}/review`, { method: 'POST', json: { decision, reason } });
    setSelected(null); setReason(''); load();
  }

  return (
    <div>
      <h1 className="text-2xl font-medium mb-6">درخواست‌های <span className="display-i">KYC</span></h1>
      <div className="flex gap-2 mb-6">
        {[{ v: 'pending', l: 'در انتظار' }, { v: 'approved', l: 'تایید‌شده' }, { v: 'rejected', l: 'رد‌شده' }].map((s) => (
          <button key={s.v} onClick={() => setStatus(s.v)} className={`chip ${status === s.v ? 'status-' + kycStatusColor[s.v] : ''}`}>{s.l}</button>
        ))}
      </div>
      <div className="grid md:grid-cols-12 gap-6">
        <div className="md:col-span-4 space-y-2">
          {items.length === 0 && <p className="text-sm text-[var(--ink-3)]">موردی نیست.</p>}
          {items.map((k) => (
            <button key={k._id} onClick={() => setSelected(k)} data-active={selected?._id === k._id}
              className={`list-item w-full text-right status-accent-${kycStatusColor[k.status]}`}>
              <ClientName user={k.user} openDrawer={openDrawer} />
              <div className="eyebrow mt-1">{k.user?.mobile}</div>
              <div className="eyebrow mt-1 text-[var(--ink-3)]">{formatMessageTime(k.createdAt)}</div>
            </button>
          ))}
        </div>
        <div className="md:col-span-8">
          <div className="sheet sheet-pad min-h-[400px]">
            {!selected ? <p className="text-sm text-[var(--ink-3)]">انتخاب کنید.</p> : (
              <div>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <ClientName user={selected.user} openDrawer={openDrawer} />
                    <p className="text-sm text-[var(--ink-2)] mono mt-2">{selected.user?.mobile} · {selected.user?.email}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 border-t border-[var(--line)] pt-4 mb-4 text-sm">
                  <div><div className="eyebrow mb-1">کد ملی</div><div>{selected.user?.nationalId || '—'}</div></div>
                  {selected.flow === 'existing'
                    ? <div><div className="eyebrow mb-1">اکانت</div><div>{selected.user?.rocoAccountNumber || '—'}</div></div>
                    : <><div><div className="eyebrow mb-1">کشور</div><div>{selected.user?.country || '—'}</div></div>
                        <div className="col-span-2"><div className="eyebrow mb-1">آدرس</div><div>{selected.user?.address || '—'}</div></div></>}
                </div>
                <div className="grid grid-cols-3 gap-2 mb-6">
                  {(['idCardFront', 'idCardBack', 'selfieWithId'] as const).map((k) => selected[k] && (
                    <a key={k} href={fileUrl(selected[k])} target="_blank" rel="noreferrer">
                      <img src={fileUrl(selected[k])} alt={k} className="w-full h-28 object-cover rounded border border-[var(--line)]" />
                    </a>
                  ))}
                </div>
                {selected.status === 'pending' ? (
                  <div className="border-t border-[var(--line)] pt-4 space-y-3">
                    <input className="field-input" placeholder="دلیل رد (اختیاری)" value={reason} onChange={(e) => setReason(e.target.value)} />
                    <div className="flex gap-3">
                      <button className="btn btn-primary flex-1" onClick={() => review('approved')}>تایید</button>
                      <button className="btn btn-outline flex-1" onClick={() => review('rejected')}>رد</button>
                    </div>
                  </div>
                ) : (
                  <div className="border-t border-[var(--line)] pt-4 text-sm">
                    وضعیت: <b>{selected.status === 'approved' ? 'تایید‌شده' : 'رد‌شده'}</b>
                    {selected.rejectionReason && <div className="mt-1">دلیل: {selected.rejectionReason}</div>}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ══════ Tickets ══════ */
function TicketsPanel({ me, openDrawer, pendingTicketId, clearPending }: any) {
  const [filter, setFilter] = useState<TicketFilter>('pending');
  const [tickets, setTickets] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [agents, setAgents] = useState<any[]>([]);
  const [transferTo, setTransferTo] = useState('');
  const socketRef = useRef<Socket | null>(null);
  const threadRef = useRef<HTMLDivElement>(null)

  const load = useCallback(() => {
    const p = filter === 'pending' ? 'assigned=none' : filter === 'mine' ? 'assigned=mine' : 'assigned=closed';
    api(`/api/tickets?${p}`).then((r) => setTickets(r.tickets)).catch(() => {});
  }, [filter]);

  useEffect(() => {
    if (selected && threadRef.current) {
      setTimeout(() => {
        threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
      }, 150);
    }
  }, [selected, selected?.replies?.length]);

  useEffect(() => { load(); setSelected(null); }, [filter, load]);
  useEffect(() => { api('/api/chat/agents').then((r) => setAgents(r.agents)).catch(() => {}); }, []);
  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent).detail; if (d === 'ticket' || d === 'all') load(); };
    window.addEventListener('panel:refresh', h); return () => window.removeEventListener('panel:refresh', h);
  }, [load]);

  useEffect(() => {
    const token = getToken(); if (!token) return;
    const s = io(API, { auth: { token } }); socketRef.current = s;
    s.on('ticket:updated', () => { load(); if (selected) api(`/api/tickets/${selected._id}`).then((r) => setSelected(r.ticket)).catch(() => {}); });
    return () => { s.disconnect(); };
  }, [selected?._id, load]);

  useEffect(() => { if (selected && socketRef.current) socketRef.current.emit('ticket:join', selected._id); }, [selected?._id]);

  useEffect(() => {
    if (!pendingTicketId) return;
    api(`/api/tickets/${pendingTicketId}`).then((r) => { setSelected(r.ticket); setFilter('mine'); }).catch(() => {});
    clearPending();
  }, [pendingTicketId, clearPending]);

  async function accept() { if (!selected) return; const r = await api(`/api/tickets/${selected._id}/accept`, { method: 'POST' }); setSelected(r.ticket); load(); }
  async function transfer() { if (!selected || !transferTo) return; await api(`/api/tickets/${selected._id}/transfer`, { method: 'POST', json: { toUserId: transferTo } }); setTransferTo(''); load(); }
  async function sendReply() { if (!reply.trim() || !selected) return; const r = await api(`/api/tickets/${selected._id}/reply`, { method: 'POST', json: { body: reply } }); setSelected(r.ticket); setReply(''); load(); }
  async function setStatus(status: string) { await api(`/api/tickets/${selected._id}/status`, { method: 'POST', json: { status } }); load(); if (['closed', 'resolved'].includes(status)) setSelected(null); }

  const canReply = selected && (!selected.assignedTo || selected.assignedTo._id === me._id || me.role === 'admin');

  return (
    <div>
      <h1 className="text-2xl font-medium mb-6"><span className="display-i">تیکت‌ها</span></h1>
      <div className="flex gap-2 mb-6">
        {([['pending', 'در انتظار پذیرش'], ['mine', 'تیکت‌های من'], ['closed', 'بسته‌شده']] as [TicketFilter, string][]).map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)} className={`chip ${filter === v ? 'status-active' : ''}`}>{l}</button>
        ))}
      </div>
      <div className="grid md:grid-cols-12 gap-6">
        <div className="md:col-span-4 space-y-2">
          {tickets.length === 0 && <p className="text-sm text-[var(--ink-3)]">تیکتی نیست.</p>}
          {tickets.map((t) => (
            <button key={t._id} onClick={() => api(`/api/tickets/${t._id}`).then((r) => setSelected(r.ticket)).catch(() => {})} data-active={selected?._id === t._id}
              className={`list-item w-full text-right status-accent-${ticketStatusColor[t.status]}`}>
              <div className="font-semibold text-sm">{t.subject}</div>
              <div className="mt-1"><ClientName user={t.client} openDrawer={openDrawer} /></div>
              <div className="eyebrow mt-1">{categoryFa[t.category] || t.category}{t.assignedTo ? ` · ${t.assignedTo.email}` : ''}</div>
              <div className="eyebrow mt-1 text-[var(--ink-3)]">{formatMessageTime(t.createdAt)}</div>
            </button>
          ))}
        </div>
        <div className="md:col-span-8">
          <div className="sheet sheet-pad min-h-[400px]">
            {!selected ? <p className="text-sm text-[var(--ink-3)]">انتخاب کنید.</p> : (
              <div>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-semibold">{selected.subject}</h2>
                    <div className="mt-1"><ClientName user={selected.client} openDrawer={openDrawer} /></div>
                  </div>
                  <div className="flex gap-2">
                    {!selected.assignedTo && filter === 'pending' && <button className="btn btn-primary btn-sm" onClick={accept}>پذیرش</button>}
                  </div>
                </div>
                {selected.assignedTo && (
                  <div className="text-xs text-[var(--ink-2)] mb-4">
                    کارشناس: <b>{selected.assignedTo.email}</b>
                    {selected.assignedTo._id !== me._id && me.role !== 'admin' && <span className="text-[var(--status-elevated)]"> (فقط خواندنی)</span>}
                  </div>
                )}
                <div className={`chip status-${ticketStatusColor[selected.status]} mb-4`}>{ticketStatusFa[selected.status]}</div>
                <div className="border-t border-[var(--line)] pt-4 space-y-2 min-h-[200px] max-h-[60vh] overflow-y-auto" ref={threadRef}>
                  <ThreadMsg role="client" body={selected.body} time={selected.createdAt} attachment={selected.attachment} />
                  {selected.replies?.map((r: any, i: number) => <ThreadMsg key={i} role={r.authorRole} body={r.body} time={r.createdAt} attachment={r.attachment} />)}
                </div>
                {canReply && !['closed', 'resolved'].includes(selected.status) && (
                  <div className="mt-4 pt-4 border-t border-[var(--line)] flex gap-2">
                    <input className="field-input flex-1" placeholder="پاسخ…" value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendReply()} />
                    <button className="btn btn-primary btn-sm" onClick={sendReply}>ارسال</button>
                  </div>
                )}
                {canReply && (
                  <div className="mt-4 pt-4 border-t border-[var(--line)] space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <span className="eyebrow self-center">وضعیت:</span>
                      {['in_progress', 'escalated_tech', 'resolved', 'closed'].map((s) => (
                        <button key={s} className="btn btn-outline btn-sm" onClick={() => setStatus(s)}>{ticketStatusFa[s]}</button>
                      ))}
                    </div>
                    <div className="flex gap-2 items-end">
                      <label className="field flex-1"><span className="field-label">واگذاری</span>
                        <select className="field-input" value={transferTo} onChange={(e) => setTransferTo(e.target.value)}>
                          <option value="">انتخاب…</option>
                          {agents.filter((a) => a._id !== me._id).map((a) => <option key={a._id} value={a._id}>{a.email}</option>)}
                        </select>
                      </label>
                      <button className="btn btn-outline btn-sm" onClick={transfer} disabled={!transferTo}>واگذاری</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ThreadMsg({ role, body, time, attachment }: any) {
  const isClient = role === 'client';
  return (
    <div className={`chat-row ${isClient ? 'theirs' : 'mine'}`}>
      <div className={`bubble ${isClient ? 'bubble-them' : 'bubble-me'}`}>
        <div className="eyebrow mb-1" style={{ color: isClient ? 'var(--ink-3)' : 'rgba(10,10,11,0.6)' }}>{isClient ? 'کاربر' : 'پشتیبانی'}</div>
        {body}
        {attachment && <a href={fileUrl(attachment)} target="_blank" rel="noreferrer" className="block mt-1 text-xs underline opacity-80">📎 پیوست</a>}
        {time && <span className="msg-time">{formatMessageTime(time)}</span>}
      </div>
    </div>
  );
}

/* ══════ Chat ══════ */
function ChatPanel({ me, openDrawer, jumpToId, clearJump }: { me: any; openDrawer: (id: string) => void; jumpToId?: string | null; clearJump?: () => void }) {
  const [filter, setFilter] = useState<ChatFilter>('pending');
  const [rooms, setRooms] = useState<any[]>([]);
  const [activeRoom, setActiveRoom] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [agents, setAgents] = useState<any[]>([]);
  const [transferTo, setTransferTo] = useState('');
  const [closed, setClosed] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeRoomRef = useRef<string | null>(null);

  const loadRooms = useCallback(() => { api(`/api/chat/rooms?filter=${filter}`).then((r) => setRooms(r.rooms)).catch(() => {}); }, [filter]);
  useEffect(() => { loadRooms(); setActiveRoom(null); setMessages([]); setClosed(false); }, [filter, loadRooms]);
  useEffect(() => { api('/api/chat/agents').then((r) => setAgents(r.agents)).catch(() => {}); }, []);

  useEffect(() => {
    if (!jumpToId) return;
    const found = rooms.find((r) => r._id === jumpToId);
    if (found) { openRoom(found); clearJump?.(); return; }
    // Try loading all filters to find the room
    api(`/api/chat/rooms?filter=mine`).then((r) => {
      const match = r.rooms.find((rm: any) => rm._id === jumpToId);
      if (match) { setFilter('mine'); openRoom(match); }
    }).catch(() => {});
    clearJump?.();
  }, [jumpToId]);
  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent).detail; if (d === 'chat' || d === 'all') loadRooms(); };
    window.addEventListener('panel:refresh', h); return () => window.removeEventListener('panel:refresh', h);
  }, [loadRooms]);

  useEffect(() => {
    const token = getToken(); if (!token) return;
    const s = io(API, { auth: { token } }); socketRef.current = s;
    s.on('message', (msg) => {
      if (msg.room === activeRoomRef.current) setMessages((prev) => [...prev, msg]);
      if (msg.senderRole === 'client') playDing();
      loadRooms();
    });
    s.on('chat:closed', ({ room }) => { if (room === activeRoomRef.current) setClosed(true); loadRooms(); });
    return () => { s.disconnect(); };
  }, [loadRooms]);

  useEffect(() => { activeRoomRef.current = activeRoom?.clientId || activeRoom?.client?._id || null; }, [activeRoom]);

  async function openRoom(room: any) {
    setActiveRoom(room); setClosed(room.status === 'closed');
    const cid = room.clientId || room.client?._id;
    const h = await api(`/api/chat/${cid}`);
    setMessages(h.messages);
    socketRef.current?.emit('join', cid);
  }

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [messages]);

  function send() {
    if (!text.trim() || !activeRoom || closed) return;
    socketRef.current?.emit('message', { room: activeRoom.clientId || activeRoom.client?._id, body: text });
    setText('');
  }

  async function acceptChat() { if (!activeRoom) return; await api(`/api/chat/rooms/${activeRoom._id}/accept`, { method: 'POST' }); loadRooms(); setFilter('mine'); }
  async function closeChat() { if (!activeRoom || !confirm('بستن گفتگو؟')) return; await api(`/api/chat/rooms/${activeRoom._id}/close`, { method: 'POST' }); }
  async function transferChat() { if (!activeRoom || !transferTo) return; await api(`/api/chat/rooms/${activeRoom._id}/transfer`, { method: 'POST', json: { toUserId: transferTo } }); setTransferTo(''); loadRooms(); }

  const canReply = activeRoom && (!activeRoom.assignedTo || activeRoom.assignedTo?._id === me._id || me.role === 'admin');
  const cName = (r: any) => [r?.client?.firstName, r?.client?.lastName].filter(Boolean).join(' ') || 'کاربر';

  return (
    <div>
      <h1 className="text-2xl font-medium mb-6">چت‌های <span className="display-i">پشتیبانی</span></h1>
      <div className="flex gap-2 mb-6">
        {([['pending', 'در انتظار پذیرش'], ['mine', 'چت‌های من'], ['closed', 'بسته‌شده']] as [ChatFilter, string][]).map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)} className={`chip ${filter === v ? 'status-active' : ''}`}>{l}</button>
        ))}
      </div>
      <div className="grid md:grid-cols-12 gap-6">
        <div className="md:col-span-4 space-y-2">
          {rooms.length === 0 && <p className="text-sm text-[var(--ink-3)]">چتی نیست.</p>}
          {rooms.map((r) => (
            <button key={r._id} onClick={() => openRoom(r)} data-active={activeRoom?._id === r._id}
              className={`list-item w-full text-right status-accent-${r.status === 'closed' ? 'denied' : r.status === 'active' ? 'done' : 'pending'}`}>
              <ClientName user={r.client} openDrawer={openDrawer} />
              <div className="eyebrow mt-1 truncate">{r.lastMessage || 'بدون پیام'}</div>
              {r.assignedTo && <div className="eyebrow mt-1">کارشناس: {r.assignedTo.email}</div>}
              <div className="eyebrow mt-1 text-[var(--ink-3)]">{formatMessageTime(r.lastAt || r.createdAt)}</div>
            </button>
          ))}
        </div>
        <div className="md:col-span-8">
          <div className="sheet flex flex-col h-[65vh]">
            {!activeRoom ? (
              <div className="flex-1 flex items-center justify-center text-sm text-[var(--ink-3)]">انتخاب کنید.</div>
            ) : (
              <>
                <div className="p-4 border-b border-[var(--line)] flex items-center justify-between">
                  <ClientName user={activeRoom.client} openDrawer={openDrawer} />
                  <div className="flex gap-2">
                    {activeRoom.status === 'pending' && <button className="btn btn-primary btn-sm" onClick={acceptChat}>پذیرش</button>}
                    {!closed && canReply && <button className="btn btn-outline btn-sm" onClick={closeChat}>بستن</button>}
                  </div>
                </div>
                <div ref={scrollRef} className="flex-1 overflow-y-auto p-6">
                  {messages.map((m) => {
                    if (m.senderRole === 'system') return <div key={m._id} className="text-center text-xs text-[var(--ink-3)] py-3">— {m.body} —</div>;
                    const isClient = m.senderRole === 'client';
                    return (
                      <div key={m._id} className={`chat-row ${isClient ? 'theirs' : 'mine'}`}>
                        {isClient && <Avatar name={cName(activeRoom)} size={28} />}
                        <div className={`bubble ${isClient ? 'bubble-them' : 'bubble-me'}`}>
                          {m.body}<span className="msg-time">{formatMessageTime(m.createdAt)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="border-t border-[var(--line)] p-4">
                  {closed ? <div className="text-center text-sm text-[var(--ink-3)] py-2">بسته شده.</div>
                   : !canReply ? <div className="text-center text-sm text-[var(--ink-3)] py-2">اختصاص به کارشناس دیگر (فقط خواندنی).</div>
                   : (
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <textarea className="field-input flex-1" style={{ minHeight: 42, maxHeight: 120, resize: 'none' }} rows={1}
                          placeholder="پاسخ…" value={text} onChange={(e) => setText(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                        <button className="btn btn-primary btn-sm" onClick={send}>ارسال</button>
                      </div>
                      <div className="flex gap-2">
                        <select className="field-input flex-1" value={transferTo} onChange={(e) => setTransferTo(e.target.value)}>
                          <option value="">واگذاری به…</option>
                          {agents.filter((a) => a._id !== me._id).map((a) => <option key={a._id} value={a._id}>{a.email}</option>)}
                        </select>
                        <button className="btn btn-outline btn-sm" onClick={transferChat} disabled={!transferTo}>واگذاری</button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ══════ Clients ══════ */
function ClientsPanel({ openDrawer }: { openDrawer: (id: string) => void }) {
  const [clients, setClients] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const limit = 20;

  const load = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search) params.set('search', search);
    api(`/api/stats/clients?${params}`).then((r) => { setClients(r.clients); setTotal(r.total); }).catch(() => {});
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  const kycChipColor: Record<string, string> = { not_submitted: '', pending: 'status-pending', approved: 'status-done', rejected: 'status-denied' };
  const kycChipLabel: Record<string, string> = { not_submitted: 'ثبت‌نشده', pending: 'در انتظار', approved: 'تایید‌شده', rejected: 'رد‌شده' };

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput);
  }

  return (
    <div>
      <h1 className="text-2xl font-medium mb-6">کاربران</h1>
      <form onSubmit={handleSearch} className="flex gap-2 mb-6">
        <input className="field-input flex-1" placeholder="جستجو نام، موبایل، ایمیل، کد ملی…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        <button type="submit" className="btn btn-primary btn-sm">جستجو</button>
        {search && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setSearchInput(''); setPage(1); }}>پاک</button>}
      </form>
      <div className="sheet">
        <div className="grid grid-cols-12 gap-2 p-4 border-b border-[var(--line)] eyebrow">
          <div className="col-span-3">نام</div><div className="col-span-2">موبایل</div>
          <div className="col-span-3">ایمیل</div><div className="col-span-2">وضعیت KYC</div><div className="col-span-2">تاریخ عضویت</div>
        </div>
        {clients.length === 0 && <p className="text-sm text-[var(--ink-3)] p-6">کاربری یافت نشد.</p>}
        {clients.map((c) => (
          <div key={c._id} onClick={() => openDrawer(c._id)}
            className="grid grid-cols-12 gap-2 p-4 border-b border-[var(--line)] text-sm hover:bg-[var(--surface-2)] transition cursor-pointer">
            <div className="col-span-3 font-medium flex items-center gap-2">
              <Avatar name={[c.firstName, c.lastName].filter(Boolean).join(' ')} size={24} />
              {[c.firstName, c.lastName].filter(Boolean).join(' ') || '—'}
            </div>
            <div className="col-span-2 text-[var(--ink-2)] mono">{c.mobile}</div>
            <div className="col-span-3 text-[var(--ink-2)] truncate">{c.email || '—'}</div>
            <div className="col-span-2"><span className={`chip ${kycChipColor[c.kycStatus] || ''}`} style={{ fontSize: 10, padding: '2px 8px' }}>{kycChipLabel[c.kycStatus] || c.kycStatus}</span></div>
            <div className="col-span-2 text-[var(--ink-3)]">{formatMessageTime(c.createdAt)}</div>
          </div>
        ))}
        {total > limit && (
          <div className="flex items-center justify-center gap-4 p-4">
            <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>قبلی</button>
            <span className="text-sm text-[var(--ink-3)]">صفحه {page} از {Math.ceil(total / limit)}</span>
            <button className="btn btn-ghost btn-sm" disabled={page >= Math.ceil(total / limit)} onClick={() => setPage(page + 1)}>بعدی</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ══════ Audit ══════ */
function AuditPanel({ onJump }: { onJump: (target: { tab: Tab; entityId: string }) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [entityFilter, setEntityFilter] = useState('');
  const load = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), limit: '30' });
    if (entityFilter) params.set('entity', entityFilter);
    api(`/api/stats/audit?${params}`).then((r) => { setItems(r.items); setTotal(r.total); }).catch(() => {});
  }, [page, entityFilter]);
  useEffect(() => { load(); }, [load]);

  const actionFa: Record<string, string> = {
    'kyc.approved': 'تایید KYC', 'kyc.rejected': 'رد KYC',
    'ticket.accepted': 'پذیرش تیکت', 'ticket.transferred': 'واگذاری تیکت',
    'ticket.status.resolved': 'حل تیکت', 'ticket.status.closed': 'بستن تیکت',
    'ticket.status.in_progress': 'بررسی تیکت', 'ticket.status.escalated_tech': 'ارجاع فنی',
    'chat.accepted': 'پذیرش چت', 'chat.transferred': 'واگذاری چت', 'chat.closed': 'بستن چت',
  };
  const entityTabMap: Record<string, Tab> = { kyc: 'kyc', ticket: 'tickets', chat: 'chat' };
  const entityColor: Record<string, string> = { kyc: 'var(--status-done)', ticket: 'var(--status-active)', chat: 'var(--status-elevated)' };

  function formatEntityInfo(item: any): string {
    if (!item.entityInfo) return item.details ? JSON.stringify(item.details).slice(0, 40) : '—';
    if (item.entity === 'ticket') {
      return `تیکت: ${item.entityInfo.subject || '—'}`;
    }
    if (item.entity === 'chat') {
      return `کاربر: ${item.entityInfo.clientName || '—'}`;
    }
    if (item.entity === 'kyc') {
      const name = `کاربر: ${item.entityInfo.clientName || '—'}`;
      return item.details?.reason ? `${name} · دلیل: ${item.details.reason}` : name;
    }
    return '—';
  }

  function handleRowClick(item: any) {
    const targetTab = entityTabMap[item.entity];
    if (!targetTab || !item.entityId) return;
    onJump({ tab: targetTab, entityId: item.entityId });
  }

  return (
    <div>
      <h1 className="text-2xl font-medium mb-6">لاگ <span className="display-i">عملیات</span></h1>
      <div className="flex gap-2 mb-6">
        <button onClick={() => { setEntityFilter(''); setPage(1); }} className={`chip ${!entityFilter ? 'status-active' : ''}`}>همه</button>
        {['kyc', 'ticket', 'chat'].map((e) => (
          <button key={e} onClick={() => { setEntityFilter(e); setPage(1); }} className={`chip ${entityFilter === e ? 'status-active' : ''}`}>{e.toUpperCase()}</button>
        ))}
      </div>
      <div className="sheet">
        <div className="grid grid-cols-12 gap-2 p-4 border-b border-[var(--line)] eyebrow">
          <div className="col-span-3">عملیات</div><div className="col-span-2">نوع</div>
          <div className="col-span-3">کارشناس</div><div className="col-span-2">زمان</div><div className="col-span-2">جزئیات</div>
        </div>
        {items.length === 0 && <p className="text-sm text-[var(--ink-3)] p-6">لاگی نیست.</p>}
        {items.map((item) => {
          const clickable = !!entityTabMap[item.entity] && !!item.entityId;
          return (
            <div key={item._id} onClick={() => clickable && handleRowClick(item)}
              className={`grid grid-cols-12 gap-2 p-4 border-b border-[var(--line)] text-sm hover:bg-[var(--surface-2)] transition ${clickable ? 'cursor-pointer' : ''}`}>
              <div className="col-span-3 font-medium">{actionFa[item.action] || item.action}</div>
              <div className="col-span-2"><span className="chip" style={{ borderColor: entityColor[item.entity] || 'var(--ink-3)', fontSize: 10, padding: '2px 8px' }}>{item.entity}</span></div>
              <div className="col-span-3 text-[var(--ink-2)]">{item.actor?.email || '—'}</div>
              <div className="col-span-2 text-[var(--ink-3)]">{formatMessageTime(item.createdAt)}</div>
              <div className="col-span-2 text-[var(--ink-3)] text-xs truncate" title={formatEntityInfo(item)}>{formatEntityInfo(item)}</div>
            </div>
          );
        })}
        {total > 30 && (
          <div className="flex items-center justify-center gap-4 p-4">
            <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>قبلی</button>
            <span className="text-sm text-[var(--ink-3)]">صفحه {page} از {Math.ceil(total / 30)}</span>
            <button className="btn btn-ghost btn-sm" disabled={page >= Math.ceil(total / 30)} onClick={() => setPage(page + 1)}>بعدی</button>
          </div>
        )}
      </div>
    </div>
  );
}

