'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { Paperclip, Share2, X } from 'lucide-react';
import { api, API, getToken, handleAuthInvalidate } from '@/lib/api';
import { formatMessageTime } from '@/lib/time';
import { ClientName } from './ClientName';
import { formatNumber } from '@/lib/format';
import { reportError, toast } from '@/lib/toast';
import { EmptyState, ListSkeleton, PanelError } from './EmptyState';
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
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [replyInternal, setReplyInternal] = useState(false);
  const [agents, setAgents] = useState<any[]>([]);
  const [transferTo, setTransferTo] = useState('');
  const [unreadTickets, setUnreadTickets] = useState<Set<string>>(new Set());
  const socketRef = useRef<Socket | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);

  // `silent` refreshes in the background (socket pushes, after an action): no skeleton flash.
  const load = useCallback((silent = false) => {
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
      .then((r) => { setTickets(r.tickets); setTotal(r.total ?? r.tickets.length); })
      .catch((e) => {
        if (silent) reportError('به‌روزرسانی فهرست تیکت‌ها ناموفق بود', e);
        else setLoadError(true);
      })
      .finally(() => setLoading(false));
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

  useEffect(() => { load(); setSelected(null); }, [filter, category, searchDebounced, page, load]);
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
    api(`/api/tickets/${pendingTicketId}`).then((r) => { setSelected(r.ticket); setFilter('mine'); }).catch((e) => reportError('باز کردن تیکت ناموفق بود', e));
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

  const sendReply = () => (reply.trim() && selected) && attempt(async () => {
    const fd = new FormData();
    fd.append('body', reply);
    if (replyFile) fd.append('attachment', replyFile);
    if (replyInternal) fd.append('internal', 'true');
    const r = await api(`/api/tickets/${selected._id}/reply`, { method: 'POST', form: fd });
    setSelected(r.ticket); setReply(''); setReplyFile(null); setReplyInternal(false); load(true);
  }, 'ارسال پاسخ ناموفق بود؛ متن شما حفظ شده است');

  const setStatus = (status: string) => selected && attempt(async () => {
    await api(`/api/tickets/${selected._id}/status`, { method: 'POST', json: { status } });
    load(true);
    if (['closed', 'resolved'].includes(status)) setSelected(null);
  }, 'تغییر وضعیت تیکت ناموفق بود');

  const canReply = selected && (selected.assignedTo?._id === me._id || me.role === 'admin');
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div>
      <h1 className="text-2xl font-medium mb-6"><span className="display-i">تیکت‌ها</span></h1>
      <div className="flex gap-2 mb-3 flex-wrap">
        {([['pending', 'در انتظار پذیرش'], ['mine', 'تیکت‌های من'], ['closed', 'بسته‌شده']] as [TicketFilter, string][]).map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)} aria-pressed={filter === v} className={`chip ${filter === v ? 'status-active' : ''}`}>{l}</button>
        ))}
      </div>
      <div className="mb-3">
        <input
          type="search"
          className="field-input w-full md:max-w-sm"
          placeholder="جستجو با ایمیل یا شماره موبایل…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="flex gap-2 mb-6 flex-wrap">
        <button onClick={() => setCategory('')} aria-pressed={!category} className={`chip ${!category ? 'status-active' : ''}`}>همه دسته‌ها</button>
        {Object.entries(ticketCategoryFa).map(([k, l]) => (
          <button key={k} onClick={() => setCategory(k)} aria-pressed={category === k} className={`chip ${category === k ? 'status-active' : ''}`}>{l}</button>
        ))}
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
              <div className="eyebrow mt-1 text-[var(--ink-3)]">{formatMessageTime(t.createdAt)}</div>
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
          <div className="sheet sheet-pad min-h-[400px]">
            {!selected ? <p className="text-sm text-[var(--ink-3)]">انتخاب کنید.</p> : (
              <div>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-semibold">{selected.subject}</h2>
                    <div className="mt-1"><ClientName user={selected.client} openDrawer={openDrawer} /></div>
                  </div>
                  <div className="flex gap-2">
                    {STAFF_CHAT_AVAILABLE && <button
                      type="button"
                      className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
                      onClick={() => shareToStaffChat({ type: 'ticket', id: selected._id, label: `تیکت: ${selected.subject}` })}
                    >
                      <Share2 size={13} strokeWidth={1.8} /> اشتراک
                    </button>}
                    {!selected.assignedTo && filter === 'pending' && <button className="btn btn-primary btn-sm" onClick={accept}>پذیرش</button>}
                  </div>
                </div>
                {selected.assignedTo && (
                  <div className="text-xs text-[var(--ink-2)] mb-4">
                    کارشناس: <b>{displayName(selected.assignedTo)}</b>
                    {selected.assignedTo._id !== me._id && me.role !== 'admin' && <span className="text-[var(--status-elevated)]"> (فقط خواندنی)</span>}
                  </div>
                )}
                <div className={`chip status-${ticketStatusColor[selected.status]} mb-4`}>{ticketStatusFa[selected.status]}</div>
                <div className="border-t border-[var(--line)] pt-4 space-y-2 min-h-[200px] max-h-[60vh] overflow-y-auto" ref={threadRef}>
                  <ThreadMsg role="client" body={selected.body} time={selected.createdAt} attachment={selected.attachment} />
                  {selected.replies?.map((r: any, i: number) => (
                    <ThreadMsg key={i} role={r.authorRole} body={r.body} time={r.createdAt} attachment={r.attachment} internal={r.internal} />
                  ))}
                </div>
                {canReply && !['closed', 'resolved'].includes(selected.status) && (
                  <div className="mt-4 pt-4 border-t border-[var(--line)] space-y-2">
                    {replyFile && (
                      <div className="text-xs text-[var(--ink-2)] flex items-center gap-2">
                        <Paperclip size={12} strokeWidth={1.8} /> {replyFile.name}
                        <button className="text-[var(--danger)] inline-flex" onClick={() => setReplyFile(null)} aria-label="حذف پیوست"><X size={12} strokeWidth={1.8} /></button>
                      </div>
                    )}
                    <div className="flex gap-2 items-end">
                      <textarea
                        className="field-input flex-1"
                        style={{ minHeight: 42, maxHeight: 200, resize: 'none' }}
                        rows={1}
                        placeholder={replyInternal ? 'یادداشت داخلی (فقط برای کارشناسان)…' : 'پاسخ…'}
                        value={reply}
                        onChange={(e) => setReply(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply(); } }}
                      />
                      <label className="btn btn-outline btn-sm btn-icon cursor-pointer" title="پیوست" aria-label="پیوست">
                        <Paperclip size={14} strokeWidth={1.8} />
                        <input type="file" className="hidden" accept="image/*,.pdf,.doc,.docx" onChange={(e) => setReplyFile(e.target.files?.[0] || null)} />
                      </label>
                      <button className="btn btn-primary btn-sm" onClick={sendReply}>ارسال</button>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-[var(--ink-2)] cursor-pointer">
                      <input type="checkbox" checked={replyInternal} onChange={(e) => setReplyInternal(e.target.checked)} />
                      یادداشت داخلی (برای کاربر نمایش داده نمی‌شود)
                    </label>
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
                          {agents.filter((a) => a._id !== me._id).map((a) => <option key={a._id} value={a._id}>{displayName(a)}</option>)}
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
