'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, BellRing, MessageSquare, Pencil, Reply, Search, Send, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useSocket } from '@/lib/socket-context';
import { formatMessageTime } from '@/lib/time';
import { playDing } from '@/lib/notify';
import { Avatar } from '@/components/Avatar';
import { displayName } from '@/lib/staff';
import type { StaffChatShare } from '@/lib/staffChatShare';

type Props = {
  me: any;
  onUnreadChange: () => void;
  sharedContext: StaffChatShare | null;
  clearSharedContext: () => void;
};

export function StaffChatPanel({ me, onUnreadChange, sharedContext, clearSharedContext }: Props) {
  const { socket, offline } = useSocket();
  const [rooms, setRooms] = useState<any[]>([]);
  const [activeRoom, setActiveRoom] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [replyingTo, setReplyingTo] = useState<any>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [agents, setAgents] = useState<any[]>([]);
  const [onlineStaff, setOnlineStaff] = useState<any[]>([]);
  const [typingUsers, setTypingUsers] = useState<Map<string, any>>(new Map());
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const myId = me._id || me.id;
  const loadRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const response = await api('/api/staff-chat/rooms');
      setRooms(response.rooms || []);
      return response.rooms || [];
    } catch (requestError: any) {
      setError(requestError.message || 'خطا در بارگذاری اتاق‌های گفتگو');
      return [];
    } finally { setLoadingRooms(false); }
  }, []);

  const markRead = useCallback(async (roomId: string) => {
    await api(`/api/staff-chat/rooms/${roomId}/read`, { method: 'POST' }).catch(() => {});
    setRooms((current) => current.map((room) => room._id === roomId ? { ...room, unread: 0 } : room));
    onUnreadChange();
  }, [onUnreadChange]);

  const openRoom = useCallback(async (room: any) => {
    if (activeRoomIdRef.current && activeRoomIdRef.current !== room._id) {
      socket?.emit('staff-chat:leave', activeRoomIdRef.current);
    }
    setActiveRoom(room);
    activeRoomIdRef.current = room._id;
    setLoadingMessages(true);
    setError('');
    try {
      const response = await api(`/api/staff-chat/rooms/${room._id}/messages?limit=100`);
      setMessages(response.messages || []);
      await markRead(room._id);
      socket?.emit('staff-chat:join', room._id);
    } catch (requestError: any) {
      setError(requestError.message || 'خطا در بارگذاری پیام‌ها');
    } finally { setLoadingMessages(false); }
  }, [markRead, socket]);

  useEffect(() => {
    if (typeof Notification === 'undefined') setNotificationPermission('unsupported');
    else setNotificationPermission(Notification.permission);
    api('/api/chat/agents').then((response) => setAgents(response.agents || [])).catch(() => {});
    loadRooms().then((loadedRooms) => { if (loadedRooms[0]) openRoom(loadedRooms[0]); });
  }, [loadRooms, openRoom]);

  useEffect(() => {
    if (!socket) return;
    const onMessage = (message: any) => {
      if (message.roomId === activeRoomIdRef.current) {
        setMessages((current) => current.some((item) => item._id === message._id) ? current : [...current, message]);
        markRead(message.roomId);
      }
      if (message.senderId !== myId && document.hidden) {
        playDing();
        if (Notification.permission === 'granted') {
          new Notification(displayName(message.sender), { body: message.body.slice(0, 140), tag: message._id });
        }
      }
      loadRooms(); onUnreadChange();
    };
    const onEdited = (message: any) => {
      setMessages((current) => current.map((item) => item._id === message._id ? message : item));
      setSearchResults((current) => current.map((item) => item._id === message._id ? message : item));
    };
    const onUnread = (event: any) => {
      if (event.senderId === myId) return;
      loadRooms(); onUnreadChange();
    };
    const onPresence = (users: any[]) => setOnlineStaff(users || []);
    const onTyping = ({ roomId, user, typing }: any) => {
      if (roomId !== activeRoomIdRef.current || (user._id || user.id) === myId) return;
      setTypingUsers((current) => {
        const next = new Map(current);
        if (typing) next.set(user._id || user.id, user); else next.delete(user._id || user.id);
        return next;
      });
    };
    socket.on('staff-chat:message', onMessage);
    socket.on('staff-chat:message-edited', onEdited);
    socket.on('staff-chat:unread', onUnread);
    socket.on('staff-chat:presence', onPresence);
    socket.on('staff-chat:typing', onTyping);
    return () => {
      socket.off('staff-chat:message', onMessage);
      socket.off('staff-chat:message-edited', onEdited);
      socket.off('staff-chat:unread', onUnread);
      socket.off('staff-chat:presence', onPresence);
      socket.off('staff-chat:typing', onTyping);
      if (activeRoomIdRef.current) socket.emit('staff-chat:leave', activeRoomIdRef.current);
    };
  }, [socket, myId, loadRooms, markRead, onUnreadChange]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [messages]);

  useEffect(() => {
    if (!activeRoom || !socket) return;
    socket.emit('staff-chat:typing', { roomId: activeRoom._id, typing: Boolean(text.trim()) });
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => socket.emit('staff-chat:typing', { roomId: activeRoom._id, typing: false }), 1200);
    return () => { if (typingTimerRef.current) clearTimeout(typingTimerRef.current); };
  }, [text, activeRoom, socket]);

  async function send() {
    const body = text.trim();
    if ((!body && !sharedContext) || !activeRoom || sending) return;
    setSending(true); setError('');
    try {
      const response = await api(`/api/staff-chat/rooms/${activeRoom._id}/messages`, {
        method: 'POST',
        json: {
          body,
          replyToId: replyingTo?._id || null,
          contextType: sharedContext?.type || null,
          contextId: sharedContext?.id || null,
        },
      });
      setMessages((current) => current.some((item) => item._id === response.message._id) ? current : [...current, response.message]);
      setText(''); setReplyingTo(null); clearSharedContext();
      socket?.emit('staff-chat:typing', { roomId: activeRoom._id, typing: false });
    } catch (requestError: any) { setError(requestError.message || 'خطا در ارسال پیام'); }
    finally { setSending(false); }
  }

  async function saveEdit(messageId: string) {
    const body = editText.trim();
    if (!body || !activeRoom) return;
    try {
      const response = await api(`/api/staff-chat/rooms/${activeRoom._id}/messages/${messageId}`, {
        method: 'PATCH', json: { body },
      });
      setMessages((current) => current.map((item) => item._id === messageId ? response.message : item));
      setEditingId(null); setEditText('');
    } catch (requestError: any) { setError(requestError.message || 'خطا در ویرایش پیام'); }
  }

  async function runSearch(event: React.FormEvent) {
    event.preventDefault();
    if (!activeRoom || search.trim().length < 2) return;
    setSearching(true);
    try {
      const response = await api(`/api/staff-chat/rooms/${activeRoom._id}/search?q=${encodeURIComponent(search.trim())}`);
      setSearchResults(response.messages || []);
    } catch (requestError: any) { setError(requestError.message || 'خطا در جستجو'); }
    finally { setSearching(false); }
  }

  function insertMention(username: string) {
    setText((current) => current.replace(/@[؀-ۿ‌‏a-zA-Z0-9._-]*$/, `@${username} `));
  }

  async function enableNotifications() {
    if (typeof Notification === 'undefined') return;
    setNotificationPermission(await Notification.requestPermission());
  }

  const mentionQuery = text.match(/@([؀-ۿ‌‏a-zA-Z0-9._-]*)$/)?.[1]?.toLowerCase();
  const mentionSuggestions = mentionQuery === undefined ? [] : agents
    .filter((agent) => agent.username && agent._id !== myId && agent.username.toLowerCase().includes(mentionQuery))
    .slice(0, 6);
  const typingNames = [...typingUsers.values()].map(displayName);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-medium">گفتگوی <span className="display-i">داخلی کارکنان</span></h1>
          <p className="text-sm text-[var(--ink-3)] mt-2">فضای داخلی کارکنان؛ رمز، OTP و مدارک هویتی غیرضروری را ارسال نکنید.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {notificationPermission === 'default' && (
            <button type="button" className="btn btn-outline btn-sm" onClick={enableNotifications}><Bell size={15} /> فعال‌سازی اعلان مرورگر</button>
          )}
          {notificationPermission === 'granted' && <span className="chip status-done"><BellRing size={14} /> اعلان فعال</span>}
          <span className={`chip ${offline ? 'status-denied' : 'status-done'}`}>{offline ? 'ارتباط قطع' : `${onlineStaff.length} نفر آنلاین`}</span>
        </div>
      </div>
      {error && <div className="alert mb-4" role="alert">{error}</div>}

      <div className="grid md:grid-cols-12 gap-5">
        <aside className={`${activeRoom ? 'hidden md:block' : 'block'} md:col-span-4 xl:col-span-3`}>
          <div className="eyebrow mb-3">اتاق‌ها</div>
          {loadingRooms && <div className="sheet sheet-pad text-sm text-[var(--ink-3)]">در حال بارگذاری…</div>}
          <div className="space-y-2">
            {rooms.map((room) => (
              <button key={room._id} type="button" className="list-item w-full text-right" data-active={activeRoom?._id === room._id} onClick={() => openRoom(room)}>
                <div className="flex items-center justify-between gap-3"><span className="font-semibold text-sm">{room.name}</span>{room.unread > 0 && <span className="chip status-pending !px-2 !py-1">{room.unread > 99 ? '۹۹+' : room.unread}</span>}</div>
                <div className="text-xs text-[var(--ink-3)] mt-2 truncate">{room.lastMessage?.body || 'هنوز پیامی ارسال نشده است.'}</div>
              </button>
            ))}
          </div>
        </aside>

        <section className={`${activeRoom ? 'block' : 'hidden md:block'} md:col-span-8 xl:col-span-9`}>
          <div className="sheet flex flex-col h-[70vh] min-h-[540px] overflow-hidden">
            {!activeRoom ? <div className="flex-1 flex items-center justify-center text-sm text-[var(--ink-3)]"><MessageSquare size={24} className="ml-2" /> یک اتاق را انتخاب کنید.</div> : <>
              <header className="p-3 sm:p-4 border-b border-[var(--line)] flex items-center gap-3">
                <button type="button" className="btn btn-ghost btn-icon md:hidden" onClick={() => { socket?.emit('staff-chat:leave', activeRoom._id); activeRoomIdRef.current = null; setActiveRoom(null); }} aria-label="بازگشت"><ArrowRight size={18} /></button>
                <div className="min-w-0 flex-1"><h2 className="font-semibold truncate">{activeRoom.name}</h2><div className="eyebrow mt-1">{onlineStaff.length} نفر آنلاین</div></div>
                <button type="button" className="btn btn-ghost btn-icon" onClick={() => setSearchOpen((value) => !value)} aria-label="جستجو"><Search size={18} /></button>
              </header>

              {searchOpen && <form onSubmit={runSearch} className="p-3 border-b border-[var(--line)]">
                <div className="flex gap-2"><input className="field-input flex-1" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="جستجو در پیام‌ها…" /><button className="btn btn-primary btn-sm" disabled={search.trim().length < 2 || searching}>{searching ? '…' : 'جستجو'}</button><button type="button" className="btn btn-ghost btn-icon" onClick={() => { setSearchOpen(false); setSearchResults([]); }}><X size={16} /></button></div>
                {searchResults.length > 0 && <div className="mt-3 max-h-48 overflow-y-auto space-y-2">{searchResults.map((item) => <button key={item._id} type="button" className="list-item w-full text-right" onClick={() => { setSearchOpen(false); setSearchResults([]); setReplyingTo(item); }}><div className="text-xs font-semibold">{displayName(item.sender)}</div><div className="text-xs text-[var(--ink-3)] truncate mt-1">{item.body}</div></button>)}</div>}
              </form>}

              <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6" aria-live="polite">
                {loadingMessages && <p className="text-sm text-center text-[var(--ink-3)]">در حال بارگذاری…</p>}
                {!loadingMessages && messages.length === 0 && <div className="h-full flex items-center justify-center text-sm text-[var(--ink-3)]">اولین پیام را ارسال کنید.</div>}
                {messages.map((message) => {
                  const mine = (message.sender?._id || message.sender?.id || message.senderId) === myId;
                  return <div key={message._id} className={`chat-row group ${mine ? 'mine' : 'theirs'}`}>
                    {!mine && <Avatar name={displayName(message.sender)} size={28} />}
                    <div className={`bubble ${mine ? 'bubble-me' : 'bubble-them'} max-w-[88%]`}>
                      {!mine && <div className="text-[11px] font-semibold text-[var(--accent-ink)] mb-1">{displayName(message.sender)} {onlineStaff.some((user) => (user._id || user.id) === (message.sender?._id || message.sender?.id)) && <span title="آنلاین" className="inline-block w-2 h-2 rounded-full bg-[var(--success)]" />}</div>}
                      {message.replyTo && <div className="mb-2 p-2 rounded border border-[var(--line-strong)] bg-[var(--surface-2)] text-xs"><b className="text-[var(--accent-ink)]">{displayName(message.replyTo.sender)}</b><div className="truncate mt-1">{message.replyTo.body}</div></div>}
                      {editingId === message._id ? <div className="space-y-2"><textarea className="field-input" rows={2} value={editText} onChange={(event) => setEditText(event.target.value)} autoFocus /><div className="flex gap-2"><button className="btn btn-primary btn-sm" onClick={() => saveEdit(message._id)}>ذخیره</button><button className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>انصراف</button></div></div> : <><div className="whitespace-pre-wrap break-words">{message.body}</div><SharedContextCard message={message} /></>}
                      <span className="msg-time">{formatMessageTime(message.createdAt)}{message.editedAt ? ' · ویرایش‌شده' : ''}</span>
                      {editingId !== message._id && <div className="flex gap-1 mt-2"><button type="button" className="text-[11px] text-[var(--ink-3)] hover:text-[var(--accent-ink)]" onClick={() => setReplyingTo(message)}><Reply size={12} className="inline ml-1" />پاسخ</button>{mine && <button type="button" className="text-[11px] text-[var(--ink-3)] hover:text-[var(--accent-ink)]" onClick={() => { setEditingId(message._id); setEditText(message.body); }}><Pencil size={12} className="inline ml-1" />ویرایش</button>}</div>}
                    </div>
                  </div>;
                })}
              </div>

              <div className="border-t border-[var(--line)] p-3 sm:p-4 relative">
                {replyingTo && <div className="mb-2 p-2 rounded bg-[var(--surface-2)] border border-[var(--line-strong)] text-xs flex items-center gap-2"><div className="flex-1 min-w-0"><b className="text-[var(--accent-ink)]">پاسخ به {displayName(replyingTo.sender)}</b><div className="truncate mt-1 text-[var(--ink-3)]">{replyingTo.body}</div></div><button type="button" className="btn btn-ghost btn-icon" onClick={() => setReplyingTo(null)}><X size={14} /></button></div>}
                {sharedContext && <div className="mb-2 p-2 rounded bg-[var(--surface-2)] text-xs flex items-center gap-2"><div className="flex-1"><b>اشتراک در گفتگو</b><div className="text-[var(--ink-3)] mt-1">{sharedContext.label}</div></div><button type="button" className="btn btn-ghost btn-icon" onClick={clearSharedContext}><X size={14} /></button></div>}
                {mentionSuggestions.length > 0 && <div className="absolute bottom-full right-3 left-3 sm:left-auto sm:w-72 sheet p-2 shadow-xl z-10">{mentionSuggestions.map((agent) => <button key={agent._id} type="button" className="list-item w-full text-right text-sm" onClick={() => insertMention(agent.username)}>@{agent.username}</button>)}</div>}
                <div className="flex items-end gap-2"><textarea className="field-input flex-1" style={{ minHeight: 46, maxHeight: 120, resize: 'none' }} rows={1} maxLength={4000} placeholder="پیام داخلی… برای اشاره @نام‌کاربری" value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(); } }} /><button type="button" className="btn btn-primary btn-icon" disabled={(!text.trim() && !sharedContext) || sending} onClick={send} aria-label="ارسال"><Send size={18} /></button></div>
                <div className="text-[11px] text-[var(--ink-3)] mt-2 min-h-4">{typingNames.length ? `${typingNames.join('، ')} در حال نوشتن…` : 'Enter برای ارسال · Shift+Enter برای خط جدید'}</div>
              </div>
            </>}
          </div>
        </section>
      </div>
    </div>
  );
}

function SharedContextCard({ message }: { message: any }) {
  const context = message.contextSnapshot;
  if (!message.contextType || !context) return null;
  const customerName = (user: any) => [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'کاربر';
  const config: Record<string, { title: string; detail: string; href: string }> = {
    customer: { title: `مشتری: ${customerName(context)}`, detail: context.email || context.mobile || '—', href: `/dashboard/customer/${context.id}` },
    ticket: { title: `تیکت: ${context.subject}`, detail: `${customerName(context.client)} · ${context.status}`, href: `/dashboard?tab=tickets&ticketId=${context.id}` },
    task: { title: `یادداشت: ${context.title}`, detail: `${customerName(context.customer)} · ${context.status}`, href: `/dashboard?tab=internal_notes&taskId=${context.id}` },
    account_request: { title: `درخواست حساب: ${context.accountType}`, detail: `${customerName(context.user)} · ${context.status}`, href: `/dashboard/customer/${context.userId}` },
  };
  const item = config[message.contextType];
  if (!item) return null;
  return <a href={item.href} className="block mt-3 p-3 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--accent)]"><div className="font-semibold text-xs">{item.title}</div><div className="text-[11px] text-[var(--ink-3)] mt-1">{item.detail}</div><div className="text-[11px] text-[var(--accent-ink)] mt-2">باز کردن رکورد ←</div></a>;
}
