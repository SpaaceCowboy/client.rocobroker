'use client';
import { confirmAction } from '@/components/dashboard/ConfirmActionHost';
import { Suspense, type ReactNode, useEffect, useRef, useState } from 'react';
import { useCustomerResources } from '@/hooks/useCustomerResources';
import { CustomerSectionState } from '@/components/dashboard/CustomerSectionState';
import { useParams, useRouter, usePathname, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { io, Socket } from 'socket.io-client';
import { api, API, fileUrl, getToken, handleAuthInvalidate } from '@/lib/api';
import { Avatar } from '@/components/Avatar';
import { Brand } from '@/components/Header';
import { ThemeToggle } from '@/components/ThemeToggle';
import { formatMessageTime } from '@/lib/time';
import { ClientAccountList } from '@/components/ClientAccountList';
import { ticketStatusFa, ticketStatusColor } from '@/components/dashboard/labels';
import { AuditTimeline } from '@/components/AuditTimeline';
import { CustomerTasks } from '@/components/dashboard/CustomerTasks';
import { displayName } from '@/lib/staff';
import { Share2 } from 'lucide-react';
import { STAFF_CHAT_AVAILABLE, staffChatShareUrl } from '@/lib/staffChatShare';
import { formatDecimal, formatNumber } from '@/lib/format';
import { amountError, canonAmount, countError, parseAmount, parseCount, sameAmount } from '@/lib/amount';
import { AmountField } from '@/components/dashboard/AmountField';
import { ConfirmChangeModal, type ChangeRow } from '@/components/dashboard/ConfirmChangeModal';

const kycStatusFa: Record<string, string> = {
  not_submitted: 'ثبت نشده',
  pending: 'در انتظار',
  approved: 'تایید‌شده',
  rejected: 'رد‌شده',
};
const networkFa: Record<string, string> = { erc20: 'ERC20', trc20: 'TRC20', bep20: 'BEP20' };
const stStatusFa: Record<string, string> = { inactive: 'غیرفعال', active: 'فعال', suspended: 'معلق' };

const profileTabs = [
  ['profile', 'پروفایل'], ['kyc', 'احراز هویت'], ['financial', 'حساب‌ها و مالی'],
  ['tickets', 'تیکت‌ها'], ['chat', 'گفتگو'], ['activity', 'یادداشت‌ها و فعالیت'],
] as const;
type ProfileTab = typeof profileTabs[number][0];

export default function CustomerProfilePage() {
  const params = useParams<{ id: string }>();
  return <Suspense fallback={null}><CustomerProfileContent key={params.id} /></Suspense>;
}

function RetainedPanel({ id, active, children }: { id: ProfileTab; active: ProfileTab; children: ReactNode }) {
  const [visited, setVisited] = useState(active === id);
  useEffect(() => { if (active === id) setVisited(true); }, [active, id]);
  return <div id={`customer-panel-${id}`} role="tabpanel" aria-labelledby={`customer-tab-${id}`} hidden={active !== id} tabIndex={0}>
    {(visited || active === id) && children}
  </div>;
}

function CustomerProfileContent() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const customerId = params?.id;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab: ProfileTab = profileTabs.find(([id]) => id === requestedTab)?.[0] || 'profile';
  function selectTab(tab: ProfileTab) {
    const query = new URLSearchParams(searchParams.toString());
    query.set('tab', tab);
    router.push(`${pathname}?${query}`, { scroll: false });
  }


  const [me, setMe] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [kyc, setKyc] = useState<any>(null);
  const [wallet, setWallet] = useState<any>(null);
  const [socialAccounts, setSocialAccounts] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [chatRoom, setChatRoom] = useState<any>(null);
  const [latestTask, setLatestTask] = useState<any>(null);

  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    api('/api/auth/me')
      .then((r) => {
        if (!['support', 'admin'].includes(r.user.role)) { router.push('/'); return; }
        setMe(r.user);
      })
      .catch(() => router.push('/login'));
  }, [router]);

  const { states, retry } = useCustomerResources(customerId, {
    user: { path: `/api/users/${customerId}`, apply: r => setUser(r.user) },
    kyc: { path: `/api/kyc/user/${customerId}`, apply: r => setKyc(r.submissions[0] || null) },
    wallet: { path: `/api/wallet/user/${customerId}`, apply: r => setWallet(r.wallet) },
    social: { path: `/api/social-trading/user/${customerId}`, apply: r => setSocialAccounts(r.accounts) },
    tickets: { path: `/api/tickets?clientId=${customerId}&limit=50`, apply: r => setTickets(r.tickets) },
    messages: { path: `/api/chat/${customerId}`, apply: r => setMessages(r.messages) },
    agents: { path: '/api/chat/agents', apply: r => setAgents(r.agents) },
    room: { path: `/api/chat/rooms/by-client/${customerId}`, apply: r => setChatRoom(r.room) },
    tasks: { path: `/api/tasks?customerId=${customerId}&limit=1`, apply: r => setLatestTask(r.tasks[0] || null) },
  }, !!me);

  if (!me) return null;

  const name = user ? [user.firstName, user.lastName].filter(Boolean).join(' ') || 'کاربر' : '';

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
      <header className="border-b border-[var(--line)]">
        <div className="portal-container pt-5 flex items-center justify-between">
          <div className="flex items-baseline gap-4">
            <Brand />
            <span className="eyebrow hidden md:inline">پروفایل کاربر</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard" className="btn-ghost">→ بازگشت به داشبورد</Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main id="portal-content" tabIndex={-1} className="portal-container py-10 space-y-8">
        <CustomerSectionState state={states.user} retry={() => retry('user')}><span /></CustomerSectionState>

        {user && states.user === 'ready' && (
          <>
            <section className="flex items-center gap-4 min-w-0">
              <Avatar name={name} size={64} />
              <div className="flex-1 min-w-0 break-words">
                <h1 className="text-2xl font-semibold">{name}</h1>
                <p className="text-xs text-[var(--ink-3)] mono mt-1">
                  {user.mobile}{user.email && ` · ${user.email}`}
                </p>
              </div>
              {STAFF_CHAT_AVAILABLE && <button
                type="button"
                className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
                onClick={() => router.push(staffChatShareUrl({ type: 'customer', id: customerId!, label: `مشتری: ${name}` }))}
              >
                <Share2 size={13} strokeWidth={1.8} /> اشتراک در گفتگو
              </button>}
            </section>

            <div className="customer-profile-tabs" role="tablist" aria-label="بخش‌های پروفایل مشتری" onKeyDown={(event) => {
              const index = profileTabs.findIndex(([id]) => id === activeTab);
              let next = index;
              if (event.key === 'ArrowLeft') next = (index + 1) % profileTabs.length;
              else if (event.key === 'ArrowRight') next = (index - 1 + profileTabs.length) % profileTabs.length;
              else if (event.key === 'Home') next = 0;
              else if (event.key === 'End') next = profileTabs.length - 1;
              else return;
              event.preventDefault();
              const tab = profileTabs[next][0];
              document.getElementById(`customer-tab-${tab}`)?.focus();
              selectTab(tab);
            }}>
              {profileTabs.map(([id, label]) => <button key={id} type="button" role="tab" id={`customer-tab-${id}`} aria-controls={`customer-panel-${id}`} aria-selected={activeTab === id} tabIndex={activeTab === id ? 0 : -1} onClick={() => selectTab(id)}>{label}</button>)}
            </div>
            <RetainedPanel id="profile" active={activeTab}>
            <Section title="اطلاعات شخصی">
              <ProfileEditor
                user={user}
                onSaved={(u) => setUser(u)}
              />
            </Section>

            {me.role === 'admin' && (
              <Section title="اطلاعات ورود">
                <CredentialsBlock
                  user={user}
                  onSaved={(u) => setUser(u)}
                />
              </Section>
            )}

            </RetainedPanel>
            <RetainedPanel id="kyc" active={activeTab}>
            <Section title="مدارک KYC"><CustomerSectionState state={states.kyc} retry={() => retry('kyc')}>
              <KycBlock
                kyc={kyc}
                user={user}
                onReviewed={(freshKyc, freshUser) => {
                  setKyc(freshKyc);
                  if (freshUser) setUser(freshUser);
                }}
              />
            </CustomerSectionState></Section>

            </RetainedPanel>
            <RetainedPanel id="financial" active={activeTab}>
            <Section title={`حساب‌های معاملاتی (${(user.clientAccounts || []).length})`}>
              <ClientAccountList
                accounts={user.clientAccounts || []}
                onStatusChange={changeAccountStatus}
                onShareAccount={STAFF_CHAT_AVAILABLE ? (account) => router.push(staffChatShareUrl({
                  type: 'account_request',
                  id: account.id || account._id || '',
                  label: `درخواست حساب ${account.accountType} — ${name}`,
                })) : undefined}
              />
            </Section>

            <Section title="کیف‌پول"><CustomerSectionState state={states.wallet} retry={() => retry('wallet')}>
              <WalletEditor
                customerId={customerId!}
                wallet={wallet}
                onSaved={setWallet}
              />
            </CustomerSectionState></Section>

            <Section title="سوشال تریدینگ"><CustomerSectionState state={states.social} retry={() => retry('social')}>
              {socialAccounts.length === 0 ? (
                <p className="text-xs text-[var(--ink-3)]">حساب سوشال تریدینگی ثبت نشده.</p>
              ) : (
                <div className="space-y-3">
                  {socialAccounts.map((acc) => (
                    <SocialEditor
                      key={acc._id || acc.id}
                      customerId={customerId!}
                      account={acc}
                      onSaved={(fresh) =>
                        setSocialAccounts((prev) =>
                          prev.map((a) =>
                            (a._id || a.id) === (fresh._id || fresh.id) ? fresh : a,
                          ),
                        )
                      }
                      onRemoved={(removedId) =>
                        setSocialAccounts((prev) =>
                          prev.filter((a) => (a._id || a.id) !== removedId),
                        )
                      }
                    />
                  ))}
                </div>
              )}
            </CustomerSectionState></Section>

            </RetainedPanel>
            <RetainedPanel id="tickets" active={activeTab}>
            <Section title={`تیکت‌ها (${tickets.length})`}><CustomerSectionState state={states.tickets} retry={() => retry('tickets')}><CustomerSectionState state={states.agents} retry={() => retry('agents')}>
              <NewTicketForCustomer
                customerId={customerId!}
                onCreated={(t) => setTickets((prev) => [t, ...prev])}
              />
              {tickets.length === 0 ? (
                <p className="text-xs text-[var(--ink-3)] mt-3">تیکتی ندارد.</p>
              ) : (
                <div className="space-y-3 mt-3">
                  {tickets.map((t) => (
                    <TicketCard
                      key={t._id || t.id}
                      ticket={t}
                      me={me}
                      agents={agents}
                      onChanged={(fresh) =>
                        setTickets((prev) =>
                          prev.map((x) =>
                            (x._id || x.id) === (fresh._id || fresh.id) ? { ...x, ...fresh } : x,
                          ),
                        )
                      }
                    />
                  ))}
                </div>
              )}
            </CustomerSectionState></CustomerSectionState></Section>

            </RetainedPanel>
            <RetainedPanel id="chat" active={activeTab}>
            <Section title="چت"><CustomerSectionState state={states.room} retry={() => retry('room')}><CustomerSectionState state={states.messages} retry={() => retry('messages')}>
              <ChatBlock
                customerId={customerId!}
                me={me}
                room={chatRoom}
                initialMessages={messages}
                onRoomChange={setChatRoom}
              />
            </CustomerSectionState></CustomerSectionState></Section>

            </RetainedPanel>
            <RetainedPanel id="activity" active={activeTab}>
            <CustomerSectionState state={states.tasks} retry={() => retry('tasks')}>{latestTask && (
              <a
                href={`/dashboard?tab=internal_notes&taskId=${latestTask._id}`}
                className="list-item block w-full"
              >
                <div className="eyebrow mb-1 text-[var(--ink-3)]">آخرین یادداشت داخلی</div>
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-sm">{latestTask.title}</div>
                  <div className="eyebrow text-[var(--ink-3)]">{formatMessageTime(latestTask.updatedAt)}</div>
                </div>
              </a>
            )}

            </CustomerSectionState>
            <Section title="یادداشت‌های داخلی">
              <CustomerTasks customerId={customerId!} />
            </Section>

            <Section title="تاریخچه عملیات">
              <AuditTimeline endpoint={`/api/users/${customerId}/audit`} />
            </Section>
            </RetainedPanel>
          </>
        )}
      </main>
    </>
  );
}

const newTicketCategoryFa: Record<string, string> = {
  general: 'عمومی', technical: 'فنی', financial: 'مالی',
  social_trading: 'افتتاح حساب سوشال تریدینگ', kyc: 'احراز هویت',
  deposit: 'واریز', withdraw: 'برداشت', other: 'سایر',
};

function NewTicketForCustomer({
  customerId,
  onCreated,
}: {
  customerId: string;
  onCreated: (t: any) => void;
}) {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('general');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const reset = () => {
    setSubject(''); setBody(''); setCategory('general'); setFile(null); setErr('');
  };

  const submit = async () => {
    if (!subject.trim() || !body.trim()) {
      setErr('موضوع و توضیحات الزامی است');
      return;
    }
    setBusy(true); setErr('');
    try {
      const fd = new FormData();
      fd.append('clientId', customerId);
      fd.append('subject', subject);
      fd.append('body', body);
      fd.append('category', category);
      if (file) fd.append('attachment', file);
      const r = await api('/api/tickets', { method: 'POST', form: fd });
      onCreated(r.ticket);
      setOpen(false);
      reset();
    } catch (e: any) {
      setErr(e.message || 'خطا در ثبت تیکت');
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>
        + ثبت تیکت جدید برای کاربر
      </button>
    );
  }

  return (
    <div className="border border-[var(--line)] rounded p-3 space-y-2">
      <div className="text-xs text-[var(--ink-3)]">تیکت جدید برای این کاربر باز می‌شود و به شما اختصاص می‌یابد.</div>
      <input
        className="field-input"
        placeholder="موضوع"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
      />
      <select
        className="field-input"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
      >
        {Object.entries(newTicketCategoryFa).map(([k, v]) => (
          <option key={k} value={k}>{v}</option>
        ))}
      </select>
      <textarea
        className="field-input"
        placeholder="توضیحات"
        rows={4}
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <input
        type="file"
        className="text-xs"
        onChange={(e) => setFile(e.target.files?.[0] || null)}
      />
      {err && <div className="text-xs text-[var(--status-denied)]">{err}</div>}
      <div className="flex gap-2">
        <button className="btn btn-primary btn-sm" disabled={busy} onClick={submit}>
          {busy ? '...' : 'ارسال'}
        </button>
        <button
          className="btn btn-ghost btn-sm"
          disabled={busy}
          onClick={() => { setOpen(false); reset(); }}
        >
          انصراف
        </button>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="eyebrow mb-3">{title}</div>
      <div className="border-t border-[var(--line)] pt-4">{children}</div>
    </section>
  );
}

function Info({ label, value, full }: { label: string; value: any; full?: boolean }) {
  return (
    <div className={full ? 'col-span-full' : ''}>
      <div className="text-[10px] text-[var(--ink-3)] mb-1 uppercase tracking-wider">{label}</div>
      <div className="text-sm">{value || '—'}</div>
    </div>
  );
}

function CredentialsBlock({
  user,
  onSaved,
}: {
  user: any;
  onSaved: (u: any) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [email, setEmail] = useState<string>(user.email || '');
  const [mobile, setMobile] = useState<string>(user.mobile || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setEmail(user.email || '');
    setMobile(user.mobile || '');
  }, [user._id, user.id, user.email, user.mobile]);

  const dirty = email.trim().toLowerCase() !== (user.email || '').toLowerCase()
    || mobile.trim() !== (user.mobile || '');

  async function submit() {
    setErr(''); setBusy(true);
    try {
      const body: any = {};
      if (email.trim().toLowerCase() !== (user.email || '').toLowerCase()) body.email = email.trim();
      if (mobile.trim() !== (user.mobile || '')) body.mobile = mobile.trim();
      const r = await api(`/api/users/${user._id || user.id}/credentials`, {
        method: 'PATCH',
        json: body,
      });
      onSaved(r.user);
      setEditing(false);
      setConfirming(false);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-end mb-3">
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => { setEditing((v) => !v); setErr(''); }}
          disabled={busy}
        >
          {editing ? 'انصراف' : 'ویرایش'}
        </button>
      </div>

      {err && !confirming && <div className="alert mb-3">{err}</div>}

      {!editing ? (
        <div className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm">
          <Info label="ایمیل" value={user.email} />
          <Info label="موبایل" value={user.mobile} />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="alert" style={{ background: 'var(--bg-elevated)' }}>
            ⚠ تغییر این فیلدها کاربر را از همه نشست‌های فعال خارج می‌کند.
          </div>
          <label className="field">
            <span className="field-label">ایمیل</span>
            <input
              className="field-input mono"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">موبایل</span>
            <input
              className="field-input mono"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="09xxxxxxxxx"
            />
          </label>
          <button
            className="btn btn-primary btn-sm w-full"
            disabled={busy || !dirty}
            onClick={() => { setErr(''); setConfirming(true); }}
          >
            ذخیره و خروج اجباری کاربر
          </button>
        </div>
      )}

      {confirming && <ConfirmChangeModal
        title="تایید تغییر اطلاعات ورود" description="اطلاعات ورود تغییر می‌کند، نشست‌های فعال کاربر قطع می‌شوند و او یک اعلان دریافت می‌کند."
        changes={[
          ...(email.trim().toLowerCase() !== (user.email || '').toLowerCase() ? [{ label: 'ایمیل', before: user.email || '—', after: email.trim() || '—', ltr: true }] : []),
          ...(mobile.trim() !== (user.mobile || '') ? [{ label: 'موبایل', before: user.mobile || '—', after: mobile.trim() || '—', ltr: true }] : []),
        ]}
        busy={busy} error={err} requireReason={false} confirmLabel="تایید و اعمال"
        onConfirm={submit} onCancel={() => setConfirming(false)}
      />}

    </div>
  );
}

function KycBlock({
  kyc,
  user,
  onReviewed,
}: {
  kyc: any;
  user: any;
  onReviewed: (kyc: any, user?: any) => void;
}) {
  const [showModal, setShowModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const canRetrigger = !!kyc && kyc.status !== 'rejected';

  async function submit(reason: string) {
    if (!kyc || !reason.trim()) return;
    setErr(''); setBusy(true);
    try {
      const r = await api(`/api/kyc/${kyc._id || kyc.id}/review`, {
        method: 'POST',
        json: { decision: 'rejected', reason: reason.trim() },
      });
      onReviewed(
        r.kyc,
        { ...user, kycStatus: 'rejected' },
      );
      setShowModal(false);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {kyc ? (
        <div className="grid grid-cols-3 gap-3">
          {(['idCardFront', 'idCardBack', 'selfieWithId'] as const).map((k) =>
            kyc[k] ? (
              <a key={k} href={fileUrl(kyc[k])} target="_blank" rel="noreferrer">
                <img
                  src={fileUrl(kyc[k])}
                  alt={k}
                  className="w-full h-32 object-cover rounded border border-[var(--line)]"
                />
              </a>
            ) : null,
          )}
        </div>
      ) : (
        <p className="text-xs text-[var(--ink-3)]">مدرکی ثبت نشده.</p>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-[var(--line)]">
        <span className="text-xs text-[var(--ink-3)]">
          وضعیت: {kycStatusFa[user.kycStatus] || user.kycStatus}
          {kyc?.rejectionReason && ` · «${kyc.rejectionReason}»`}
        </span>
        {canRetrigger && (
          <button
            className="btn btn-outline btn-sm"
            onClick={() => setShowModal(true)}
          >
            درخواست اصلاح KYC
          </button>
        )}
      </div>

      {showModal && <ConfirmChangeModal
        title="درخواست اصلاح KYC" description="وضعیت کاربر به ردشده تغییر می‌کند و از او خواسته می‌شود مدارک را دوباره ارسال کند."
        changes={[]} busy={busy} error={err} destructive confirmLabel="ارسال درخواست اصلاح"
        reasonLabel="دلیل (به کاربر نمایش داده می‌شود)" reasonHint="این دلیل در اعلان کاربر نمایش داده می‌شود."
        onConfirm={submit} onCancel={() => setShowModal(false)}
      />}

    </div>
  );
}

function ChatBlock({
  customerId,
  me,
  room,
  initialMessages,
  onRoomChange,
}: {
  customerId: string;
  me: any;
  room: any;
  initialMessages: any[];
  onRoomChange: (r: any) => void;
}) {
  const [messages, setMessages] = useState<any[]>(initialMessages);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const socketRef = useRef<Socket | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => { setMessages(initialMessages); }, [initialMessages]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const s = io(API, { auth: { token } });
    socketRef.current = s;
    s.on('auth:invalidate', handleAuthInvalidate);
    s.emit('join', customerId);
    s.on('message', (m: any) => {
      setMessages((prev) => (prev.some((x) => x._id === m._id || x.id === m.id) ? prev : [...prev, m]));
    });
    s.on('chat:denied', ({ message }: any) => setErr(message || 'ارسال ممکن نیست'));
    return () => { s.disconnect(); socketRef.current = null; };
  }, [customerId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const meId = me?._id || me?.id;
  const assigneeId = room?.assignedTo?._id || room?.assignedTo?.id || room?.assignedToId;
  const isMine = assigneeId === meId;
  const isAdmin = me?.role === 'admin';
  const closed = room?.status === 'closed';
  const canSend = !closed && (isMine || isAdmin);

  async function accept() {
    if (!room) return;
    setErr(''); setBusy(true);
    try {
      const r = await api(`/api/chat/rooms/${room._id || room.id}/accept`, { method: 'POST' });
      onRoomChange({ ...room, ...r.room, assignedTo: { _id: meId, id: meId, email: me?.email } });
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  function send() {
    const body = text.trim();
    if (!body || !canSend) return;
    setErr('');
    socketRef.current?.emit('message', { room: customerId, body });
    setText('');
  }

  if (!room) {
    return <p className="text-xs text-[var(--ink-3)]">چتی ندارد.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs text-[var(--ink-3)]">
          {closed
            ? 'بسته شده'
            : assigneeId
              ? `مسئول: ${room.assignedTo?.email || '—'}`
              : 'بدون مسئول'}
        </div>
        {!closed && !assigneeId && (
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={accept}>
            پذیرش
          </button>
        )}
      </div>

      {err && <div className="alert">{err}</div>}

      <div
        ref={scrollRef}
        className="border border-[var(--line)] rounded p-3 max-h-72 overflow-y-auto space-y-2"
      >
        {messages.length === 0 ? (
          <p className="text-xs text-[var(--ink-3)]">پیامی نیست.</p>
        ) : (
          messages.map((m) => {
            if (m.senderRole === 'system') {
              return (
                <div key={m._id || m.id} className="text-center text-xs text-[var(--ink-3)] py-1">
                  — {m.body} —
                </div>
              );
            }
            const isClient = m.senderRole === 'client';
            return (
              <div
                key={m._id || m.id}
                className={`text-sm border-r-2 pr-3 ${isClient ? 'border-[var(--line-strong)]' : 'border-[var(--accent)]'}`}
              >
                <div className="text-[10px] text-[var(--ink-3)] mb-1">
                  {isClient ? 'کاربر' : 'پشتیبانی'} · {formatMessageTime(m.createdAt)}
                </div>
                {m.body}
              </div>
            );
          })
        )}
      </div>

      {closed ? null : canSend ? (
        <div className="flex gap-2">
          <textarea
            className="field-input flex-1"
            style={{ minHeight: 42, maxHeight: 120, resize: 'none' }}
            rows={1}
            placeholder="پاسخ…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <button className="btn btn-primary btn-sm" onClick={send} disabled={!text.trim()}>
            ارسال
          </button>
        </div>
      ) : (
        <p className="text-xs text-[var(--ink-3)]">
          {assigneeId
            ? 'این چت به کارشناس دیگری اختصاص یافته (فقط خواندنی).'
            : 'برای پاسخ، ابتدا چت را پذیرش کنید.'}
        </p>
      )}
    </div>
  );
}

function TicketCard({
  ticket,
  me,
  agents,
  onChanged,
}: {
  ticket: any;
  me: any;
  agents: any[];
  onChanged: (fresh: any) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState('');
  const [transferTo, setTransferTo] = useState('');
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const id = ticket._id || ticket.id;
  const assigneeId = ticket.assignedTo?._id || ticket.assignedTo?.id || ticket.assignedToId;
  const meId = me?._id || me?.id;
  const isMine = assigneeId === meId;
  const canAct = me?.role === 'admin' || isMine;
  const closed = ['closed', 'resolved'].includes(ticket.status);

  async function call<T>(fn: () => Promise<T>) {
    setErr(''); setBusy(true);
    try { return await fn(); }
    catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  async function accept() {
    await call(async () => {
      const r = await api(`/api/tickets/${id}/accept`, { method: 'POST' });
      onChanged(r.ticket);
    });
  }

  async function transfer() {
    if (!transferTo) return;
    await call(async () => {
      const r = await api(`/api/tickets/${id}/transfer`, {
        method: 'POST', json: { toUserId: transferTo },
      });
      onChanged(r.ticket);
      setTransferTo('');
    });
  }

  async function setStatus(status: string) {
    await call(async () => {
      const r = await api(`/api/tickets/${id}/status`, {
        method: 'POST', json: { status },
      });
      onChanged(r.ticket);
    });
  }

  async function sendReply() {
    if (!reply.trim()) return;
    await call(async () => {
      const fd = new FormData();
      fd.append('body', reply);
      if (internal) fd.append('internal', 'true');
      const r = await api(`/api/tickets/${id}/reply`, { method: 'POST', form: fd });
      onChanged(r.ticket);
      setReply('');
      setInternal(false);
    });
  }

  return (
    <div className="border border-[var(--line)] rounded p-3">
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex-1 text-right"
        >
          <div className="font-semibold text-sm">{ticket.subject}</div>
          <div className="text-[11px] text-[var(--ink-3)] mt-1">
            {ticket.assignedTo
              ? `مسئول: ${displayName(ticket.assignedTo)}`
              : 'بدون مسئول'}
          </div>
        </button>
        <span className={`chip status-${ticketStatusColor[ticket.status]}`}>
          {ticketStatusFa[ticket.status] || ticket.status}
        </span>
        <Link
          href={`/dashboard?tab=tickets&jump=${id}`}
          className="btn btn-ghost btn-sm"
        >
          باز کردن
        </Link>
      </div>

      {open && (
        <div className="mt-3 pt-3 border-t border-[var(--line)] space-y-3">
          {err && <div className="alert">{err}</div>}

          {!assigneeId && (
            <button className="btn btn-primary btn-sm" disabled={busy} onClick={accept}>
              پذیرش
            </button>
          )}

          {canAct && !closed && (
            <>
              <div className="flex flex-wrap gap-2 items-center">
                <span className="eyebrow">وضعیت:</span>
                {['in_progress', 'escalated_tech', 'resolved', 'closed'].map((s) => (
                  <button
                    key={s}
                    className="btn btn-outline btn-sm"
                    disabled={busy || s === ticket.status}
                    onClick={() => setStatus(s)}
                  >
                    {ticketStatusFa[s]}
                  </button>
                ))}
              </div>

              <div className="flex gap-2 items-end">
                <label className="field flex-1">
                  <span className="field-label">واگذاری</span>
                  <select
                    className="field-input"
                    value={transferTo}
                    onChange={(e) => setTransferTo(e.target.value)}
                  >
                    <option value="">انتخاب…</option>
                    {agents
                      .filter((a) => (a._id || a.id) !== meId)
                      .map((a) => (
                        <option key={a._id || a.id} value={a._id || a.id}>
                          {displayName(a)}
                        </option>
                      ))}
                  </select>
                </label>
                <button
                  className="btn btn-outline btn-sm"
                  disabled={busy || !transferTo}
                  onClick={transfer}
                >
                  واگذاری
                </button>
              </div>

              <div className="space-y-2">
                <textarea
                  className="field-input"
                  rows={2}
                  placeholder={internal ? 'یادداشت داخلی…' : 'پاسخ سریع…'}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                />
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-[var(--ink-2)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={internal}
                      onChange={(e) => setInternal(e.target.checked)}
                    />
                    یادداشت داخلی
                  </label>
                  <button
                    className="btn btn-primary btn-sm"
                    disabled={busy || !reply.trim()}
                    onClick={sendReply}
                  >
                    ارسال
                  </button>
                </div>
              </div>
            </>
          )}

          {!canAct && !closed && (
            <p className="text-xs text-[var(--status-elevated)]">
              این تیکت به کارشناس دیگری اختصاص یافته (فقط خواندنی).
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const genderFa: Record<string, string> = { male: 'مرد', female: 'زن', other: 'سایر' };

function ProfileEditor({
  user,
  onSaved,
}: {
  user: any;
  onSaved: (u: any) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    firstName: user.firstName || '',
    lastName: user.lastName || '',
    nationalId: user.nationalId || '',
    gender: user.gender || '',
    birthDate: user.birthDate || '',
    country: user.country || '',
    address: user.address || '',
    rocoAccountNumber: user.rocoAccountNumber || '',
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setForm({
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      nationalId: user.nationalId || '',
      gender: user.gender || '',
      birthDate: user.birthDate || '',
      country: user.country || '',
      address: user.address || '',
      rocoAccountNumber: user.rocoAccountNumber || '',
    });
  }, [user._id, user.id]);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    setErr(''); setSaving(true);
    try {
      const r = await api(`/api/users/${user._id || user.id}/profile`, {
        method: 'PATCH',
        json: form,
      });
      onSaved(r.user);
      setEditing(false);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-end mb-3">
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setEditing((v) => !v)}
          disabled={saving}
        >
          {editing ? 'انصراف' : 'ویرایش'}
        </button>
      </div>

      {err && <div className="alert mb-3">{err}</div>}

      {!editing ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-y-3 gap-x-6 text-sm">
          <Info label="نام" value={user.firstName} />
          <Info label="نام خانوادگی" value={user.lastName} />
          <Info label="شناسه مشتری پلتفرم" value={user.externalClientId} />
          <Info label="کد ملی" value={user.nationalId} />
          <Info label="جنسیت" value={genderFa[user.gender] || user.gender} />
          <Info label="تاریخ تولد" value={user.birthDate} />
          <Info label="کشور" value={user.country} />
          <Info label="آدرس" value={user.address} full />
          <Info label="شماره اکانت Roco" value={user.rocoAccountNumber} />
          <Info label="وضعیت KYC" value={kycStatusFa[user.kycStatus]} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="field">
            <span className="field-label">نام</span>
            <input className="field-input" value={form.firstName}
              onChange={(e) => set('firstName', e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">نام خانوادگی</span>
            <input className="field-input" value={form.lastName}
              onChange={(e) => set('lastName', e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">کد ملی</span>
            <input className="field-input mono" value={form.nationalId}
              onChange={(e) => set('nationalId', e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">جنسیت</span>
            <select className="field-input" value={form.gender}
              onChange={(e) => set('gender', e.target.value)}>
              <option value="">—</option>
              <option value="male">مرد</option>
              <option value="female">زن</option>
              <option value="other">سایر</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">تاریخ تولد</span>
            <input className="field-input mono" type="date" value={form.birthDate}
              onChange={(e) => set('birthDate', e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">کشور</span>
            <input className="field-input" value={form.country}
              onChange={(e) => set('country', e.target.value)} />
          </label>
          <label className="field md:col-span-2">
            <span className="field-label">آدرس</span>
            <textarea className="field-input" rows={2} value={form.address}
              onChange={(e) => set('address', e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">شماره اکانت Roco</span>
            <input className="field-input mono" value={form.rocoAccountNumber}
              onChange={(e) => set('rocoAccountNumber', e.target.value)} />
          </label>
          <div className="md:col-span-2">
            <button className="btn btn-primary btn-sm w-full"
              disabled={saving} onClick={save}>
              {saving ? 'در حال ذخیره…' : 'ذخیره'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Display-only money: Persian digits, at least 2 decimals, up to 8 (the column's scale).
const usdt = (v: unknown) => `${formatDecimal(v as any ?? 0, 8, 2)} USDT`;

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
  const [platformBalance, setPlatformBalance] = useState<string>(canonAmount(wallet?.platformBalance));
  const [notes, setNotes] = useState<string>(wallet?.notes || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [touched, setTouched] = useState(false);
  const [confirm, setConfirm] = useState<ChangeRow[] | null>(null);

  useEffect(() => {
    setNetwork(wallet?.network || '');
    setAddress(wallet?.address || '');
    setPlatformBalance(canonAmount(wallet?.platformBalance));
    setNotes(wallet?.notes || '');
  }, [wallet?._id, wallet?.id]);

  // A balance change goes through a before → after confirmation with a required reason;
  // other edits save directly. A bad amount is rejected, never coerced to 0.
  function requestSave() {
    setTouched(true); setErr('');
    if (amountError(platformBalance)) return;
    const amount = parseAmount(platformBalance)!;
    if (sameAmount(amount, wallet?.platformBalance ?? 0)) { void commit(); return; }
    const rows: ChangeRow[] = [{ label: 'موجودی پلتفرم', before: usdt(wallet?.platformBalance ?? 0), after: usdt(amount) }];
    if ((wallet?.network || '') !== network) rows.push({ label: 'شبکه', before: networkFa[wallet?.network] || '—', after: networkFa[network] || '—' });
    if ((wallet?.address || '') !== address) rows.push({ label: 'آدرس کیف‌پول', before: wallet?.address || '—', after: address || '—', ltr: true });
    setConfirm(rows);
  }

  async function commit(reason?: string) {
    setErr(''); setSaving(true);
    try {
      const r = await api(`/api/wallet/user/${customerId}`, {
        method: 'PATCH',
        json: {
          network: network || null,
          address: address || null,
          platformBalance: parseAmount(platformBalance),
          notes: notes || null,
          ...(reason && { reason }),
        },
      });
      onSaved(r.wallet);
      setEditing(false); setConfirm(null); setTouched(false);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-end mb-3">
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => { setEditing((v) => !v); setTouched(false); setErr(''); }}
          disabled={saving}
        >
          {editing ? 'انصراف' : wallet ? 'ویرایش' : 'ایجاد'}
        </button>
      </div>

      {err && !confirm && <div className="alert mb-3">{err}</div>}

      {!editing ? (
        wallet ? (
          <div className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm">
            <Info label="شبکه" value={networkFa[wallet.network] || '—'} />
            <Info label="موجودی پلتفرم" value={usdt(wallet.platformBalance)} />
            <Info label="آدرس کیف‌پول" value={wallet.address || '—'} full />
            {wallet.notes && <Info label="یادداشت" value={wallet.notes} full />}
          </div>
        ) : (
          <p className="text-xs text-[var(--ink-3)]">کیف‌پولی ثبت نشده.</p>
        )
      ) : (
        <div className="space-y-3">
          <label className="field">
            <span className="field-label">شبکه</span>
            <select
              className="field-input"
              value={network}
              onChange={(e) => setNetwork(e.target.value)}
            >
              <option value="">—</option>
              <option value="erc20">ERC20</option>
              <option value="trc20">TRC20</option>
              <option value="bep20">BEP20</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">آدرس</span>
            <input
              className="field-input mono"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </label>
          <AmountField
            label="موجودی پلتفرم (USDT)"
            value={platformBalance}
            onChange={setPlatformBalance}
            error={touched ? amountError(platformBalance) : undefined}
          />
          <label className="field">
            <span className="field-label">یادداشت داخلی</span>
            <textarea
              className="field-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <button
            className="btn btn-primary btn-sm w-full"
            disabled={saving}
            onClick={requestSave}
          >
            {saving ? 'در حال ذخیره…' : 'ذخیره'}
          </button>
        </div>
      )}

      {confirm && (
        <ConfirmChangeModal
          title="تایید تغییر موجودی"
          description="موجودی پلتفرم این کاربر تغییر می‌کند و او یک اعلان دریافت می‌کند."
          changes={confirm}
          busy={saving}
          error={err}
          onConfirm={(reason) => commit(reason)}
          onCancel={() => { setConfirm(null); setErr(''); }}
        />
      )}
    </div>
  );
}

// Numeric fields of an enrollment, kept as text while editing so nothing is coerced.
const SOCIAL_MONEY = [
  ['balance', 'تراز'],
  ['profitThisMonth', 'سود این ماه'],
  ['profitPrevMonth', 'سود ماه قبل'],
  ['feeThisMonth', 'کارمزد این ماه'],
  ['feePrevMonth', 'کارمزد ماه قبل'],
] as const;
type SocialMoneyKey = (typeof SOCIAL_MONEY)[number][0];
type SocialFields = Record<SocialMoneyKey | 'copiedPositions', string>;

const socialFields = (a: any): SocialFields => ({
  balance: canonAmount(a.balance),
  profitThisMonth: canonAmount(a.profitThisMonth),
  profitPrevMonth: canonAmount(a.profitPrevMonth),
  feeThisMonth: canonAmount(a.feeThisMonth),
  feePrevMonth: canonAmount(a.feePrevMonth),
  copiedPositions: String(a.copiedPositions ?? 0),
});

function SocialEditor({
  customerId,
  account,
  onSaved,
  onRemoved,
}: {
  customerId: string;
  account: any;
  onSaved: (fresh: any) => void;
  onRemoved: (removedId: string) => void;
}) {
  const providerId = account.providerRef?._id || account.providerRef?.id || account.providerId;
  const providerName = account.providerRef?.name || '—';

  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<string>(account.status || 'inactive');
  const [f, setF] = useState<SocialFields>(() => socialFields(account));
  const [notes, setNotes] = useState<string>(account.notes || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [touched, setTouched] = useState(false);
  const [confirm, setConfirm] = useState<ChangeRow[] | null>(null);

  useEffect(() => {
    setStatus(account.status || 'inactive');
    setF(socialFields(account));
    setNotes(account.notes || '');
  }, [
    account._id, account.id, account.status, account.balance,
    account.profitThisMonth, account.profitPrevMonth,
    account.feeThisMonth, account.feePrevMonth,
    account.copiedPositions, account.notes,
  ]);

  const setField = (key: keyof SocialFields) => (v: string) => setF((prev) => ({ ...prev, [key]: v }));
  const fieldError = (key: keyof SocialFields) =>
    touched ? (key === 'copiedPositions' ? countError(f[key]) : amountError(f[key])) : undefined;

  async function patch(body: any) {
    setErr(''); setSaving(true);
    try {
      const r = await api(`/api/social-trading/user/${customerId}`, {
        method: 'PATCH',
        json: { providerId, ...body },
      });
      onSaved(r.account);
      setEditing(false); setConfirm(null); setTouched(false);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  // Same rule as the wallet: changed money fields need a confirmation with a reason.
  function editBody(reason?: string) {
    return {
      status,
      ...Object.fromEntries(SOCIAL_MONEY.map(([k]) => [k, parseAmount(f[k])])),
      copiedPositions: parseCount(f.copiedPositions),
      notes: notes || null,
      ...(reason && { reason }),
    };
  }

  function requestSave() {
    setTouched(true); setErr('');
    if ((Object.keys(f) as (keyof SocialFields)[]).some((k) => (k === 'copiedPositions' ? countError(f[k]) : amountError(f[k])))) return;
    const rows: ChangeRow[] = SOCIAL_MONEY
      .filter(([k]) => !sameAmount(parseAmount(f[k]), account[k] ?? 0))
      .map(([k, label]) => ({ label, before: usdt(account[k] ?? 0), after: usdt(parseAmount(f[k])) }));
    if (status !== (account.status || 'inactive')) rows.push({ label: 'وضعیت', before: stStatusFa[account.status] || '—', after: stStatusFa[status] || '—' });
    if (parseCount(f.copiedPositions) !== Number(account.copiedPositions ?? 0)) {
      rows.push({ label: 'پوزیشن‌های کپی شده', before: formatNumber(account.copiedPositions ?? 0), after: formatNumber(parseCount(f.copiedPositions)) });
    }
    if (!rows.length) { void patch(editBody()); return; }
    setConfirm(rows);
  }

  async function changeStatus(next: string) {
    const reason = await confirmAction({
      title: 'تایید تغییر وضعیت عضویت', description: `وضعیت عضویت کاربر در «${providerName}» تغییر می‌کند و به او اطلاع داده می‌شود.`,
      requireReason: true, changes: [{ label: 'وضعیت', before: stStatusFa[account.status], after: stStatusFa[next] }],
    });
    if (reason !== null) await patch({ status: next, reason });
  }

  async function remove() {
    if (await confirmAction({ description: `حذف کامل عضویت این کاربر در «${providerName}»؟ این عمل قابل بازگشت نیست.`, destructive: true, confirmLabel: 'تایید و حذف' }) === null) return;
    setErr(''); setSaving(true);
    try {
      await api(`/api/social-trading/user/${customerId}/${providerId}`, { method: 'DELETE' });
      onRemoved(account._id || account.id);
    } catch (e: any) {
      setErr(e.message);
      setSaving(false);
    }
  }

  return (
    <div className="border border-[var(--line)] rounded p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="font-semibold text-sm">{providerName}</div>
        <div className="flex items-center gap-2">
          <span className="eyebrow">{stStatusFa[account.status] || '—'}</span>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => { setEditing((v) => !v); setTouched(false); setErr(''); }}
            disabled={saving}
          >
            {editing ? 'انصراف' : 'ویرایش'}
          </button>
          {!editing && (
            <button
              className="btn btn-ghost btn-sm text-[var(--danger)]"
              onClick={remove}
              disabled={saving}
            >
              حذف
            </button>
          )}
        </div>
      </div>

      {err && !confirm && <div className="alert mb-3">{err}</div>}

      {!editing ? (
        <>
          <div className="grid grid-cols-2 gap-y-2 gap-x-6 text-sm">
            <Info label="تراز" value={usdt(account.balance)} />
            <Info
              label="سود (این ماه / ماه قبل)"
              value={`${formatDecimal(account.profitThisMonth ?? 0, 8, 2)} / ${formatDecimal(account.profitPrevMonth ?? 0, 8, 2)} USDT`}
            />
            <Info
              label="کارمزد (این ماه / ماه قبل)"
              value={`${formatDecimal(account.feeThisMonth ?? 0, 8, 2)} / ${formatDecimal(account.feePrevMonth ?? 0, 8, 2)} USDT`}
            />
            <Info label="پوزیشن‌های کپی شده" value={formatNumber(account.copiedPositions ?? 0)} />
            {account.notes && <Info label="یادداشت" value={account.notes} full />}
          </div>
          {account.status === 'inactive' && (
            <div className="flex gap-2 mt-3">
              <button
                className="btn btn-primary btn-sm"
                disabled={saving}
                onClick={() => changeStatus('active')}
              >
                تایید
              </button>
              <button
                className="btn btn-ghost btn-sm"
                disabled={saving}
                onClick={() => changeStatus('suspended')}
              >
                تعلیق عضویت
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3">
          <label className="field">
            <span className="field-label">وضعیت</span>
            <select
              className="field-input"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="inactive">غیرفعال</option>
              <option value="active">فعال</option>
              <option value="suspended">معلق</option>
            </select>
          </label>
          <AmountField label="تراز (USDT)" value={f.balance} onChange={setField('balance')} error={fieldError('balance')} />
          <div className="grid grid-cols-2 gap-3">
            <AmountField label="سود این ماه (USDT)" value={f.profitThisMonth} onChange={setField('profitThisMonth')} error={fieldError('profitThisMonth')} />
            <AmountField label="سود ماه قبل (USDT)" value={f.profitPrevMonth} onChange={setField('profitPrevMonth')} error={fieldError('profitPrevMonth')} />
            <AmountField label="کارمزد این ماه (USDT)" value={f.feeThisMonth} onChange={setField('feeThisMonth')} error={fieldError('feeThisMonth')} />
            <AmountField label="کارمزد ماه قبل (USDT)" value={f.feePrevMonth} onChange={setField('feePrevMonth')} error={fieldError('feePrevMonth')} />
          </div>
          <AmountField integer label="پوزیشن‌های کپی شده" value={f.copiedPositions} onChange={setField('copiedPositions')} error={fieldError('copiedPositions')} />
          <label className="field">
            <span className="field-label">یادداشت داخلی</span>
            <textarea
              className="field-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <button
            className="btn btn-primary btn-sm w-full"
            disabled={saving}
            onClick={requestSave}
          >
            {saving ? 'در حال ذخیره…' : 'ذخیره'}
          </button>
        </div>
      )}

      {confirm && (
        <ConfirmChangeModal
          title="تایید تغییر مقادیر مالی"
          description={`مقادیر مالی حساب این کاربر در «${providerName}» تغییر می‌کند.`}
          changes={confirm}
          busy={saving}
          error={err}
          onConfirm={(reason) => patch(editBody(reason))}
          onCancel={() => { setConfirm(null); setErr(''); }}
        />
      )}
    </div>
  );
}
