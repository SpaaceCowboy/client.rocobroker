'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { api, API, getToken, handleAuthInvalidate } from '@/lib/api';
import { Avatar } from '@/components/Avatar';
import { formatMessageTime } from '@/lib/time';
import { playDing } from '@/lib/notify';
import { ClientName } from './ClientName';
import { EmptyState, ListSkeleton } from './EmptyState';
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
  const [unreadRooms, setUnreadRooms] = useState<Set<string>>(new Set());
  const socketRef = useRef<Socket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeRoomRef = useRef<string | null>(null);

  const loadRooms = useCallback(() => {
    setLoadingRooms(true);
    api(`/api/chat/rooms?filter=${filter}&page=${page}&limit=${PAGE_LIMIT}`)
      .then((r) => { setRooms(r.rooms); setTotal(r.total ?? r.rooms.length); })
      .catch(() => {})
      .finally(() => setLoadingRooms(false));
  }, [filter, page]);

  useEffect(() => { setPage(1); }, [filter]);
  useEffect(() => { loadRooms(); setActiveRoom(null); setMessages([]); setClosed(false); }, [filter, page, loadRooms]);
  useEffect(() => { api('/api/chat/agents').then((r) => setAgents(r.agents)).catch(() => {}); }, []);

  const openRoom = useCallback(async (room: any) => {
    setActiveRoom(room); setClosed(room.status === 'closed');
    const cid = room.clientId || room.client?._id;
    setUnreadRooms((prev) => { if (!prev.has(room._id)) return prev; const n = new Set(prev); n.delete(room._id); return n; });
    const h = await api(`/api/chat/${cid}`);
    setMessages(h.messages);
    socketRef.current?.emit('join', cid);
  }, []);

  useEffect(() => {
    if (!jumpToId) return;
    const found = rooms.find((r) => r._id === jumpToId);
    if (found) { openRoom(found); clearJump?.(); return; }
    api(`/api/chat/rooms?filter=mine&page=1&limit=500`).then((r) => {
      const match = r.rooms.find((rm: any) => rm._id === jumpToId);
      if (match) { setFilter('mine'); openRoom(match); }
    }).catch(() => {});
    clearJump?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpToId]);

  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent).detail; if (d === 'chat' || d === 'all') loadRooms(); };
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
            const room = prev.find((r) => (r.clientId || r.client?._id) === msg.room);
            if (room) setUnreadRooms((u) => { const n = new Set(u); n.add(room._id); return n; });
            return prev;
          });
        }
      }
      loadRooms();
    });
    s.on('chat:closed', ({ room }) => { if (room === activeRoomRef.current) setClosed(true); loadRooms(); });
    return () => { s.disconnect(); };
  }, [loadRooms]);

  useEffect(() => { activeRoomRef.current = activeRoom?.clientId || activeRoom?.client?._id || null; }, [activeRoom]);
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [messages]);

  function send() {
    if (!text.trim() || !activeRoom || closed) return;
    socketRef.current?.emit('message', { room: activeRoom.clientId || activeRoom.client?._id, body: text });
    setText('');
  }

  async function acceptChat() { if (!activeRoom) return; await api(`/api/chat/rooms/${activeRoom._id}/accept`, { method: 'POST' }); loadRooms(); setFilter('mine'); }
  async function closeChat() { if (!activeRoom || !confirm('بستن گفتگو؟')) return; await api(`/api/chat/rooms/${activeRoom._id}/close`, { method: 'POST' }); }
  async function transferChat() { if (!activeRoom || !transferTo) return; await api(`/api/chat/rooms/${activeRoom._id}/transfer`, { method: 'POST', json: { toUserId: transferTo } }); setTransferTo(''); loadRooms(); }

  const canReply = activeRoom && (activeRoom.assignedTo?._id === me._id || me.role === 'admin');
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
          {loadingRooms && <ListSkeleton />}
          {!loadingRooms && rooms.length === 0 && <EmptyState message="چتی نیست." />}
          {!loadingRooms && rooms.map((r) => (
            <button key={r._id} onClick={() => openRoom(r)} data-active={activeRoom?._id === r._id}
              className={`list-item w-full text-right status-accent-${r.status === 'closed' ? 'denied' : r.status === 'active' ? 'done' : 'pending'}`}>
              <div className="flex items-center justify-between gap-2">
                <ClientName user={r.client} openDrawer={openDrawer} />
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
              <span className="text-xs text-[var(--ink-3)]">{page} / {Math.ceil(total / PAGE_LIMIT)}</span>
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
                   : !canReply ? <div className="text-center text-sm text-[var(--ink-3)] py-2">{activeRoom.assignedTo ? 'اختصاص به کارشناس دیگر (فقط خواندنی).' : 'برای پاسخ، ابتدا چت را پذیرش کنید.'}</div>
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
