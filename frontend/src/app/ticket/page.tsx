'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { io, Socket } from 'socket.io-client';
import { Paperclip, Ticket, X } from 'lucide-react';
import { api, API, fileUrl, getToken, handleAuthInvalidate } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';
import { EmptyState, ListSkeleton } from '@/components/dashboard/EmptyState';
import { formatMessageTime } from '@/lib/time';
import { playDing, updateTitleBadge } from '@/lib/notify';

const statusFa: Record<string, string> = {
  open: 'باز', in_progress: 'در حال بررسی', escalated_tech: 'ارجاع به تیم فنی',
  resolved: 'حل‌شده', closed: 'بسته',
};
const statusColor: Record<string, string> = {
  open: 'pending', in_progress: 'active', escalated_tech: 'elevated',
  resolved: 'done', closed: 'denied',
};
const categoryFa: Record<string, string> = {
  general: 'عمومی', technical: 'فنی', financial: 'مالی',
  social_trading: 'افتتاح حساب سوشال تریدینگ', kyc: 'احراز هویت',
  deposit: 'واریز', withdraw: 'برداشت', other: 'سایر',
};
const categoryColor: Record<string, string> = {
  general: 'var(--ink-3)', technical: 'var(--status-active)',
  financial: 'var(--status-pending)', social_trading: 'var(--status-elevated)',
  kyc: 'var(--status-done)', deposit: 'var(--status-active)',
  withdraw: 'var(--status-pending)', other: 'var(--ink-3)',
}

export default function TicketPage() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [unread, setUnread] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<any>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('general');
  const [source, setSource] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [reply, setReply] = useState('');
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [hasToken, setHasToken] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const focusedRef = useRef(true);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const c = params.get('category');
    const s = params.get('source');
    const subj = params.get('subject');
    const b = params.get('body');
    if (c && categoryFa[c]) setCategory(c);
    if (s) setSource(s);
    if (subj) setSubject(subj);
    if (b) setBody(b);
    if (c || s || subj || b) setCreating(true);
  }, []);

  useEffect(() => {
    if (selected && threadRef.current) {
      setTimeout(() => {
        threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
      }, 50);
    }
  }, [selected, selected?.replies?.length]);

  useEffect(() => { setHasToken(!!getToken()); }, []);
  useEffect(() => {
    const onVis = () => { focusedRef.current = !document.hidden; if (!document.hidden) updateTitleBadge(0); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const load = () => {
    setLoading(true);
    return api('/api/tickets/mine')
      .then((r) => setTickets(r.tickets))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => { if (hasToken) load(); }, [hasToken]);

  useEffect(() => {
    if (!hasToken) return;
    const token = getToken(); if (!token) return;
    const s = io(API, { auth: { token } }); socketRef.current = s;
    s.on('auth:invalidate', handleAuthInvalidate);
    s.on('ticket:updated', async ({ ticketId }) => {
      load();
      // CC3 — mark this ticket unread unless the user has it open right now.
      if (selected && selected._id === ticketId) {
        try { const r = await api(`/api/tickets/${ticketId}`); setSelected(r.ticket); playDing(); if (!focusedRef.current) updateTitleBadge(1); } catch {}
      } else {
        setUnread((prev) => { const n = new Set(prev); n.add(ticketId); return n; });
        playDing();
        if (!focusedRef.current) updateTitleBadge(1);
      }
    });
    return () => { s.disconnect(); };
  }, [hasToken, selected?._id]);

  useEffect(() => {
    const s = socketRef.current;
    if (!s || !selected) return;
    s.emit('ticket:join', selected._id);
    return () => { s.emit('ticket:leave', selected._id); };
  }, [selected?._id]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) { setError('موضوع و توضیحات الزامی'); return; }
    try {
      const fd = new FormData();
      fd.append('subject', subject); fd.append('body', body); fd.append('category', category);
      if (source) fd.append('source', source);
      if (attachment) fd.append('attachment', attachment);
      await api('/api/tickets', { method: 'POST', form: fd });
      setSubject(''); setBody(''); setCategory('general'); setSource(''); setAttachment(null); setCreating(false); load();
    } catch (e: any) { setError(e.message); }
  }

  async function sendReply() {
    if (!reply.trim() || !selected) return;
    try {
      const fd = new FormData();
      fd.append('body', reply);
      if (replyFile) fd.append('attachment', replyFile);
      const r = await api(`/api/tickets/${selected._id}/reply`, { method: 'POST', form: fd });
      setSelected(r.ticket); setReply(''); setReplyFile(null); load();
    } catch (e: any) { setError(e.message); }
  }

  if (!hasToken) {
    return (
      <><SiteHeader /><main id="portal-content" tabIndex={-1} className="max-w-md mx-auto px-6 py-24 text-center">
        <div className="eyebrow mb-4">دسترسی محدود</div>
        <p className="text-[var(--ink-2)] mb-8">برای ثبت تیکت ابتدا باید وارد شوید.</p>
        <Link href="/" className="btn btn-outline">بازگشت</Link>
      </main></>
    );
  }

  return (
    <>
      <SiteHeader />
      <main id="portal-content" tabIndex={-1} className="portal-container py-12 md:py-16">
        <BackButton to="/" />
        <div className="eyebrow mb-4">تیکت‌ها</div>
        <h1 className="portal-page-title mb-3">
          تیکت‌های <span className="display-i">پشتیبانی</span>
        </h1>
        <p className="text-sm text-[var(--ink-2)] leading-7">تاریخچه درخواست‌ها را پیگیری کنید یا برای موضوعی که نیاز به بررسی دارد تیکت جدید بسازید.</p>
        {error && <div className="alert mt-6 mb-2" role="alert" aria-live="assertive">{error}</div>}

        <div className="grid md:grid-cols-12 gap-6 mt-10">
          <div className={`md:col-span-5 space-y-6 ${selected ? 'hidden md:block' : ''}`}>
            <div className="flex items-center justify-between gap-3">
              <div><div className="eyebrow mb-1">تیکت‌های من</div><div className="text-xs text-[var(--ink-3)]">{tickets.length} درخواست ثبت‌شده</div></div>
              <button className="btn btn-primary btn-sm" onClick={() => { setCreating((value) => !value); setSelected(null); }}>
                {creating ? 'بستن فرم' : 'تیکت جدید'}
              </button>
            </div>
            {creating && <div className="sheet sheet-pad">
              <div className="eyebrow mb-4">درخواست جدید</div>
              <form onSubmit={create} className="space-y-4">
                <label className="field"><span className="field-label">دسته‌بندی</span>
                  <select className="field-input" value={category} onChange={(e) => setCategory(e.target.value)}>
                    {Object.entries(categoryFa).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label className="field"><span className="field-label">موضوع</span>
                  <input className="field-input" value={subject} onChange={(e) => setSubject(e.target.value)} required />
                </label>
                <label className="field"><span className="field-label">توضیحات</span>
                  <textarea className="field-input" value={body} onChange={(e) => setBody(e.target.value)} required />
                </label>
                <label className="file-field">
                  <div><div className="field-label" style={{ marginBottom: 4 }}>پیوست (اختیاری)</div>
                    <div className="file-name">{attachment ? attachment.name : 'فایلی انتخاب نشده'}</div></div>
                  <div className="file-cta">انتخاب فایل</div>
                  <input type="file" accept="image/*,.pdf,.doc,.docx" onChange={(e) => setAttachment(e.target.files?.[0] || null)} />
                </label>
                <button className="btn btn-primary w-full">ارسال تیکت</button>
              </form>
            </div>}
            <div>
              <div className="space-y-2">
                {loading && <ListSkeleton rows={3} />}
                {!loading && tickets.length === 0 && <EmptyState message="تیکتی ثبت نکرده‌اید." />}
                {!loading && tickets.map((t) => (
                  <button
                    key={t._id}
                    onClick={() => {
                      api(`/api/tickets/${t._id}`).then((r) => setSelected(r.ticket)).catch(() => {});
                      setUnread((prev) => { if (!prev.has(t._id)) return prev; const n = new Set(prev); n.delete(t._id); return n; });
                    }}
                    data-active={selected?._id === t._id}
                    className={`list-item w-full text-right status-accent-${statusColor[t.status]}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-sm">{t.subject}</div>
                      {unread.has(t._id) && (
                        <span
                          title="پاسخ جدید"
                          aria-label="پاسخ جدید"
                          style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--status-pending)', display: 'inline-block', flexShrink: 0 }}
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="eyebrow">{statusFa[t.status]}</span>
                      <span className="eyebrow" style={{ color: categoryColor[t.category] || 'var(--ink-3)' }}>
                        · {categoryFa[t.category] || t.category}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className={`md:col-span-7 ${!selected ? 'hidden md:block' : ''}`}>
            <div className="sheet sheet-pad min-h-[500px]">
              {!selected ? (
                <div className="min-h-[420px] flex items-center justify-center text-center"><div><Ticket size={30} className="text-[var(--ink-3)] mx-auto mb-4" /><p className="text-sm text-[var(--ink-3)]">برای مشاهده گفتگو، یک تیکت را انتخاب کنید.</p></div></div>
              ) : (
                <div>
                  <button className="btn btn-ghost btn-sm md:hidden mb-4" onClick={() => setSelected(null)}>بازگشت به فهرست</button>
                  <div className="eyebrow mb-2">موضوع</div>
                  <h2 className="text-xl font-semibold mb-2">{selected.subject}</h2>
                  <div className="flex gap-2 mb-6">
                    <div className={`chip status-${statusColor[selected.status]}`}>{statusFa[selected.status]}</div>
                    <div className="chip" style={{ borderColor: categoryColor[selected.category] }}>
                      {categoryFa[selected.category] || selected.category}
                    </div>
                  </div>
                  <div className="border-t border-[var(--line)] pt-6 space-y-2 max-h-[60vh] overflow-y-auto" ref={threadRef}>
                    <Message role="client" body={selected.body} time={selected.createdAt} attachment={selected.attachment} />
                    {selected.replies?.map((r: any, i: number) => (
                      <Message key={i} role={r.authorRole} body={r.body} time={r.createdAt} attachment={r.attachment} />
                    ))}
                  </div>
                  {['closed', 'resolved'].includes(selected.status) ? (
  <div className="mt-6 pt-6 border-t border-[var(--line)] text-center">
    <p className="text-sm text-[var(--ink-3)] mb-4">این تیکت بسته شده است.</p>
    <button className="btn btn-primary btn-sm" onClick={() => { setSelected(null); setCreating(true); }}>
      ثبت تیکت جدید
    </button>
  </div>
) : (
  <div className="mt-6 pt-6 border-t border-[var(--line)]">
    {replyFile && (
      <div className="text-xs text-[var(--ink-2)] mb-2 flex items-center gap-2">
        <Paperclip size={12} strokeWidth={1.8} /> {replyFile.name}
        <button className="text-[var(--danger)] inline-flex" onClick={() => setReplyFile(null)} aria-label="حذف پیوست"><X size={12} strokeWidth={1.8} /></button>
      </div>
    )}
    <div className="flex gap-2 items-end">
      <textarea
        className="field-input flex-1"
        style={{ minHeight: 42, maxHeight: 200, resize: 'none' }}
        rows={1}
        placeholder="پاسخ… (Shift+Enter برای خط جدید)"
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply(); } }}
      />
      <label className="btn btn-outline btn-sm btn-icon cursor-pointer" title="پیوست" aria-label="پیوست">
        <Paperclip size={14} strokeWidth={1.8} /><input type="file" className="hidden" accept="image/*,.pdf,.doc,.docx"
          onChange={(e) => setReplyFile(e.target.files?.[0] || null)} />
      </label>
      <button className="btn btn-primary btn-sm" onClick={sendReply}>ارسال</button>
    </div>
  </div>
)}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

function Message({ role, body, time, attachment }: { role: string; body: string; time?: string; attachment?: string }) {
  const isClient = role === 'client';
  return (
    <div className={`chat-row ${isClient ? 'theirs' : 'mine'}`}>
      <div className={`bubble ${isClient ? 'bubble-them' : 'bubble-me'}`}>
        <div className="eyebrow mb-1" style={{ color: isClient ? 'var(--ink-3)' : 'rgba(10,10,11,0.6)' }}>
          {isClient ? 'شما' : 'پشتیبانی'}
        </div>
        {body}
        {attachment && (
          <a href={fileUrl(attachment)} target="_blank" rel="noreferrer"
            className="mt-2 text-xs underline opacity-80 inline-flex items-center gap-1"><Paperclip size={12} strokeWidth={1.8} /> مشاهده پیوست</a>
        )}
        {time && <span className="msg-time">{formatMessageTime(time)}</span>}
      </div>
    </div>
  );
}
