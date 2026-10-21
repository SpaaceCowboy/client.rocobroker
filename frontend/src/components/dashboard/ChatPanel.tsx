'use client';
import { confirmAction } from '@/components/dashboard/ConfirmActionHost';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { Bell, FileText } from 'lucide-react';
import { api, API, getToken, handleAuthInvalidate } from '@/lib/api';
import { Avatar } from '@/components/Avatar';
import { QueueWait } from './QueueWait';
import { formatMessageTime } from '@/lib/time';
import { playDing } from '@/lib/notify';
import { ClientName } from './ClientName';
import { formatNumber } from '@/lib/format';
import { reportError, toast } from '@/lib/toast';
import { EmptyState, ListSkeleton, PanelError } from './EmptyState';
import { ConversationComposer, ConversationMessage, ConversationTools } from './Conversation';
import { displayName } from '@/lib/staff';
import type { ChatFilter } from './types';

const PAGE_LIMIT = 20;

export function ChatPanel({
  me,
  openDrawer,
  jumpToId,
  clearJump,
}: {
  me: any;
  openDrawer: (id: string) => void;
  jumpToId?: string | null;
  clearJump?: () => void;
}) {
  const [filter, setFilter] = useState<ChatFilter>('pending');
  const [page, setPage] = useState(1);
  const [rooms, setRooms] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [activeRoom, setActiveRoom] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [agents, setAgents] = useState<any[]>([]);
  const [transferTo, setTransferTo] = useState('');
  const [closed, setClosed] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [roomsError, setRoomsError] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [clientTyping, setClientTyping] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [unreadRooms, setUnreadRooms] = useState<Set<string>>(new Set());
  const socketRef = useRef<Socket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeRoomRef = useRef<string | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // `silent` refreshes in the background (every socket message, accept/transfer): no skeleton,
  // so the queue doesn't blank out and rows don't vanish under the cursor mid-click.
  const listRequest = useRef(0);
  const loadRooms = useCallback((silent = false) => {
    const request = ++listRequest.current;
    if (!silent) { setLoadingRooms(true); setRoomsError(false); }
    api(`/api/chat/rooms?filter=${filter}&page=${page}&limit=${PAGE_LIMIT}`)
      .then((r) => { if (request !== listRequest.current) return; setRooms(r.rooms); setRoomsError(false); setTotal(r.total ?? r.rooms.length); })
      .catch((e) => {
        if (request !== listRequest.current) return;
        if (silent) reportError('به‌روزرسانی فهرست چت‌ها ناموفق بود', e);
        else setRoomsError(true);
      })
      .finally(() => { if (request === listRequest.current) setLoadingRooms(false); });
  }, [filter, page]);

  useEffect(() => { setPage(1); }, [filter]);
  useEffect(() => { loadRooms(); }, [loadRooms]);
  useEffect(() => { api('/api/chat/agents').then((r) => setAgents(r.agents)).catch((e) => reportError('بارگذاری فهرست کارشناسان ناموفق بود', e)); }, []);

  const openRoom = useCallback(async (room: any) => {
    activeRoomRef.current = room.conversationKey || room.clientId || room.client?._id;
    setMessages([]); setActiveRoom(room); setClosed(room.status === 'closed'); setClientTyping(false); setSendError('');
    const cid = room.conversationKey || room.clientId || room.client?._id;
    setUnreadRooms((prev) => { if (!prev.has(room._id)) return prev; const n = new Set(prev); n.delete(room._id); return n; });
    try {
      const h = await api(`/api/chat/${cid}`);
      if (activeRoomRef.current !== cid) return;
      setMessages(h.messages);
      socketRef.current?.emit('join', cid);
    } catch (e: any) {
      toast.error(e?.message || 'بارگذاری پیام‌های گفتگو ناموفق بود');
    }
  }, []);

  useEffect(() => {
    if (!jumpToId) return;
    const found = rooms.find((r) => r._id === jumpToId);
    if (found) { openRoom(found); clearJump?.(); return; }
    api(`/api/chat/rooms/${jumpToId}`).then((r) => {
      if (r.room) { setFilter(r.room.status === 'pending' ? 'pending' : r.room.status === 'closed' ? 'closed' : 'mine'); void openRoom(r.room); }
    }).catch((e) => reportError('باز کردن گفتگو ناموفق بود', e));
    clearJump?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpToId]);

  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent).detail; if (d === 'chat' || d === 'all') loadRooms(true); };
    window.addEventListener('panel:refresh', h);
    return () => window.removeEventListener('panel:refresh', h);
  }, [loadRooms]);

  useEffect(() => {
    const token = getToken(); if (!token) return;
    const s = io(API, { auth: { token } }); socketRef.current = s;
    s.on('auth:invalidate', handleAuthInvalidate);
    s.on('connect', () => {
      const room = activeRoomRef.current;
      if (room) {
        s.emit('join', room);
        api(`/api/chat/${room}`).then(r => { if (activeRoomRef.current === room) setMessages(r.messages); })
          .catch(e => reportError('بازیابی پیام‌های گفتگو ناموفق بود', e));
      }
      loadRooms(true);
    });
    s.on('message', (msg) => {
      if (msg.room === activeRoomRef.current) setMessages((prev) => [...prev, msg]);
      if (msg.senderRole === 'client') {
        playDing();
        if (msg.room !== activeRoomRef.current) {
          setRooms((prev) => {
            const room = prev.find((r) => (r.conversationKey || r.clientId || r.client?._id) === msg.room);
            if (room) setUnreadRooms((u) => { const n = new Set(u); n.add(room._id); return n; });
            return prev;
          });
        }
      }
      loadRooms(true);
    });
    s.on('chat:closed', ({ room }) => { if (room === activeRoomRef.current) setClosed(true); loadRooms(true); });
    s.on('chat:typing', ({ room, senderRole, typing }) => {
      if (room === activeRoomRef.current && senderRole === 'client') setClientTyping(Boolean(typing));
    });
    return () => { s.disconnect(); };
  }, [loadRooms]);

  useEffect(() => { activeRoomRef.current = activeRoom?.conversationKey || activeRoom?.clientId || activeRoom?.client?._id || null; }, [activeRoom]);
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [messages]);

  function updateText(value: string) {
    setText(value);
    const room = activeRoomRef.current;
    if (!room) return;
    socketRef.current?.emit('chat:typing', { room, typing: Boolean(value.trim()) });
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => socketRef.current?.emit('chat:typing', { room, typing: false }), 1200);
  }

  function send() {
    const body = text.trim();
    const room = activeRoomRef.current;
    if (!body || !activeRoom || !room || closed || sending) return;
    setSending(true);
    setSendError('');
    socketRef.current?.emit('chat:typing', { room, typing: false });
    socketRef.current?.timeout(8000).emit('message', { room, body }, (timeoutError: Error | null, response: any) => {
      setSending(false);
      if (timeoutError || !response?.ok) {
        setSendError(response?.error || 'ارسال پیام تأیید نشد؛ دوباره تلاش کنید.');
        return;
      }
      setText('');
    });
  }

  // Room actions: a rejected request (already taken, session expired, offline) must say so.
  async function roomAction(run: () => Promise<void>, fallback: string) {
    try { await run(); } catch (e: any) { toast.error(e?.message || fallback); loadRooms(true); }
  }
  const acceptChat = () => activeRoom && roomAction(async () => { const r = await api(`/api/chat/rooms/${activeRoom._id}/accept`, { method: 'POST' }); setActiveRoom((current: any) => ({ ...current, ...r.room, assignedTo: me })); loadRooms(true); setFilter('mine'); }, 'پذیرش گفتگو ناموفق بود');
  const closeChat = async () => activeRoom && await confirmAction({ description: 'بستن این گفتگو برای کاربر؟', confirmLabel: 'بستن گفتگو' }) !== null && roomAction(async () => { await api(`/api/chat/rooms/${activeRoom._id}/close`, { method: 'POST' }); }, 'بستن گفتگو ناموفق بود');
  const transferChat = () => activeRoom && transferTo && roomAction(async () => { await api(`/api/chat/rooms/${activeRoom._id}/transfer`, { method: 'POST', json: { toUserId: transferTo } }); setTransferTo(''); loadRooms(true); }, 'واگذاری گفتگو ناموفق بود');

  async function enableNotifications() {
    if (!('Notification' in window)) return;
    setNotificationPermission(await Notification.requestPermission());
  }

  async function uploadAttachment() {
    if (!attachment || !activeRoom || uploading) return;
    setUploading(true);
    setSendError('');
    try {
      const form = new FormData();
      form.append('attachment', attachment);
      await api(`/api/chat/rooms/${activeRoom._id}/attachments`, { method: 'POST', form });
      setAttachment(null);
    } catch (requestError: any) {
      setSendError(requestError.message || 'ارسال پیوست ناموفق بود');
    } finally {
      setUploading(false);
    }
  }

  async function downloadAttachment(message: any) {
    setSendError('');
    try {
      const response = await fetch(`${API}/api/chat/messages/${message._id}/attachment`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!response.ok) throw new Error('پیوست در دسترس نیست یا منقضی شده است');
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = message.attachmentName || 'attachment';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError: any) {
      setSendError(requestError.message);
    }
  }

  const canReply = activeRoom && (activeRoom.assignedTo?._id === me._id || me.role === 'admin');
  const cName = (r: any) => r?.guest?.name || [r?.client?.firstName, r?.client?.lastName].filter(Boolean).join(' ') || 'کاربر';

  const ContactName = ({ room }: { room: any }) => room.guest ? (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <span className="font-semibold text-sm truncate">{room.guest.name}</span>
        <span className="chip py-0.5 px-2 text-[10px]">مهمان سایت</span>
      </div>
      <div className="text-[10px] text-[var(--ink-3)] mt-1 truncate" dir="ltr">{room.guest.email} · {room.guest.mobile}</div>
      {room.guest.matchedClientId && (
        <button type="button" className="link text-[10px] mt-1" onClick={(event) => { event.stopPropagation(); openDrawer(room.guest.matchedClientId); }}>
          ایمیل مطابق مشتری پرتال
        </button>
      )}
    </div>
  ) : <ClientName user={room.client} openDrawer={openDrawer} />;

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-medium">چت‌های <span className="display-i">پشتیبانی</span></h1>
        {notificationPermission !== 'unsupported' && notificationPermission !== 'granted' && (
          <button type="button" className="btn btn-outline btn-sm inline-flex items-center gap-1.5" onClick={enableNotifications}>
            <Bell size={14} /> فعال‌سازی اعلان مهمان
          </button>
        )}
      </div>
      <div className="flex gap-2 mb-6">
        {([['pending', 'در انتظار پذیرش'], ['mine', 'چت‌های من'], ['closed', 'بسته‌شده']] as [ChatFilter, string][]).map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)} aria-pressed={filter === v} className={`chip ${filter === v ? 'status-active' : ''}`}>{l}</button>
        ))}
      </div>
      <div className="grid md:grid-cols-12 gap-6">
        <div className="md:col-span-4 space-y-2">
          {loadingRooms && <ListSkeleton />}
          {!loadingRooms && roomsError && <PanelError message="بارگذاری چت‌ها ناموفق بود." onRetry={() => loadRooms()} />}
          {!loadingRooms && !roomsError && rooms.length === 0 && <EmptyState message="چتی نیست." />}
          {!loadingRooms && rooms.map((r) => (
            <button key={r._id} onClick={() => openRoom(r)} data-active={activeRoom?._id === r._id}
              className={`list-item w-full text-right status-accent-${r.status === 'closed' ? 'denied' : r.status === 'active' ? 'done' : 'pending'}`}>
              <div className="flex items-center justify-between gap-2">
                <ContactName room={r} />
                {unreadRooms.has(r._id) && <span title="پیام جدید" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--status-pending)', display: 'inline-block', flexShrink: 0 }} />}
              </div>
              <div className="eyebrow mt-1 truncate">{r.lastMessage || 'بدون پیام'}</div>
              {r.assignedTo && <div className="eyebrow mt-1">کارشناس: {displayName(r.assignedTo)}</div>}
              <div className="eyebrow mt-1 text-[var(--ink-3)]">{filter === 'pending' ? <QueueWait since={r.createdAt} /> : formatMessageTime(r.lastAt || r.createdAt)}</div>
            </button>
          ))}
          {Math.ceil(total / PAGE_LIMIT) > 1 && (
            <div className="flex items-center justify-center gap-3 pt-3">
              <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>قبلی</button>
              <span className="text-xs text-[var(--ink-3)]">{formatNumber(page)} / {formatNumber(Math.ceil(total / PAGE_LIMIT))}</span>
              <button className="btn btn-ghost btn-sm" disabled={page >= Math.ceil(total / PAGE_LIMIT)} onClick={() => setPage(page + 1)}>بعدی</button>
            </div>
          )}
        </div>
        <div className="md:col-span-8">
          <div className="sheet conversation-pane" aria-label="گفتگوی آنلاین">
            {!activeRoom ? <div className="conversation-empty">یک گفتگو را برای مشاهدهٔ پیام‌ها انتخاب کنید.</div> : <>
              <header className="conversation-header">
                <div className="conversation-identity">
                  <ContactName room={activeRoom} />
                  <div className="conversation-meta">
                    <span className="conversation-state" style={{ color: closed ? 'var(--ink-3)' : activeRoom.status === 'pending' ? 'var(--status-pending)' : 'var(--status-done)' }}>{closed ? 'بسته‌شده' : activeRoom.status === 'pending' ? 'در انتظار پذیرش' : 'گفتگوی فعال'}</span>
                    {activeRoom.assignedTo && <span>کارشناس: {displayName(activeRoom.assignedTo)}</span>}
                  </div>
                </div>
                {activeRoom.status === 'pending' && <button className="btn btn-primary btn-sm" onClick={acceptChat}>پذیرش گفتگو</button>}
              </header>
              {!closed && canReply && <ConversationTools>
                <label className="field"><span className="field-label">واگذاری به کارشناس</span>
                  <select className="field-input" value={transferTo} onChange={e => setTransferTo(e.target.value)}>
                    <option value="">انتخاب کارشناس…</option>
                    {agents.filter(a => a._id !== me._id).map(a => <option key={a._id} value={a._id}>{displayName(a)}</option>)}
                  </select>
                </label>
                <button className="btn btn-outline btn-sm" onClick={transferChat} disabled={!transferTo}>واگذاری</button>
                <button className="btn btn-ghost btn-sm text-[var(--danger)]" onClick={closeChat}>بستن گفتگو</button>
              </ConversationTools>}
              <div ref={scrollRef} className="conversation-scroll" role="log" aria-label="پیام‌های گفتگو" aria-live="polite" aria-relevant="additions text">
                <div className="conversation-thread">
                  {messages.length === 0 && <div className="conversation-empty"><p>هنوز پیامی در این گفتگو نیست.</p><p>پس از پذیرش گفتگو، می‌توانید پاسخ دهید.</p></div>}
                  {messages.map(m => m.senderRole === 'system'
                    ? <p key={m._id} className="text-center text-xs text-[var(--ink-3)] py-2">{m.body}</p>
                    : <ConversationMessage key={m._id} sender={m.senderRole === 'client' ? cName(activeRoom) : 'پشتیبانی'} outgoing={m.senderRole !== 'client'} time={m.createdAt}>
                        {m.attachment ? <button type="button" className="flex items-center gap-2 text-start min-h-11" onClick={() => downloadAttachment(m)}>
                          <FileText size={18} className="shrink-0" aria-hidden />
                          <span className="min-w-0"><span className="block break-all">{m.attachmentName || 'پیوست'}</span><span className="block text-xs text-[var(--ink-3)]">دریافت فایل{m.attachmentSize ? ` · ${formatNumber(Math.ceil(m.attachmentSize / 1024))} KB` : ''}</span></span>
                        </button> : m.body}
                      </ConversationMessage>)}
                </div>
              </div>
              {clientTyping && <p className="text-xs text-[var(--ink-3)] px-6 pb-2" role="status">{cName(activeRoom)} در حال نوشتن است…</p>}
              {sendError && <p className="conversation-inline-error" role="alert">{sendError}</p>}
              {closed ? <p className="conversation-notice">این گفتگو بسته شده است.</p>
                : !canReply ? <p className="conversation-notice">{activeRoom.assignedTo ? 'این گفتگو به کارشناس دیگری واگذار شده است؛ فقط امکان مشاهده دارید.' : 'برای پاسخ، ابتدا گفتگو را پذیرش کنید.'}</p>
                : <ConversationComposer value={text} onChange={updateText} onSend={send} busy={sending}
                    label="متن پاسخ گفتگو" placeholder="پاسخ خود را بنویسید…"
                    onFile={setAttachment} accept="image/png,image/jpeg,image/webp,application/pdf"
                    attachment={attachment ? { name: attachment.name, remove: () => setAttachment(null), upload: uploadAttachment, uploading } : undefined}
                  />}
            </>}
          </div>
        </div>
      </div>
    </div>
  );
}
