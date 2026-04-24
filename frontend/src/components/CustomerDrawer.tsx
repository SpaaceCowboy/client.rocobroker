'use client';
import { useEffect, useState } from 'react';
import { api, fileUrl } from '@/lib/api';
import { Avatar } from './Avatar';
import { formatMessageTime } from '@/lib/time';

type Props = {
  customerId: string | null;
  onClose: () => void;
  onJumpToTicket: (ticketId: string) => void;
};

export function CustomerDrawer({ customerId, onClose, onJumpToTicket }: Props) {
  const [user, setUser] = useState<any>(null);
  const [kyc, setKyc] = useState<any>(null);
  const [tickets, setTickets] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!customerId) return;
    setLoading(true);
    (async () => {
      try {
        const [kycRes, ticketsRes, chatRes] = await Promise.all([
          api('/api/kyc?status=pending').catch(() => ({ items: [] })),
          api('/api/tickets').catch(() => ({ tickets: [] })),
          api(`/api/chat/${customerId}`).catch(() => ({ messages: [] })),
        ]);
        const [approved, rejected] = await Promise.all([
          api('/api/kyc?status=approved').catch(() => ({ items: [] })),
          api('/api/kyc?status=rejected').catch(() => ({ items: [] })),
        ]);
        const allKyc = [...kycRes.items, ...approved.items, ...rejected.items];
        const mine = allKyc.find((k: any) => k.user?._id === customerId || k.user?.id === customerId);
        setKyc(mine || null);
        setUser(mine?.user || null);
        setTickets(ticketsRes.tickets.filter((t: any) => (t.client?._id || t.client?.id) === customerId));
        setMessages(chatRes.messages || []);
      } finally { setLoading(false); }
    })();
  }, [customerId]);

  useEffect(() => {
    if (!customerId) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [customerId, onClose]);

  if (!customerId) return null;

  const name = user ? [user.firstName, user.lastName].filter(Boolean).join(' ') : 'کاربر';
  const displayStatus: Record<string, string> = {
    not_submitted: 'ثبت نشده', pending: 'در انتظار', approved: 'تایید‌شده', rejected: 'رد‌شده',
  };

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true">
        <div className="drawer-close">
          <button className="btn btn-ghost" onClick={onClose}>✕ بستن</button>
        </div>

        {loading && <p className="text-sm text-[var(--ink-3)]">در حال بارگذاری…</p>}

        {user && (
          <>
            <div className="flex items-center gap-4 mb-6">
              <Avatar name={name} size={56} />
              <div>
                <h2 className="text-xl font-semibold">{name}</h2>
                <p className="text-xs text-[var(--ink-3)] mono mt-1">
                  {user.mobile} {user.email && '· ' + user.email}
                </p>
              </div>
            </div>

            <div className="eyebrow mb-2">اطلاعات</div>
            <div className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm border-t border-[var(--line)] pt-4 mb-6">
              <Info label="کد ملی" value={user.nationalId} />
              <Info label="وضعیت KYC" value={displayStatus[user.kycStatus]} />
              {user.flow === 'existing' ? (
                <Info label="شماره اکانت" value={user.rocoAccountNumber} />
              ) : (
                <>
                  <Info label="جنسیت" value={user.gender} />
                  <Info label="کشور" value={user.country} />
                  <Info label="آدرس" value={user.address} full />
                </>
              )}
            </div>

            {kyc && (
              <>
                <div className="eyebrow mb-2">مدارک KYC</div>
                <div className="grid grid-cols-3 gap-2 mb-6">
                  {(['idCardFront', 'idCardBack', 'selfieWithId'] as const).map((k) =>
                    kyc[k] ? (
                      <a key={k} href={fileUrl(kyc[k])} target="_blank" rel="noreferrer">
                        <img src={fileUrl(kyc[k])} alt={k} className="w-full h-20 object-cover rounded border border-[var(--line)]" />
                      </a>
                    ) : null
                  )}
                </div>
              </>
            )}

            <div className="eyebrow mb-2">تیکت‌ها ({tickets.length})</div>
            <div className="space-y-2 mb-6">
              {tickets.length === 0 && <p className="text-xs text-[var(--ink-3)]">تیکتی ندارد.</p>}
              {tickets.map((t) => (
                <button key={t._id} onClick={() => { onJumpToTicket(t._id); onClose(); }}
                  className="list-item w-full text-right">
                  <div className="font-semibold text-sm">{t.subject}</div>
                  <div className="eyebrow mt-1">{t.status}</div>
                </button>
              ))}
            </div>

            <div className="eyebrow mb-2">آخرین پیام‌های چت</div>
            <div className="space-y-2">
              {messages.length === 0 && <p className="text-xs text-[var(--ink-3)]">چتی ندارد.</p>}
              {messages.slice(-8).map((m) => (
                <div key={m._id} className="text-sm border-r-2 border-[var(--line-strong)] pr-3">
                  <div className="text-[10px] text-[var(--ink-3)] mb-1">
                    {m.senderRole === 'client' ? 'کاربر' : 'پشتیبانی'} · {formatMessageTime(m.createdAt)}
                  </div>
                  {m.body}
                </div>
              ))}
            </div>
          </>
        )}
      </aside>
    </>
  );
}

function Info({ label, value, full }: { label: string; value: any; full?: boolean }) {
  return (
    <div className={full ? 'col-span-2' : ''}>
      <div className="text-[10px] text-[var(--ink-3)] mb-1 uppercase tracking-wider">{label}</div>
      <div className="text-sm">{value || '—'}</div>
    </div>
  );
}

