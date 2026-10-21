'use client';
import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { api, API, getToken, handleAuthInvalidate } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';
import { Avatar } from '@/components/Avatar';
import { formatMessageTime } from '@/lib/time';
import { playDing, updateTitleBadge } from '@/lib/notify';
import { Wifi, WifiOff } from 'lucide-react';

export default function ChatPage() {
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [me, setMe] = useState<any>(null);
  const [room, setRoom] = useState<any>(null);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState('');
  const [unread, setUnread] = useState(0);
  const [connection, setConnection] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const socketRef = useRef<Socket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const focusedRef = useRef(true);

  useEffect(() => {
    const onVis = () => { focusedRef.current = !document.hidden; if (!document.hidden) { setUnread(0); updateTitleBadge(0); } };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) { setError('برای چت ابتدا وارد شوید.'); return; }
    (async () => {
      try {
        const m = await api('/api/auth/me');
        setMe(m.user);
        // Get or create chat room
        const cr = await api('/api/chat/room/mine');
        setRoom(cr.room);
        if (cr.room.status === 'closed') setClosed(true);

        const h = await api(`/api/chat/${m.user._id}`);
        setMessages(h.messages);

        const s = io(API, { auth: { token } });
        socketRef.current = s;
        s.on('connect', () => {
          setConnection('connected');
          s.emit('join', m.user._id);
        });
        s.on('disconnect', () => setConnection('disconnected'));
        s.on('connect_error', () => setConnection('disconnected'));
        s.on('auth:invalidate', handleAuthInvalidate);
        s.on('message', (msg) => {
          setMessages((prev) => [...prev, msg]);
          if (msg.senderRole !== 'client' && msg.senderRole !== 'system') {
            playDing();
            if (!focusedRef.current) setUnread((u) => { const n = u + 1; updateTitleBadge(n); return n; });
          }
        });
        s.on('chat:closed', () => setClosed(true));
      } catch (e: any) { setError(e.message); }
    })();
    return () => { socketRef.current?.disconnect(); updateTitleBadge(0); };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  function send() {
    if (!text.trim() || !me || closed || connection !== 'connected') return;
    socketRef.current?.emit('message', { room: me._id, body: text });
    setText('');
  }

  return (
    <>
      <SiteHeader />
      <main id="portal-content" tabIndex={-1} className="max-w-3xl mx-auto px-6 md:px-10 py-12 md:py-16">
        <BackButton to="/" />
        <div className="eyebrow mb-4">چت زنده</div>
        <h1 className="portal-page-title mb-3">
          گفتگو با <span className="display-i">پشتیبانی</span>
        </h1>
        <div className="flex flex-wrap items-center gap-3 mt-4 text-xs" role="status" aria-live="polite">
          <span className={`chip ${connection === 'connected' ? 'status-done' : 'status-pending'}`}>
            {connection === 'connected' ? <Wifi size={13} /> : <WifiOff size={13} />}
            {connection === 'connected' ? 'متصل' : connection === 'connecting' ? 'در حال اتصال' : 'در حال اتصال مجدد'}
          </span>
          <span className="text-[var(--ink-3)]">پاسخ‌گویی بر اساس ترتیب صف آنلاین انجام می‌شود.</span>
        </div>

        {error && <div className="alert mt-6" role="alert" aria-live="assertive">{error}</div>}

        <div className="sheet portal-chat-surface mt-8 flex flex-col">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-6">
            {messages.length === 0 && (
              <div className="text-center py-12"><MessageCircleIcon /><p className="text-[var(--ink-2)] text-sm mb-2">گفتگو را شروع کنید.</p><p className="text-[var(--ink-3)] text-xs">مشکل خود را کوتاه و دقیق توضیح دهید؛ رمز عبور یا کد تایید ارسال نکنید.</p></div>
            )}
            {messages.map((m) => {
              if (m.senderRole === 'system') {
                return <div key={m._id} className="text-center text-xs text-[var(--ink-3)] py-3">— {m.body} —</div>;
              }
              const mine = m.senderRole === 'client';
              return (
                <div key={m._id} className={`chat-row ${mine ? 'mine' : 'theirs'}`}>
                  {!mine && <Avatar src={m.senderAvatar} name={m.senderName || 'پشتیبانی'} size={32} />}
                  <div className={`bubble ${mine ? 'bubble-me' : 'bubble-them'}`}>
                    {m.body}
                    <span className="msg-time">{formatMessageTime(m.createdAt)}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="border-t border-[var(--line)] p-4">
            {closed ? (
              <div className="text-center text-sm text-[var(--ink-3)] py-2">این گفتگو توسط پشتیبانی بسته شده است. با ورود مجدد به چت، گفتگوی تازه‌ای ایجاد می‌شود.</div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                <textarea className="field-input flex-1" style={{ minHeight: 42, maxHeight: 120, resize: 'none' }} rows={1}
                  placeholder="پیام خود را بنویسید…" value={text} onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                <button className="btn btn-primary btn-sm" disabled={!text.trim() || connection !== 'connected'} onClick={send}>
                  {connection === 'connected' ? 'ارسال' : 'در انتظار اتصال'}
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

function MessageCircleIcon() {
  return (
    <svg className="mx-auto mb-4 text-[var(--ink-3)]" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
    </svg>
  );
}
