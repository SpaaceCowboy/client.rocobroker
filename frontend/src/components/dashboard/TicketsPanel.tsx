'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { Search, Share2 } from 'lucide-react';
import { api, API, getToken, handleAuthInvalidate } from '@/lib/api';
import { QueueWait } from './QueueWait';
import { formatMessageTime } from '@/lib/time';
import { ClientName } from './ClientName';
import { formatNumber } from '@/lib/format';
import { reportError, toast } from '@/lib/toast';
import { EmptyState, ListSkeleton, PanelError } from './EmptyState';
import { ConversationComposer, ConversationTools } from './Conversation';
import { ThreadMsg } from './ThreadMsg';
import { ticketCategoryFa, ticketStatusColor, ticketStatusFa } from './labels';
import { displayName } from '@/lib/staff';
import type { TicketFilter } from './types';
import { STAFF_CHAT_AVAILABLE, shareToStaffChat } from '@/lib/staffChatShare';

const PAGE_LIMIT = 20;

export function TicketsPanel({
  me,
  openDrawer,
  pendingTicketId,
  clearPending,
}: {
  me: any;
  openDrawer: (id: string) => void;
  pendingTicketId?: string | null;
  clearPending: () => void;
}) {
  const [filter, setFilter] = useState<TicketFilter>('pending');
  const [category, setCategory] = useState<string>('');
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [replySending, setReplySending] = useState(false);
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [replyInternal, setReplyInternal] = useState(false);
  const [agents, setAgents] = useState<any[]>([]);
  const [transferTo, setTransferTo] = useState('');
  const [unreadTickets, setUnreadTickets] = useState<Set<string>>(new Set());
  const socketRef = useRef<Socket | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);

  // `silent` refreshes in the background (socket pushes, after an action): no skeleton flash.
  const listRequest = useRef(0);
  const load = useCallback((silent = false) => {
    const request = ++listRequest.current;
    const params = new URLSearchParams();
    if (filter === 'pending') params.set('assigned', 'none');
    else if (filter === 'mine') params.set('assigned', 'mine');
    else params.set('assigned', 'closed');
    if (category) params.set('category', category);
    if (searchDebounced) params.set('q', searchDebounced);
    params.set('page', String(page));
    params.set('limit', String(PAGE_LIMIT));
    if (!silent) { setLoading(true); setLoadError(false); }
    api(`/api/tickets?${params}`)
      .then((r) => { if (request !== listRequest.current) return; setTickets(r.tickets); setLoadError(false); setTotal(r.total ?? r.tickets.length); })
      .catch((e) => {
        if (request !== listRequest.current) return;
        if (silent) reportError('به‌روزرسانی فهرست تیکت‌ها ناموفق بود', e);
        else setLoadError(true);
      })
      .finally(() => { if (request === listRequest.current) setLoading(false); });
  }, [filter, category, searchDebounced, page]);

  useEffect(() => { setPage(1); }, [filter, category, searchDebounced]);
  useEffect(() => { const t = setTimeout(() => setSearchDebounced(search.trim()), 300); return () => clearTimeout(t); }, [search]);

  useEffect(() => {
    if (selected && threadRef.current) {
      setTimeout(() => {
        threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
      }, 150);
    }
  }, [selected, selected?.replies?.length]);

  useEffect(() => { load(); }, [filter, category, searchDebounced, page, load]);
  useEffect(() => { api('/api/chat/agents').then((r) => setAgents(r.agents)).catch((e) => reportError('بارگذاری فهرست کارشناسان ناموفق بود', e)); }, []);
  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent).detail; if (d === 'ticket' || d === 'all') load(true); };
    window.addEventListener('panel:refresh', h);
    return () => window.removeEventListener('panel:refresh', h);
  }, [load]);

  useEffect(() => {
    const token = getToken(); if (!token) return;
    const s = io(API, { auth: { token } }); socketRef.current = s;
    s.on('auth:invalidate', handleAuthInvalidate);
    s.on('connect', () => { if (selected?._id) s.emit('ticket:join', selected._id); });
    s.on('ticket:updated', ({ ticketId }) => {
      load(true);
      if (selected && selected._id === ticketId) {
        api(`/api/tickets/${ticketId}`).then((r) => setSelected(r.ticket)).catch((e) => reportError('به‌روزرسانی تیکت باز ناموفق بود', e));
      } else if (ticketId) {
        setUnreadTickets((prev) => { const n = new Set(prev); n.add(ticketId); return n; });
      }
    });
    return () => { s.disconnect(); };
  }, [selected?._id, load]);

  useEffect(() => { if (selected && socketRef.current) socketRef.current.emit('ticket:join', selected._id); }, [selected?._id]);

  useEffect(() => {
    if (!pendingTicketId) return;
    api(`/api/tickets/${pendingTicketId}`).then((r) => { setSelected(r.ticket); setFilter(['resolved', 'closed'].includes(r.ticket.status) ? 'closed' : r.ticket.assignedTo ? 'mine' : 'pending'); }).catch((e) => reportError('باز کردن تیکت ناموفق بود', e));
    clearPending();
  }, [pendingTicketId, clearPending]);

  function selectTicket(t: any) {
    api(`/api/tickets/${t._id}`).then((r) => {
      setSelected(r.ticket);
      setUnreadTickets((prev) => { if (!prev.has(t._id)) return prev; const n = new Set(prev); n.delete(t._id); return n; });
    }).catch((e) => reportError('باز کردن تیکت ناموفق بود', e));
  }

  // A rejected action (already taken, session expired, offline) must say so; the typed reply stays.
  async function attempt(run: () => Promise<void>, fallback: string) {
    try { await run(); } catch (e: any) { toast.error(e?.message || fallback); load(true); }
  }

  const accept = () => selected && attempt(async () => {
    const r = await api(`/api/tickets/${selected._id}/accept`, { method: 'POST' });
    setSelected(r.ticket); load(true);
  }, 'پذیرش تیکت ناموفق بود');

  const transfer = () => selected && transferTo && attempt(async () => {
    await api(`/api/tickets/${selected._id}/transfer`, { method: 'POST', json: { toUserId: transferTo } });
    setTransferTo(''); load(true);
  }, 'واگذاری تیکت ناموفق بود');

  async function sendReply() {
    if (!reply.trim() || !selected || replySending) return;
    setReplySending(true);
    try {
      await attempt(async () => {
        const fd = new FormData();
        fd.append('body', reply);
        if (replyFile) fd.append('attachment', replyFile);
        if (replyInternal) fd.append('internal', 'true');
        const r = await api(`/api/tickets/${selected._id}/reply`, { method: 'POST', form: fd });
        setSelected(r.ticket); setReply(''); setReplyFile(null); setReplyInternal(false); load(true);
      }, 'ارسال پاسخ ناموفق بود؛ متن شما حفظ شده است');
    } finally { setReplySending(false); }
  }

  const setStatus = (status: string) => selected && attempt(async () => {
    const response = await api(`/api/tickets/${selected._id}/status`, { method: 'POST', json: { status } });
    setSelected((current: any) => current ? { ...current, ...response.ticket } : current);
    load(true);
    if (['closed', 'resolved'].includes(status)) setSelected(null);
  }, 'تغییر وضعیت تیکت ناموفق بود');

  const canReply = selected && (selected.assignedTo?._id === me._id || me.role === 'admin');
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div>
      <h1 className="text-2xl font-medium mb-4"><span className="display-i">تیکت‌ها</span></h1>
      <div className="queue-toolbar" role="region" aria-label="جستجو و فیلتر تیکت‌ها">
        <div className="queue-filter-tabs" role="group" aria-label="وضعیت تیکت">
          {([['pending', 'در انتظار پذیرش'], ['mine', 'تیکت‌های من'], ['closed', 'بسته‌شده']] as [TicketFilter, string][]).map(([v, l]) => (
            <button key={v} type="button" onClick={() => setFilter(v)} aria-pressed={filter === v} className="queue-filter-tab">{l}</button>
          ))}
        </div>
        <div className="queue-filter-fields">
          <label className="queue-search">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">جستجوی تیکت با ایمیل یا شماره موبایل</span>
            <input type="search" placeholder="ایمیل یا شماره موبایل…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label className="queue-category">
            <span className="sr-only">دسته‌بندی تیکت</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">همه دسته‌ها</option>
              {Object.entries(ticketCategoryFa).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        </div>
      </div>
      <div className="grid md:grid-cols-12 gap-6">
        <div className="md:col-span-4 space-y-2">
          {loading && <ListSkeleton />}
          {!loading && loadError && <PanelError message="بارگذاری تیکت‌ها ناموفق بود." onRetry={() => load()} />}
          {!loading && !loadError && tickets.length === 0 && <EmptyState message="تیکتی نیست." />}
          {!loading && tickets.map((t) => (
            <button key={t._id} onClick={() => selectTicket(t)} data-active={selected?._id === t._id}
              className={`list-item w-full text-right status-accent-${ticketStatusColor[t.status]}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-sm">{t.subject}</div>
                {unreadTickets.has(t._id) && <span title="بروزرسانی جدید" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--status-pending)', display: 'inline-block', flexShrink: 0 }} />}
              </div>
              <div className="mt-1"><ClientName user={t.client} openDrawer={openDrawer} /></div>
              <div className="eyebrow mt-1">{ticketCategoryFa[t.category] || t.category}{t.assignedTo ? ` · ${displayName(t.assignedTo)}` : ''}</div>
              <div className="eyebrow mt-1 text-[var(--ink-3)]">{filter === 'pending' ? <QueueWait since={t.createdAt} /> : formatMessageTime(t.createdAt)}</div>
            </button>
          ))}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-3">
              <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>قبلی</button>
              <span className="text-xs text-[var(--ink-3)]">{formatNumber(page)} / {formatNumber(totalPages)}</span>
              <button className="btn btn-ghost btn-sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>بعدی</button>
            </div>
          )}
        </div>
        <div className="md:col-span-8">
          <div className="sheet conversation-pane" aria-label="گفتگوی تیکت">
            {!selected ? <div className="conversation-empty">یک تیکت را برای مشاهدهٔ گفتگو انتخاب کنید.</div> : <>
              <header className="conversation-header">
                <div className="conversation-identity">
                  <h2 className="conversation-title">{selected.subject}</h2>
                  <div className="conversation-meta">
                    <ClientName user={selected.client} openDrawer={openDrawer} />
                    <span className="conversation-state" style={{ color: `var(--status-${ticketStatusColor[selected.status]})` }}>{ticketStatusFa[selected.status]}</span>
                    {selected.assignedTo && <span>کارشناس: {displayName(selected.assignedTo)}</span>}
                    {selected.assignedTo && selected.assignedTo._id !== me._id && me.role !== 'admin' && <span>فقط خواندنی</span>}
                  </div>
                </div>
                <div className="conversation-actions">
                  {STAFF_CHAT_AVAILABLE && <button type="button" className="btn btn-ghost btn-sm" onClick={() => shareToStaffChat({ type: 'ticket', id: selected._id, label: `تیکت: ${selected.subject}` })}><Share2 size={15} />اشتراک</button>}
                  {!selected.assignedTo && filter === 'pending' && <button className="btn btn-primary btn-sm" onClick={accept}>پذیرش تیکت</button>}
                </div>
              </header>
              {canReply && <ConversationTools label="وضعیت و واگذاری">
                <label className="field"><span className="field-label">وضعیت تیکت</span>
                  <select className="field-input" value={selected.status} onChange={e => setStatus(e.target.value)}>
                    {selected.status === 'open' && <option value="open" disabled>{ticketStatusFa.open}</option>}
                    {['in_progress', 'escalated_tech', 'resolved', 'closed'].map(status => <option key={status} value={status}>{ticketStatusFa[status]}</option>)}
                  </select>
                </label>
                <label className="field"><span className="field-label">واگذاری به کارشناس</span>
                  <select className="field-input" value={transferTo} onChange={e => setTransferTo(e.target.value)}>
                    <option value="">انتخاب کارشناس…</option>
                    {agents.filter(a => a._id !== me._id).map(a => <option key={a._id} value={a._id}>{displayName(a)}</option>)}
                  </select>
                </label>
                <button className="btn btn-outline btn-sm" onClick={transfer} disabled={!transferTo}>واگذاری</button>
              </ConversationTools>}
              <div className="conversation-scroll" ref={threadRef} role="log" aria-label="پیام‌های تیکت" aria-live="polite" aria-relevant="additions text">
                <div className="conversation-thread">
                  <ThreadMsg role="client" body={selected.body} time={selected.createdAt} attachment={selected.attachment} />
                  {selected.replies?.map((r: any, index: number) => <ThreadMsg key={r._id || index} role={r.authorRole} body={r.body} time={r.createdAt} attachment={r.attachment} internal={r.internal} />)}
                </div>
              </div>
              {canReply && !['closed', 'resolved'].includes(selected.status) && <ConversationComposer
                value={reply} onChange={setReply} onSend={() => { void sendReply(); }} busy={replySending}
                label={replyInternal ? 'متن یادداشت داخلی تیکت' : 'متن پاسخ تیکت'}
                placeholder={replyInternal ? 'یادداشت خود را برای کارشناسان بنویسید…' : 'پاسخ خود را بنویسید…'} internal={replyInternal}
                onFile={setReplyFile} accept="image/*,.pdf,.doc,.docx"
                attachment={replyFile ? { name: replyFile.name, remove: () => setReplyFile(null) } : undefined}
                toolbar={<label><input type="checkbox" checked={replyInternal} onChange={e => setReplyInternal(e.target.checked)} />یادداشت داخلی</label>}
              />}
              {['closed', 'resolved'].includes(selected.status) && <p className="conversation-notice">{selected.status === 'resolved' ? 'این تیکت حل شده است.' : 'این تیکت بسته شده است.'}</p>}
            </>}
          </div>
        </div>
      </div>
    </div>
  );
}
