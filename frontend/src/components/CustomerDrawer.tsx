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
  const [wallet, setWallet] = useState<any>(null);
  const [socialAccounts, setSocialAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!customerId) return;
    setLoading(true);
    (async () => {
      try {
        const [kycRes, ticketsRes, chatRes, walletRes, socialRes] = await Promise.all([
          api('/api/kyc?status=pending').catch(() => ({ items: [] })),
          api('/api/tickets').catch(() => ({ tickets: [] })),
          api(`/api/chat/${customerId}`).catch(() => ({ messages: [] })),
          api(`/api/wallet/user/${customerId}`).catch(() => ({ wallet: null })),
          api(`/api/social-trading/user/${customerId}`).catch(() => ({ accounts: [] })),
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
        setWallet(walletRes.wallet || null);
        setSocialAccounts(socialRes.accounts || []);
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

            <WalletEditor customerId={customerId} wallet={wallet} onSaved={setWallet} />
            <SocialTradingEditor customerId={customerId} accounts={socialAccounts} onSaved={setSocialAccounts} />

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

const networkFa: Record<string, string> = { erc20: 'ERC20', trc20: 'TRC20', bep20: 'BEP20' };

function WalletEditor({
  customerId,
  wallet,
  onSaved,
}: {
  customerId: string;
  wallet: any;
  onSaved: (w: any) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [network, setNetwork] = useState<string>(wallet?.network || '');
  const [address, setAddress] = useState<string>(wallet?.address || '');
  const [platformBalance, setPlatformBalance] = useState<string>(
    wallet?.platformBalance != null ? String(wallet.platformBalance) : '0',
  );
  const [notes, setNotes] = useState<string>(wallet?.notes || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setNetwork(wallet?.network || '');
    setAddress(wallet?.address || '');
    setPlatformBalance(wallet?.platformBalance != null ? String(wallet.platformBalance) : '0');
    setNotes(wallet?.notes || '');
  }, [wallet?._id, wallet?.id]);

  async function save() {
    setErr(''); setSaving(true);
    try {
      const r = await api(`/api/wallet/user/${customerId}`, {
        method: 'PATCH',
        json: {
          network: network || null,
          address: address || null,
          platformBalance: Number(platformBalance) || 0,
          notes: notes || null,
        },
      });
      onSaved(r.wallet);
      setEditing(false);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="border-t border-[var(--line)] pt-4 mb-6">
      <div className="flex items-center justify-between mb-2">
        <div className="eyebrow">کیف‌پول</div>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setEditing((v) => !v)}
        >
          {editing ? 'انصراف' : 'ویرایش'}
        </button>
      </div>
      {!editing ? (
        <div className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm">
          <Info label="شبکه" value={networkFa[wallet?.network] || '—'} />
          <Info label="موجودی پلتفرم" value={wallet ? `${Number(wallet.platformBalance || 0).toFixed(2)} USDT` : '—'} />
          <Info label="آدرس کیف‌پول" value={wallet?.address || '—'} full />
          {wallet?.notes && <Info label="یادداشت" value={wallet.notes} full />}
        </div>
      ) : (
        <div className="space-y-3">
          {err && <div className="alert">{err}</div>}
          <label className="field">
            <span className="field-label">شبکه</span>
            <select className="field-input" value={network} onChange={(e) => setNetwork(e.target.value)}>
              <option value="">—</option>
              <option value="erc20">ERC20</option>
              <option value="trc20">TRC20</option>
              <option value="bep20">BEP20</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">آدرس</span>
            <input className="field-input mono" value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">موجودی پلتفرم (USDT)</span>
            <input className="field-input mono" inputMode="decimal" value={platformBalance}
              onChange={(e) => setPlatformBalance(e.target.value.replace(/[^0-9.\-]/g, ''))} />
          </label>
          <label className="field">
            <span className="field-label">یادداشت داخلی</span>
            <textarea className="field-input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <button className="btn btn-primary btn-sm w-full" disabled={saving} onClick={save}>
            {saving ? 'در حال ذخیره…' : 'ذخیره'}
          </button>
        </div>
      )}
    </div>
  );
}

function SocialTradingEditor({
  customerId,
  accounts,
  onSaved,
}: {
  customerId: string;
  accounts: any[];
  onSaved: (a: any[]) => void;
}) {
  const account = accounts?.[0];
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<string>(account?.status || 'inactive');
  const [balance, setBalance] = useState<string>(
    account?.balance != null ? String(account.balance) : '0',
  );
  const [pnl, setPnl] = useState<string>(account?.pnl != null ? String(account.pnl) : '0');
  const [notes, setNotes] = useState<string>(account?.notes || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setStatus(account?.status || 'inactive');
    setBalance(account?.balance != null ? String(account.balance) : '0');
    setPnl(account?.pnl != null ? String(account.pnl) : '0');
    setNotes(account?.notes || '');
  }, [account?._id, account?.id]);

  async function save() {
    setErr(''); setSaving(true);
    try {
      const r = await api(`/api/social-trading/user/${customerId}`, {
        method: 'PATCH',
        json: {
          provider: 'hayati',
          status,
          balance: Number(balance) || 0,
          pnl: Number(pnl) || 0,
          notes: notes || null,
        },
      });
      onSaved([r.account]);
      setEditing(false);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  const statusFa: Record<string, string> = { inactive: 'غیرفعال', active: 'فعال', suspended: 'معلق' };

  return (
    <div className="border-t border-[var(--line)] pt-4 mb-6">
      <div className="flex items-center justify-between mb-2">
        <div className="eyebrow">سوشال تریدینگ (آقای حیاتی)</div>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setEditing((v) => !v)}
        >
          {editing ? 'انصراف' : 'ویرایش'}
        </button>
      </div>
      {!editing ? (
        <div className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm">
          <Info label="وضعیت" value={statusFa[account?.status] || 'ثبت نشده'} />
          <Info label="تراز" value={account ? `${Number(account.balance || 0).toFixed(2)} USDT` : '—'} />
          <Info label="سود/زیان" value={account ? `${Number(account.pnl || 0).toFixed(2)} USDT` : '—'} />
          {account?.notes && <Info label="یادداشت" value={account.notes} full />}
        </div>
      ) : (
        <div className="space-y-3">
          {err && <div className="alert">{err}</div>}
          <label className="field">
            <span className="field-label">وضعیت</span>
            <select className="field-input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="inactive">غیرفعال</option>
              <option value="active">فعال</option>
              <option value="suspended">معلق</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">تراز (USDT)</span>
            <input className="field-input mono" inputMode="decimal" value={balance}
              onChange={(e) => setBalance(e.target.value.replace(/[^0-9.\-]/g, ''))} />
          </label>
          <label className="field">
            <span className="field-label">سود / زیان (USDT)</span>
            <input className="field-input mono" inputMode="decimal" value={pnl}
              onChange={(e) => setPnl(e.target.value.replace(/[^0-9.\-]/g, ''))} />
          </label>
          <label className="field">
            <span className="field-label">یادداشت داخلی</span>
            <textarea className="field-input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <button className="btn btn-primary btn-sm w-full" disabled={saving} onClick={save}>
            {saving ? 'در حال ذخیره…' : 'ذخیره'}
          </button>
        </div>
      )}
    </div>
  );
}

