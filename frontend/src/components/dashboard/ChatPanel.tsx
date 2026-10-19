'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { Bell, FileText, Paperclip, X } from 'lucide-react';
import { api, API, getToken, handleAuthInvalidate } from '@/lib/api';
import { Avatar } from '@/components/Avatar';
import { formatMessageTime } from '@/lib/time';
import { playDing } from '@/lib/notify';
import { ClientName } from './ClientName';
import { formatNumber } from '@/lib/format';
import { reportError, toast } from '@/lib/toast';
import { EmptyState, ListSkeleton, PanelError } from './EmptyState';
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
  const loadRooms = useCallback((silent = false) => {
    if (!silent) { setLoadingRooms(true); setRoomsError(false); }
    api(`/api/chat/rooms?filter=${filter}&page=${page}&limit=${PAGE_LIMIT}`)
      .then((r) => { setRooms(r.rooms); setTotal(r.total ?? r.rooms.length); })
      .catch((e) => {
        if (silent) reportError('به‌روزرسانی فهرست چت‌ها ناموفق بود', e);
        else setRoomsError(true);
      })
      .finally(() => setLoadingRooms(false));
  }, [filter, page]);

  useEffect(() => { setPage(1); }, [filter]);
  useEffect(() => { loadRooms(); setActiveRoom(null); setMessages([]); setClosed(false); }, [filter, page, loadRooms]);
  useEffect(() => { api('/api/chat/agents').then((r) => setAgents(r.agents)).catch((e) => reportError('بارگذاری فهرست کارشناسان ناموفق بود', e)); }, []);

  const openRoom = useCallback(async (room: any) => {
    setActiveRoom(room); setClosed(room.status === 'closed'); setClientTyping(false); setSendError('');
    const cid = room.conversationKey || room.clientId || room.client?._id;
    setUnreadRooms((prev) => { if (!prev.has(room._id)) return prev; const n = new Set(prev); n.delete(room._id); return n; });
    try {
      const h = await api(`/api/chat/${cid}`);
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
    api(`/api/chat/rooms?filter=mine&page=1&limit=500`).then((r) => {
      const match = r.rooms.find((rm: any) => rm._id === jumpToId);
      if (match) { setFilter('mine'); openRoom(match); }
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
  const acceptChat = () => activeRoom && roomAction(async () => { await api(`/api/chat/rooms/${activeRoom._id}/accept`, { method: 'POST' }); loadRooms(true); setFilter('mine'); }, 'پذیرش گفتگو ناموفق بود');
  const closeChat = () => activeRoom && confirm('بستن گفتگو؟') && roomAction(async () => { await api(`/api/chat/rooms/${activeRoom._id}/close`, { method: 'POST' }); }, 'بستن گفتگو ناموفق بود');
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
              <div className="eyebrow mt-1 text-[var(--ink-3)]">{formatMessageTime(r.lastAt || r.createdAt)}</div>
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
          <div className="sheet flex flex-col h-[65vh]">
            {!activeRoom ? (
              <div className="flex-1 flex items-center justify-center text-sm text-[var(--ink-3)]">انتخاب کنید.</div>
            ) : (
              <>
                <div className="p-4 border-b border-[var(--line)] flex items-center justify-between">
                  <ContactName room={activeRoom} />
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
                          {m.attachment ? (
                            <button type="button" className="flex items-center gap-2 text-right" onClick={() => downloadAttachment(m)}>
                              <FileText size={17} className="shrink-0" />
                              <span className="min-w-0"><span className="block truncate max-w-[260px]">{m.attachmentName || 'پیوست'}</span><span className="block text-[10px] opacity-70">{m.attachmentSize ? `${Math.ceil(m.attachmentSize / 1024)} KB` : 'دریافت فایل'}</span></span>
                            </button>
                          ) : m.body}<span className="msg-time">{formatMessageTime(m.createdAt)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="border-t border-[var(--line)] p-4">
                  {clientTyping && <div className="text-[11px] text-[var(--ink-3)] mb-2 animate-pulse">{cName(activeRoom)} در حال نوشتن است…</div>}
                  {sendError && <div className="text-xs text-[var(--status-denied)] mb-2" role="alert">{sendError}</div>}
                  {closed ? <div className="text-center text-sm text-[var(--ink-3)] py-2">بسته شده.</div>
                   : !canReply ? <div className="text-center text-sm text-[var(--ink-3)] py-2">{activeRoom.assignedTo ? 'اختصاص به کارشناس دیگر (فقط خواندنی).' : 'برای پاسخ، ابتدا چت را پذیرش کنید.'}</div>
                   : (
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <textarea className="field-input flex-1" style={{ minHeight: 42, maxHeight: 120, resize: 'none' }} rows={1}
                          placeholder="پاسخ…" value={text} onChange={(e) => updateText(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                        <button className="btn btn-primary btn-sm" onClick={send} disabled={!text.trim() || sending}>{sending ? 'در حال ارسال…' : 'ارسال'}</button>
                        <label className="btn btn-outline btn-icon cursor-pointer" title="تصویر یا PDF تا ۵ مگابایت" aria-label="انتخاب پیوست">
                          <Paperclip size={16} />
                          <input type="file" className="hidden" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(e) => setAttachment(e.target.files?.[0] || null)} />
                        </label>
                      </div>
                      {attachment && <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] p-2 text-xs"><span className="truncate" dir="ltr">{attachment.name}</span><div className="flex gap-1"><button className="btn btn-ghost btn-sm btn-icon" onClick={() => setAttachment(null)} aria-label="حذف پیوست"><X size={14} /></button><button className="btn btn-primary btn-sm" disabled={uploading} onClick={uploadAttachment}>{uploading ? 'ارسال…' : 'ارسال فایل'}</button></div></div>}
                      <div className="flex gap-2">
                        <select className="field-input flex-1" value={transferTo} onChange={(e) => setTransferTo(e.target.value)}>
                          <option value="">واگذاری به…</option>
                          {agents.filter((a) => a._id !== me._id).map((a) => <option key={a._id} value={a._id}>{displayName(a)}</option>)}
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
