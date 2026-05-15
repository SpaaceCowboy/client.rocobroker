'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, getToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';

type Provider = {
  _id: string;
  name: string;
  balance: number;
  maxDrawdown: number | string;
  winrate: number | string;
  totalTrades: number;
  profitableTrades: number;
  losingTrades: number;
  ageDays: number;
  performanceFee: number;
};

type Enrollment = {
  _id: string;
  providerId: string;
  status: 'inactive' | 'active' | 'suspended';
  balance: number | string;
  profitThisMonth: number | string;
  copiedPositions: number;
  providerRef?: {
    name: string;
    maxDrawdown?: number | string;
    winrate?: number | string;
    totalTrades?: number;
  } | null;
};

function VerifiedShield({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Verified"
    >
      <path
        d="M12 2 4 5v6c0 5 3.4 9.5 8 11 4.6-1.5 8-6 8-11V5l-8-3z"
        fill="#759485"
        stroke="#759485"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="m8.5 12.2 2.4 2.4 4.6-4.8"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

function fmtNum(n: number | string | undefined, decimals = 2) {
  const v = Number(n ?? 0);
  return v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

type StatField = {
  key: keyof Provider;
  label: string;
  suffix?: string;
  decimals?: number;
  pctOf?: keyof Provider;
};

const STATS: StatField[] = [
  { key: 'balance', label: 'Balance' },
  { key: 'maxDrawdown', label: 'Max Drawdown', suffix: '%', decimals: 2 },
  { key: 'winrate', label: 'Winrate', suffix: '%', decimals: 2 },
  { key: 'totalTrades', label: 'Total Trades' },
  { key: 'profitableTrades', label: 'Profitable Trades', pctOf: 'totalTrades' },
  { key: 'losingTrades', label: 'Losing Trades', pctOf: 'totalTrades' },
  { key: 'ageDays', label: 'Age (days)' },
  { key: 'performanceFee', label: 'Performance Fee', suffix: '%' },
];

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

function formatStat(p: Provider, f: StatField): string {
  const n = Number(p[f.key] ?? 0);
  const decimals = f.decimals ?? 0;
  const v = n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  if (f.pctOf) {
    const total = Number(p[f.pctOf] ?? 0);
    const pct = total > 0 ? (n / total) * 100 : 0;
    return `${v} (${pct.toFixed(1)}%)`;
  }
  return f.suffix ? `${v}${f.suffix}` : v;
}

export default function SocialTradingPage() {
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [meLoaded, setMeLoaded] = useState(false);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [enrolling, setEnrolling] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.push('/client-login');
      return;
    }
    api('/api/auth/me')
      .then((r) => setMe(r.user))
      .catch(() => router.push('/client-login'))
      .finally(() => setMeLoaded(true));
  }, [router]);

  const loadCatalogue = useCallback(() => {
    api('/api/providers').then((r) => setProviders(r.providers || [])).catch(() => {});
    api('/api/social-trading/me').then((r) => setEnrollments(r.accounts || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (me?.kycStatus === 'approved') loadCatalogue();
  }, [me, loadCatalogue]);

  if (!meLoaded) return <div className="min-h-screen" />;

  if (me && me.kycStatus !== 'approved') {
    return (
      <>
        <SiteHeader userRole="client" right={<Link href="/" className="eyebrow hover:text-[var(--ink)]"> صفحه اصلی  ↗</Link>} />
        <main className="max-w-3xl mx-auto px-6 md:px-10 py-16 text-center">
          <BackButton to="/" />
          <div className="eyebrow mb-4">سوشال تریدینگ</div>
          <h1 className="text-3xl md:text-4xl font-medium mb-6">دسترسی محدود</h1>
          <p className="text-[var(--ink-2)] mb-8 leading-8">
            برای استفاده از سوشال تریدینگ ابتدا باید احراز هویت خود را تکمیل کنید.
          </p>
          <Link href="/kyc" className="btn btn-primary">شروع احراز هویت ←</Link>
        </main>
      </>
    );
  }

  async function enroll(providerId: string) {
    setEnrolling(providerId);
    try {
      await api('/api/social-trading/me/enroll', { method: 'POST', json: { providerId } });
      loadCatalogue();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setEnrolling(null);
    }
  }

  const enrollmentByProvider = new Map(enrollments.map((a) => [a.providerId, a]));

  return (
    <>
      <SiteHeader userRole="client" right={<Link href="/" className="eyebrow hover:text-[var(--ink)]">  صفحه اصلی  ↗</Link>} />
      <main className="max-w-5xl mx-auto px-6 md:px-10 py-12 md:py-16">
        <BackButton to="/" />
        <div className="eyebrow mb-4">سوشال تریدینگ</div>
        <h1 className="text-3xl md:text-5xl font-medium leading-tight mb-3">
          سوشال <span className="display-i">تریدینگ</span>
        </h1>
        <p className="text-sm text-[var(--ink-2)] leading-7 mt-2 max-w-2xl">
        پروفایل ارائه‌دهندگان را به دقت مرور کنید و ارائه دهنده مورد نظر خود را دنبال کنید . تراز و سود/زیان توسط پشتیبانی هر ۲۴ ساعت یک‌بار به‌روزرسانی می‌شود.
        </p>

        {/* My subscriptions strip */}
        {enrollments.length > 0 && (
          <section className="mt-10">
            <div className="flex items-baseline justify-between mb-4 flex-wrap gap-2">
              <h2 className="text-xl font-semibold">اشتراک‌های من</h2>
              <Link href="/account/social-trading" className="eyebrow hover:text-[var(--ink)]">
                مدیریت کامل ←
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {enrollments.map((e) => (
                <div key={e._id} className="sheet sheet-pad">
                  <div className="flex items-start justify-between flex-wrap gap-2 mb-3">
                    <div>
                      <h3 className="text-sm font-semibold flex items-center gap-1.5">
                        <VerifiedShield size={14} />
                        <span>{e.providerRef?.name || '—'}</span>
                      </h3>
                      <div dir="ltr" className="text-[10px] font-semibold tracking-wide uppercase mt-0.5" style={{ color: '#759485' }}>
                        Verified Live Account
                      </div>
                    </div>
                    <span className={`chip ${statusChip[e.status]}`}>{statusFa[e.status]}</span>
                  </div>
                  <dl className="text-xs space-y-1.5">
                    <div dir="ltr" className="flex items-baseline justify-between">
                      <dt className="text-[var(--ink-3)]">Balance</dt>
                      <dd className="font-semibold mono" style={{ color: '#193247' }}>{fmtNum(e.balance)}</dd>
                    </div>
                    <div dir="ltr" className="flex items-baseline justify-between">
                      <dt className="text-[var(--ink-3)]">Max Drawdown</dt>
                      <dd className="font-semibold mono" style={{ color: '#759485' }}>{fmtNum(e.providerRef?.maxDrawdown)}%</dd>
                    </div>
                    <div dir="ltr" className="flex items-baseline justify-between">
                      <dt className="text-[var(--ink-3)]">Winrate</dt>
                      <dd className="font-semibold mono" style={{ color: '#759485' }}>{fmtNum(e.providerRef?.winrate)}%</dd>
                    </div>
                    <div dir="ltr" className="flex items-baseline justify-between">
                      <dt className="text-[var(--ink-3)]">Total Trades</dt>
                      <dd className="font-semibold mono" style={{ color: '#759485' }}>{e.providerRef?.totalTrades ?? 0}</dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Provider catalogue */}
        <section className="mt-10">
          <h2 className="text-xl font-semibold mb-4">ارائه‌دهندگان</h2>
          {providers.length === 0 ? (
            <p className="text-sm text-[var(--ink-3)]">در حال حاضر ارائه‌دهنده‌ای موجود نیست.</p>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {providers.map((p) => {
                const e = enrollmentByProvider.get(p._id);
                const isEnrolled = !!e;
                return (
                  <div key={p._id} className="sheet sheet-pad">
                    <div className="flex items-start justify-between flex-wrap gap-3 mb-3">
                      <div>
                        <h3 className="text-base font-semibold flex items-center gap-1.5">
                          <VerifiedShield size={16} />
                          <span>{p.name}</span>
                        </h3>
                        <div dir="ltr" className="text-[10px] font-semibold tracking-wide uppercase mt-0.5" style={{ color: '#759485' }}>
                          Verified Live Account
                        </div>
                      </div>
                      {isEnrolled ? (
                        <span className={`chip ${statusChip[e!.status]}`}>{statusFa[e!.status]}</span>
                      ) : (
                        <button
                          className="btn btn-primary btn-sm"
                          disabled={enrolling === p._id}
                          onClick={() => enroll(p._id)}
                        >
                          {enrolling === p._id ? 'در حال ثبت…' : 'افتتاح حساب'}
                        </button>
                      )}
                    </div>
                    <dl className="text-sm border-t border-[var(--line)] pt-2">
                      {STATS.map((f) => (
                        <div key={f.key as string} dir="ltr" className="flex items-baseline justify-between py-1.5 border-b border-[var(--line)] last:border-b-0">
                          <dt className="text-[var(--ink-3)]">{f.label}</dt>
                          <dd className="font-semibold mono" style={{ color: f.key === 'balance' ? '#193247' : '#759485' }}>{formatStat(p, f)}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* How it works + risk */}
        <section className="mt-12">
          <h2 className="text-xl font-semibold mb-4">سوشال تریدینگ چگونه کار می‌کند؟</h2>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="sheet sheet-pad">
              <div className="eyebrow mb-2">۱. افتتاح حساب</div>
              <p className="text-sm text-[var(--ink-2)] leading-7">
              در (قسمت ارایه دهندگان پس از بررسی،) ارائه‌دهنده‌ی موردنظر خود را انتخاب کرده روی «افتتاح حساب» بزنید. درخواست شما توسط پشتیبانی بررسی و فعال‌سازی می‌شود.
              </p>
            </div>
            <div className="sheet sheet-pad">
              <div className="eyebrow mb-2">۲. واریز سرمایه</div>
              <p className="text-sm text-[var(--ink-2)] leading-7">
                از طریق صفحه‌ی{' '}
                <Link className="link" href="/wallet/deposit">واریز</Link> با
                انتخاب «سوشال تریدینگ» سرمایه را به حساب اشتراک خود بفرستید.
                پس از تایید پشتیبانی، شروع به کپی پوزیشن‌ها می‌کند.
              </p>
            </div>
            <div className="sheet sheet-pad">
              <div className="eyebrow mb-2">۳. کارمزد عملکرد</div>
              <p className="text-sm text-[var(--ink-2)] leading-7">
                کارمزد عملکرد فقط بر اساس <b>سود</b>  شما محاسبه می‌شود.
                در صورت زیان، کارمزدی دریافت نمی‌شود. درصد دقیق هر ارائه‌دهنده
                در کارت او ذکر شده است.
              </p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-10">
          <h2 className="text-xl font-semibold mb-4">پرسش‌های متداول</h2>
          <div className="space-y-3">
            <details className="sheet sheet-pad">
              <summary className="cursor-pointer text-sm font-semibold">
                هر چند وقت یک‌بار تراز و سود/زیان به‌روزرسانی می‌شود؟
              </summary>
              <p className="text-sm text-[var(--ink-2)] leading-7 mt-3">
                تراز و سود/زیان توسط پشتیبانی هر ۲۴ ساعت یک‌بار به‌روزرسانی می‌شود.
                ارقامی که در «اشتراک‌های من» می‌بینید آخرین مقدار ثبت‌شده است.
              </p>
            </details>
            <details className="sheet sheet-pad">
              <summary className="cursor-pointer text-sm font-semibold">
              آیا با یک اکانت سوشال ترید می توانم همزمان چند ارائه دهنده را فالو کنم؟
              </summary>
              <p className="text-sm text-[var(--ink-2)] leading-7 mt-3">
                بله. هر ارائه‌دهنده یک حساب مستقل دارد و می‌توانید هم‌زمان در
                چند ارائه‌دهنده فعال باشید.
              </p>
            </details>
            <details className="sheet sheet-pad">
              <summary className="cursor-pointer text-sm font-semibold">
                برداشت وجه چگونه است؟
              </summary>
              <p className="text-sm text-[var(--ink-2)] leading-7 mt-3">
                از طریق صفحه‌ی{' '}
                <Link className="link" href="/wallet/withdraw">برداشت</Link> با
                انتخاب «سوشال تریدینگ» می‌توانید درخواست برداشت ثبت کنید.
                برداشت فقط به همان کیف‌پولی که از آن واریز کرده‌اید امکان‌پذیر است.
              </p>
            </details>
            <details className="sheet sheet-pad">
              <summary className="cursor-pointer text-sm font-semibold">
                آیا تضمینی برای سود وجود دارد؟
              </summary>
              <p className="text-sm text-[var(--ink-2)] leading-7 mt-3">
                خیر. عملکرد گذشته‌ی ارائه‌دهنده تضمینی برای سود آینده نیست.
                سرمایه‌گذاری در بازارهای مالی همواره با ریسک همراه است؛ لطفاً
                صرفاً مبلغی را وارد کنید که در صورت زیان، تأثیر نامتعارفی بر
                وضعیت مالی شما نداشته باشد.
              </p>
            </details>
            <details className='sheet sheet-pad'>
              <summary className='cursor-pointer text-sm font-semibold'>
              نحوه برداشت کارمزد و زمان آن کی هست؟
              </summary>
              <p className='text-sm text-[var(--ink-2)] leading-7 mt-3'>
              بسته به تعیین ارایه دهنده متغیر بوده و به صورت خودکار از حساب سوشال شما برداشت در بازه زمانی مقرر شده از سود شما برداشت می شود
              </p>
            </details>
          </div>
        </section>
          {/* 
        <div className="alert mt-8 text-xs leading-7">
          <b>هشدار ریسک:</b> سوشال تریدینگ شامل کپی پوزیشن‌های معاملاتی
          ارائه‌دهنده است. عملکرد گذشته نشانه‌ی نتایج آینده نیست و ممکن است
          بخشی یا تمام سرمایه‌ی خود را از دست بدهید. پیش از افتتاح حساب،
          آمار «Max Drawdown» و «Age (days)» هر ارائه‌دهنده را مرور کنید.
        </div>
            */}
        <p className="text-xs text-[var(--ink-3)] leading-7 mt-6 text-center">
          برای واریز و برداشت به صفحات{' '}
          <Link className="link" href="/wallet/deposit">واریز</Link> و{' '}
          <Link className="link" href="/wallet/withdraw">برداشت</Link> بروید.
        </p>
      </main>
    </>
  );
}
