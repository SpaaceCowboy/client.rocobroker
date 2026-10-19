'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Share2, X } from 'lucide-react';
import { api, fileUrl } from '@/lib/api';
import { useModalFocus } from '@/hooks/useModalFocus';
import { Avatar } from './Avatar';
import { formatMessageTime } from '@/lib/time';
import { ClientAccountList } from './ClientAccountList';
import { STAFF_CHAT_AVAILABLE, shareToStaffChat } from '@/lib/staffChatShare';

type Props = {
  customerId: string | null;
  onClose: () => void;
  onJumpToTicket: (ticketId: string) => void;
};

const networkFa: Record<string, string> = { erc20: 'ERC20', trc20: 'TRC20', bep20: 'BEP20' };
const stStatusFa: Record<string, string> = { inactive: 'غیرفعال', active: 'فعال', suspended: 'معلق' };
const kycStatusFa: Record<string, string> = {
  not_submitted: 'ثبت نشده', pending: 'در انتظار', approved: 'تایید‌شده', rejected: 'رد‌شده',
};

export function CustomerDrawer({ customerId, onClose, onJumpToTicket }: Props) {
  const router = useRouter();
  const drawerRef = useRef<HTMLElement>(null);
  useModalFocus(!!customerId, drawerRef);
  const [user, setUser] = useState<any>(null);
  const [kyc, setKyc] = useState<any>(null);
  const [tickets, setTickets] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [socialAccounts, setSocialAccounts] = useState<any[]>([]);
  const [latestTask, setLatestTask] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!customerId) return;
    setLoading(true);
    (async () => {
      try {
        const [userRes, kycRes, ticketsRes, chatRes, walletRes, socialRes, tasksRes] = await Promise.all([
          api(`/api/users/${customerId}`).catch(() => ({ user: null })),
          api(`/api/kyc/user/${customerId}`).catch(() => ({ submissions: [] })),
          api('/api/tickets').catch(() => ({ tickets: [] })),
          api(`/api/chat/${customerId}`).catch(() => ({ messages: [] })),
          api(`/api/wallet/user/${customerId}`).catch(() => ({ wallet: null })),
          api(`/api/social-trading/user/${customerId}`).catch(() => ({ accounts: [] })),
          api(`/api/tasks?customerId=${customerId}&limit=1`).catch(() => ({ tasks: [] })),
        ]);
        setUser(userRes.user || null);
        setKyc((kycRes.submissions || [])[0] || null);
        setTickets(ticketsRes.tickets.filter((t: any) => (t.client?._id || t.client?.id) === customerId));
        setMessages(chatRes.messages || []);
        setWallet(walletRes.wallet || null);
        setSocialAccounts(socialRes.accounts || []);
        setLatestTask((tasksRes.tasks || [])[0] || null);
      } finally { setLoading(false); }
    })();
  }, [customerId]);

  useEffect(() => {
    if (!customerId) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [customerId, onClose]);

  if (!customerId) return null;

  const name = user ? [user.firstName, user.lastName].filter(Boolean).join(' ') || 'کاربر' : 'کاربر';

  async function changeAccountStatus(accountId: string, status: 'pending' | 'active' | 'rejected' | 'disabled') {
    const response = await api(`/api/users/${customerId}/accounts/${accountId}/status`, {
      method: 'PATCH',
      json: { status },
    });
    setUser((current: any) => ({
      ...current,
      clientAccounts: (current.clientAccounts || []).map((account: any) =>
        (account.id || account._id) === accountId ? response.account : account,
      ),
    }));
  }

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside ref={drawerRef} tabIndex={-1} className="drawer" role="dialog" aria-label="خلاصه اطلاعات مشتری" aria-modal="true">
        <div className="drawer-close">
          <button className="btn btn-ghost inline-flex items-center gap-1.5" onClick={onClose}><X size={14} strokeWidth={1.8} /> بستن</button>
        </div>

        {loading && <p className="text-sm text-[var(--ink-3)]">در حال بارگذاری…</p>}

        {user && (
          <>
            <div className="flex items-center gap-4 mb-4">
              <Avatar name={name} size={56} />
              <div>
                <h2 className="text-xl font-semibold">{name}</h2>
                <p className="text-xs text-[var(--ink-3)] mono mt-1">
                  {user.mobile} {user.email && '· ' + user.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary w-full mb-6"
              onClick={() => { onClose(); router.push(`/dashboard/customer/${customerId}`); }}
            >
              مدیریت پروفایل ←
            </button>

            {STAFF_CHAT_AVAILABLE && <button
              type="button"
              className="btn btn-outline w-full mb-6 inline-flex items-center justify-center gap-2"
              onClick={() => {
                shareToStaffChat({ type: 'customer', id: customerId, label: `مشتری: ${name}` });
                onClose();
              }}
            >
              <Share2 size={14} strokeWidth={1.8} /> اشتراک مشتری در گفتگوی کارکنان
            </button>}

            <div className="eyebrow mb-2">اطلاعات</div>
            <div className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm border-t border-[var(--line)] pt-4 mb-6">
              <Info label="شناسه مشتری پلتفرم" value={user.externalClientId} />
              <Info label="کد ملی" value={user.nationalId} />
              <Info label="وضعیت KYC" value={kycStatusFa[user.kycStatus]} />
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

            <div className="eyebrow mb-2">حساب‌های معاملاتی ({(user.clientAccounts || []).length})</div>
            <div className="border-t border-[var(--line)] pt-4 mb-6">
              <ClientAccountList
                accounts={user.clientAccounts || []}
                onStatusChange={changeAccountStatus}
                onShareAccount={STAFF_CHAT_AVAILABLE ? (account) => {
                  shareToStaffChat({
                    type: 'account_request',
                    id: account.id || account._id || '',
                    label: `درخواست حساب ${account.accountType} — ${name}`,
                  });
                  onClose();
                } : undefined}
                compact
              />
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

            <div className="eyebrow mb-2">کیف‌پول</div>
            <div className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm border-t border-[var(--line)] pt-4 mb-6">
              <Info label="شبکه" value={networkFa[wallet?.network] || '—'} />
              <Info label="موجودی" value={wallet ? `${Number(wallet.platformBalance || 0).toFixed(2)} USDT` : '—'} />
              <Info label="آدرس" value={wallet?.address || '—'} full />
            </div>

            <div className="eyebrow mb-2">سوشال تریدینگ</div>
            <div className="border-t border-[var(--line)] pt-4 mb-6">
              {socialAccounts.length === 0 ? (
                <p className="text-xs text-[var(--ink-3)]">حسابی ثبت نشده.</p>
              ) : (
                <div className="space-y-2">
                  {socialAccounts.map((acc) => (
                    <div key={acc._id || acc.id} className="flex items-center justify-between text-sm">
                      <span>{acc.providerRef?.name || '—'}</span>
                      <span className="eyebrow">{stStatusFa[acc.status] || '—'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="eyebrow mb-2">آخرین یادداشت داخلی</div>
            <div className="border-t border-[var(--line)] pt-4 mb-6">
              {latestTask ? (
                <button
                  onClick={() => { onClose(); router.push(`/dashboard?tab=internal_notes&taskId=${latestTask._id}`); }}
                  className="list-item w-full text-right"
                >
                  <div className="font-semibold text-sm">{latestTask.title}</div>
                  <div className="eyebrow mt-1 text-[var(--ink-3)]">
                    {formatMessageTime(latestTask.updatedAt)}
                  </div>
                </button>
              ) : (
                <p className="text-xs text-[var(--ink-3)]">یادداشتی ثبت نشده.</p>
              )}
            </div>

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
                <div key={m._id} className="text-sm border-s-2 border-[var(--line-strong)] ps-3">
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
