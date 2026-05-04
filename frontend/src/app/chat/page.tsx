'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { io, Socket } from 'socket.io-client';
import { api, API, getToken, handleAuthInvalidate } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';
import { Avatar } from '@/components/Avatar';
import { formatMessageTime } from '@/lib/time';
import { playDing, updateTitleBadge } from '@/lib/notify';

export default function ChatPage() {
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [me, setMe] = useState<any>(null);
  const [room, setRoom] = useState<any>(null);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState('');
  const [unread, setUnread] = useState(0);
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
        s.on('auth:invalidate', handleAuthInvalidate);
        s.emit('join', m.user._id);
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
    if (!text.trim() || !me || closed) return;
    socketRef.current?.emit('message', { room: me._id, body: text });
    setText('');
  }

  async function closeChat() {
    if (!room || !confirm('آیا از بستن گفتگو اطمینان دارید؟')) return;
    try {
      await api(`/api/chat/rooms/${room._id}/close`, { method: 'POST' });
    } catch (e: any) { setError(e.message); }
  }

  return (
    <>
      <SiteHeader userRole="client" right={<Link href="/" className="eyebrow hover:text-[var(--ink)]">  صفحه اصلی ↗</Link>} />
      <main className="max-w-3xl mx-auto px-6 md:px-10 py-12 md:py-16">
        <BackButton />
        <div className="eyebrow mb-4">چت زنده</div>
        <h1 className="text-3xl md:text-5xl font-medium leading-tight mb-3">
          گفتگو با <span className="display-i">پشتیبانی</span>
        </h1>

        {error && <div className="alert mt-6">{error}</div>}

        <div className="sheet mt-10 flex flex-col h-[64vh]">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-6">
            {messages.length === 0 && (
              <p className="text-center text-[var(--ink-3)] text-sm py-12">گفتگو را شروع کنید.</p>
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
              <div className="text-center text-sm text-[var(--ink-3)] py-2">این گفتگو بسته شده است.</div>
            ) : (
              <div className="flex gap-2">
                <textarea className="field-input flex-1" style={{ minHeight: 42, maxHeight: 120, resize: 'none' }} rows={1}
                  placeholder="پیام خود را بنویسید…" value={text} onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                <button className="btn btn-primary btn-sm" onClick={send}>ارسال</button>
                <button className="btn btn-outline btn-sm" onClick={closeChat} title="بستن گفتگو">بستن</button>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
