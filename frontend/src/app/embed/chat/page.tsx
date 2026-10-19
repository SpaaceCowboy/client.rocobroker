'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { FileText, MessageCircle, Paperclip, Send, Wifi, WifiOff, X } from 'lucide-react';
import { API } from '@/lib/api';
import { formatMessageTime } from '@/lib/time';

const STORAGE_KEY = 'roco_guest_chat_token';

async function guestApi(path: string, options: RequestInit & { token?: string; json?: unknown } = {}) {
  const headers: Record<string, string> = { ...(options.headers as Record<string, string>) };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  let body = options.body;
  if (options.json) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.json);
  }
  const response = await fetch(`${API}${path}`, { ...options, headers, body });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'خطا در ارتباط با سرور');
  return data;
}

export default function EmbeddedGuestChatPage() {
  const [token, setToken] = useState('');
  const [room, setRoom] = useState<any>(null);
  const [guest, setGuest] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [closed, setClosed] = useState(false);
  const [connected, setConnected] = useState(false);
  const [onlineStaff, setOnlineStaff] = useState(0);
  const [queueAhead, setQueueAhead] = useState(0);
  const [supportTyping, setSupportTyping] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [form, setForm] = useState({ name: '', email: '', mobile: '', website: '' });
  const socketRef = useRef<Socket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const visibleRef = useRef(false);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    window.parent.postMessage({ type: 'roco-chat:ready' }, '*');
    const onParentMessage = (event: MessageEvent) => {
      if (event.data?.type === 'roco-chat:visibility') visibleRef.current = Boolean(event.data.visible);
    };
    window.addEventListener('message', onParentMessage);
    return () => window.removeEventListener('message', onParentMessage);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) { setLoading(false); return; }
    guestApi('/api/chat/guest/session', { token: saved })
      .then(async (response) => {
        if (!response.room) throw new Error('گفتگوی فعالی وجود ندارد');
        setToken(saved);
        setGuest(response.guest);
        setRoom(response.room);
        setClosed(response.room.status === 'closed');
        setQueueAhead(response.queueAhead || 0);
        const history = await guestApi(`/api/chat/guest/rooms/${response.room._id}/messages`, { token: saved });
        setMessages(history.messages || []);
      })
      .catch(() => localStorage.removeItem(STORAGE_KEY))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!token || !room) return;
    const socket = io(API, { auth: { token } });
    socketRef.current = socket;
    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join', room.conversationKey);
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));
    socket.on('message', (message) => {
      setMessages((current) => current.some((item) => item._id === message._id) ? current : [...current, message]);
      if (!visibleRef.current && !['client', 'system'].includes(message.senderRole)) {
        window.parent.postMessage({ type: 'roco-chat:unread', count: 1 }, '*');
      }
    });
    socket.on('chat:denied', ({ message }) => setError(message));
    socket.on('chat:closed', () => setClosed(true));
    socket.on('chat:room-status', ({ status }) => {
      setRoom((current: any) => current ? { ...current, status } : current);
      if (status === 'active') setQueueAhead(0);
    });
    socket.on('chat:availability', ({ onlineStaff }) => setOnlineStaff(Number(onlineStaff) || 0));
    socket.on('chat:typing', ({ senderRole, typing }) => {
      if (senderRole !== 'client') setSupportTyping(Boolean(typing));
    });
    return () => { socket.disconnect(); };
  }, [token, room?._id]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  async function start(event: FormEvent) {
    event.preventDefault();
    setStarting(true);
    setError('');
    try {
      const response = await guestApi('/api/chat/guest/start', {
        method: 'POST',
        json: { ...form, mobile: `+98 ${form.mobile}`, startedAt },
      });
      localStorage.setItem(STORAGE_KEY, response.token);
      setToken(response.token);
      setGuest(response.guest);
      setRoom(response.room);
      setQueueAhead(response.queueAhead || 0);
    } catch (requestError: any) {
      setError(requestError.message);
      setStartedAt(Date.now());
    } finally {
      setStarting(false);
    }
  }

  function updateText(value: string) {
    setText(value);
    if (!room || !connected) return;
    socketRef.current?.emit('chat:typing', { room: room.conversationKey, typing: Boolean(value.trim()) });
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socketRef.current?.emit('chat:typing', { room: room.conversationKey, typing: false });
    }, 1200);
  }

  function send() {
    const body = text.trim();
    if (!body || !connected || closed || !room || sending) return;
    setError('');
    setSending(true);
    socketRef.current?.emit('chat:typing', { room: room.conversationKey, typing: false });
    socketRef.current?.timeout(8000).emit('message', { room: room.conversationKey, body }, (timeoutError: Error | null, response: any) => {
      setSending(false);
      if (timeoutError || !response?.ok) {
        setError(response?.error || 'ارسال پیام تأیید نشد؛ دوباره تلاش کنید.');
        return;
      }
      setText('');
    });
  }

  async function endConversation() {
    if (!room) return;
    setError('');
    try {
      await guestApi(`/api/chat/guest/rooms/${room._id}/close`, { method: 'POST', token });
      setClosed(true);
      setConfirmEnd(false);
    } catch (requestError: any) {
      setError(requestError.message);
    }
  }

  async function uploadAttachment() {
    if (!attachment || !room || uploading) return;
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('attachment', attachment);
      await guestApi(`/api/chat/guest/rooms/${room._id}/attachments`, {
        method: 'POST', token, body: formData,
      });
      setAttachment(null);
    } catch (requestError: any) {
      setError(requestError.message);
    } finally {
      setUploading(false);
    }
  }

  async function downloadAttachment(message: any) {
    setError('');
    try {
      const response = await fetch(`${API}/api/chat/guest/messages/${message._id}/attachment`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('پیوست در دسترس نیست یا منقضی شده است');
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = message.attachmentName || 'attachment';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError: any) {
      setError(requestError.message);
    }
  }

  function newConversation() {
    socketRef.current?.disconnect();
    localStorage.removeItem(STORAGE_KEY);
    setToken('');
    setRoom(null);
    setGuest(null);
    setMessages([]);
    setClosed(false);
    setQueueAhead(0);
    setSupportTyping(false);
    setError('');
    setStartedAt(Date.now());
  }

  if (loading) return <main id="portal-content" tabIndex={-1} className="min-h-screen grid place-items-center text-sm text-[var(--ink-3)]">در حال بازیابی گفتگو…</main>;

  return (
    <main id="portal-content" tabIndex={-1} className="min-h-screen p-3 sm:p-4 bg-[var(--bg)]">
      <div className="sheet h-[calc(100vh-24px)] sm:h-[calc(100vh-32px)] flex flex-col overflow-hidden">
        <header className="p-4 border-b border-[var(--line)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] grid place-items-center shrink-0"><MessageCircle size={19} /></span>
            <div className="min-w-0">
              <h1 className="font-semibold">پشتیبانی آنلاین روکو</h1>
              <p className="text-xs text-[var(--ink-3)] mt-0.5">{guest ? `${guest.name} · ` : ''}پاسخ‌گویی بر اساس صف</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {room && <span className={`chip text-[10px] ${connected ? 'status-done' : 'status-pending'}`}>{connected ? <Wifi size={11} /> : <WifiOff size={11} />}{connected ? 'متصل' : 'اتصال مجدد'}</span>}
            <button type="button" className="btn btn-ghost btn-icon" aria-label="بستن پنجره گفتگو" onClick={() => window.parent.postMessage({ type: 'roco-chat:close' }, '*')}><X size={17} /></button>
          </div>
        </header>

        {!room ? (
          <form onSubmit={start} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold">شروع گفتگوی جدید</h2>
              <p className="text-xs text-[var(--ink-3)] leading-6 mt-1">برای پاسخ‌گویی و پیگیری گفتگو، اطلاعات تماس خود را وارد کنید.</p>
            </div>
            <label className="field"><span className="field-label">نام و نام خانوادگی</span><input required autoComplete="name" className="field-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="field"><span className="field-label">ایمیل</span><input required type="email" autoComplete="email" dir="ltr" className="field-input text-left" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label className="field">
              <span className="field-label">شماره موبایل</span>
              <span className="flex items-stretch" dir="ltr">
                <span className="inline-flex items-center px-3 rounded-l-[10px] border border-r-0 border-[var(--line)] bg-[var(--surface)] text-sm font-semibold text-[var(--ink-2)] select-none">+98</span>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  pattern="9[0-9]{9}"
                  maxLength={10}
                  placeholder="9123456789"
                  className="field-input text-left rounded-l-none"
                  value={form.mobile}
                  onChange={(e) => {
                    let digits = e.target.value.replace(/\D/g, '');
                    if (digits.startsWith('98')) digits = digits.slice(2);
                    if (digits.startsWith('0')) digits = digits.slice(1);
                    setForm({ ...form, mobile: digits.slice(0, 10) });
                  }}
                />
              </span>
            </label>
            <label className="sr-only" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></label>
            <p className="text-[11px] text-[var(--ink-3)] leading-6">با شروع گفتگو موافقت می‌کنید که اطلاعات فوق برای پاسخ‌گویی پشتیبانی و نگهداری سابقه گفتگو ذخیره شود. رمز عبور یا کد تأیید ارسال نکنید.</p>
            {error && <div className="alert" role="alert">{error}</div>}
            <button className="btn btn-primary w-full" disabled={starting}>{starting ? 'در حال ایجاد گفتگو…' : 'شروع گفتگو'}</button>
          </form>
        ) : (
          <>
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-2">
              <div className="text-center text-[11px] text-[var(--ink-3)] pb-2">
                {room.status === 'active'
                  ? 'کارشناس پشتیبانی گفتگو را پذیرفته است.'
                  : onlineStaff > 0
                    ? queueAhead > 0 ? `${queueAhead} گفتگو پیش از شما در صف است.` : 'گفتگوی شما در صف پذیرش قرار دارد.'
                    : 'پیام شما ثبت می‌شود؛ همکاران پس از آنلاین‌شدن پاسخ می‌دهند.'}
              </div>
              {messages.length === 0 && <div className="text-center text-xs text-[var(--ink-3)] py-10">پیام خود را ارسال کنید؛ همکاران پشتیبانی به‌ترتیب صف پاسخ می‌دهند.</div>}
              {messages.map((message) => message.senderRole === 'system' ? (
                <div key={message._id} className="text-center text-xs text-[var(--ink-3)] py-2">— {message.body} —</div>
              ) : (
                <div key={message._id} className={`chat-row ${message.senderRole === 'client' ? 'mine' : 'theirs'}`}>
                  <div className={`bubble ${message.senderRole === 'client' ? 'bubble-me' : 'bubble-them'}`}>
                    {message.attachment ? (
                      <button type="button" className="flex items-center gap-2 text-right" onClick={() => downloadAttachment(message)}>
                        <FileText size={17} className="shrink-0" />
                        <span className="min-w-0"><span className="block truncate max-w-[210px]">{message.attachmentName || 'پیوست'}</span><span className="block text-[10px] opacity-70">{message.attachmentSize ? `${Math.ceil(message.attachmentSize / 1024)} KB` : 'دریافت فایل'}</span></span>
                      </button>
                    ) : message.body}
                    <span className="msg-time">{formatMessageTime(message.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
            <footer className="p-3 border-t border-[var(--line)]">
              {supportTyping && <div className="text-[11px] text-[var(--ink-3)] mb-2 animate-pulse">پشتیبانی در حال نوشتن است…</div>}
              {error && <div className="text-xs text-[var(--status-denied)] mb-2" role="alert">{error}</div>}
              {closed ? (
                <div className="text-center space-y-3"><p className="text-sm text-[var(--ink-3)]">این گفتگو بسته شده است.</p><button className="btn btn-outline btn-sm" onClick={newConversation}>گفتگوی جدید</button></div>
              ) : (
                <div className="space-y-2">
                  <div className="flex gap-2 items-end">
                    <textarea className="field-input flex-1" rows={1} maxLength={4000} placeholder="پیام خود را بنویسید…" value={text} onChange={(e) => updateText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                    <button className="btn btn-primary btn-icon shrink-0" disabled={!text.trim() || !connected || sending} onClick={send} aria-label="ارسال"><Send size={17} /></button>
                    <label className="btn btn-outline btn-icon shrink-0 cursor-pointer" aria-label="انتخاب پیوست" title="تصویر یا PDF تا ۵ مگابایت">
                      <Paperclip size={17} />
                      <input type="file" className="hidden" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(e) => setAttachment(e.target.files?.[0] || null)} />
                    </label>
                  </div>
                  {attachment && <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] p-2 text-xs"><span className="truncate" dir="ltr">{attachment.name}</span><div className="flex gap-1"><button className="btn btn-ghost btn-sm btn-icon" onClick={() => setAttachment(null)} aria-label="حذف پیوست"><X size={14} /></button><button className="btn btn-primary btn-sm" disabled={uploading} onClick={uploadAttachment}>{uploading ? 'ارسال…' : 'ارسال فایل'}</button></div></div>}
                  {confirmEnd ? (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] p-2 text-xs"><span>گفتگو پایان یابد؟</span><div className="flex gap-1"><button className="btn btn-ghost btn-sm" onClick={() => setConfirmEnd(false)}>انصراف</button><button className="btn btn-outline btn-sm text-[var(--status-denied)]" onClick={endConversation}>پایان</button></div></div>
                  ) : <button type="button" className="text-[11px] text-[var(--ink-3)] hover:text-[var(--ink)]" onClick={() => setConfirmEnd(true)}>پایان‌دادن به گفتگو</button>}
                </div>
              )}
            </footer>
          </>
        )}
      </div>
    </main>
  );
}
