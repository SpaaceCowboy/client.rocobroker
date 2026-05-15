'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Loading } from '@/components/Loading';

type Provider = {
  _id: string;
  name: string;
  return: number | string;
  performanceFee: number | string;
  ageDays: number;
  maxDrawdown?: number | string;
  winrate?: number | string;
  totalTrades?: number;
};

type Enrollment = {
  _id: string;
  providerId: string;
  status: 'inactive' | 'active' | 'suspended';
  balance: number | string;
  pnl: number | string;
  profitThisMonth: number | string;
  profitPrevMonth: number | string;
  feeThisMonth: number | string;
  feePrevMonth: number | string;
  copiedPositions: number;
  createdAt: string;
  providerRef?: Provider | null;
};

const statusFa: Record<string, string> = {
  inactive: 'در انتظار تایید',
  active: 'فعال',
  suspended: 'معلق',
};
const statusChip: Record<string, string> = {
  inactive: 'status-pending',
  active: 'status-done',
  suspended: 'status-denied',
};

function fmt(n: number | string | undefined, decimals = 2) {
  const v = Number(n ?? 0);
  return v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export default function AccountSocialTradingPage() {
  const [me, setMe] = useState<any>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [enrolling, setEnrolling] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api('/api/auth/me').then((r) => setMe(r.user)).catch(() => {});
  }, []);

  const load = useCallback(() => {
    Promise.all([
      api('/api/providers').then((r) => setProviders(r.providers || [])).catch(() => {}),
      api('/api/social-trading/me').then((r) => setEnrollments(r.accounts || [])).catch(() => {}),
    ]).finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (me?.kycStatus === 'approved') load();
    else if (me) setLoaded(true);
  }, [me, load]);

  if (!me || !loaded) return <Loading text="در حال بارگذاری…" />;

  if (me.kycStatus !== 'approved') {
    return (
      <div className="sheet sheet-pad">
        <h2 className="text-xl font-semibold mb-3">معاملات اجتماعی</h2>
        <p className="text-sm text-[var(--ink-3)] leading-7 mb-4">
          برای دسترسی به این بخش، احراز هویت شما باید تایید شده باشد.
        </p>
        <Link href="/account/kyc" className="btn btn-primary btn-sm">مشاهده وضعیت احراز هویت ←</Link>
      </div>
    );
  }

  async function enroll(providerId: string, providerName: string) {
    if (!window.confirm(`درخواست افتتاح حساب نزد «${providerName}» ثبت شود؟ پس از ثبت، پشتیبانی درخواست شما را بررسی می‌کند.`)) return;
    setEnrolling(providerId);
    try {
      await api('/api/social-trading/me/enroll', { method: 'POST', json: { providerId } });
      load();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setEnrolling(null);
    }
  }

  const enrolledIds = new Set(enrollments.map((e) => e.providerId));
  const available = providers.filter((p) => !enrolledIds.has(p._id));

  return (
    <div className="space-y-8">
      <div className="sheet sheet-pad">
        <h2 className="text-xl font-semibold mb-1">اشتراک‌های من</h2>
        <p className="text-sm text-[var(--ink-3)] leading-7 mb-6">
          فهرست ارائه‌دهندگانی که نزد آن‌ها حساب باز کرده‌اید. تراز و سود/زیان توسط پشتیبانی هر ۲۴ ساعت یک‌بار به‌روزرسانی می‌شود.
        </p>

        {enrollments.length === 0 ? (
          <p className="text-sm text-[var(--ink-3)]">هنوز در هیچ ارائه‌دهنده‌ای حساب باز نکرده‌اید.</p>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {enrollments.map((e) => {
              const ret = e.providerRef?.return ?? 0;
              return (
                <div key={e._id} className="sheet sheet-pad">
                  <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                    <h3 className="text-base font-semibold">{e.providerRef?.name || '—'}</h3>
                    <span className={`chip ${statusChip[e.status]}`}>{statusFa[e.status]}</span>
                  </div>
                  <dl className="text-sm border-t border-[var(--line)] pt-2">
                    <Stat label="Balance" value={fmt(e.balance)} />
                    <Stat label="Max Drawdown" value={`${fmt(e.providerRef?.maxDrawdown)}%`} />
                    <Stat label="Winrate" value={`${fmt(e.providerRef?.winrate)}%`} />
                    <Stat label="Total Trades" value={String(e.providerRef?.totalTrades ?? 0)} />
                    <Stat label="Profit (this / prev)" value={`${fmt(e.profitThisMonth)} / ${fmt(e.profitPrevMonth)}`} />
                    <Stat label="Performance Fee (this / prev)" value={`${fmt(e.feeThisMonth)} / ${fmt(e.feePrevMonth)}`} />
                    <Stat label="Copied Positions" value={String(e.copiedPositions ?? 0)} />
                    <Stat label="Return" value={`${fmt(ret)}%`} />
                  </dl>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="sheet sheet-pad">
        <h2 className="text-xl font-semibold mb-1">ارائه‌دهندگان قابل انتخاب</h2>
        <p className="text-sm text-[var(--ink-3)] leading-7 mb-6">
          برای افتتاح حساب جدید نزد یک ارائه‌دهنده، روی دکمه «افتتاح حساب» کلیک کنید. درخواست شما توسط پشتیبانی بررسی می‌شود.
        </p>

        {available.length === 0 ? (
          <p className="text-sm text-[var(--ink-3)]">
            {providers.length === 0 ? 'در حال حاضر ارائه‌دهنده‌ای موجود نیست.' : 'در همه‌ی ارائه‌دهندگان فعال حساب باز کرده‌اید.'}
          </p>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {available.map((p) => (
              <div key={p._id} className="sheet sheet-pad">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <h3 className="text-base font-semibold">{p.name}</h3>
                  <button
                    className="btn btn-primary btn-sm"
                    disabled={enrolling === p._id}
                    onClick={() => enroll(p._id, p.name)}
                  >
                    {enrolling === p._id ? 'در حال ثبت…' : 'افتتاح حساب'}
                  </button>
                </div>
                <dl className="text-sm border-t border-[var(--line)] pt-2">
                  <Stat label="Return" value={`${fmt(p.return)}%`} />
                  <Stat label="Performance Fee" value={`${fmt(p.performanceFee, 0)}%`} />
                  <Stat label="Age (days)" value={String(p.ageDays ?? 0)} />
                </dl>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-xs text-[var(--ink-3)] text-center">
        برای واریز و برداشت به <Link className="link" href="/social-trading">صفحه سوشال تریدینگ</Link> بروید.
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div dir="ltr" className="flex items-baseline justify-between py-1.5 border-b border-[var(--line)] last:border-b-0">
      <dt className="text-[var(--ink-3)]">{label}</dt>
      <dd className="font-semibold mono">{value}</dd>
    </div>
  );
}
