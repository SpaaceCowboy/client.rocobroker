'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, getToken, setToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { ContactSection } from '@/components/ContactSection';
import { MAIN_SITE_URL } from '@/lib/config';
import { isValidMobile, isValidPersianName, normalizeMobile, toAscii } from '@/lib/validate';
import { Loading } from '@/components/Loading';
import {
  Bell,
  ChevronLeft,
  Layers3,
  MessageCircle,
  ShieldCheck,
  Ticket,
  TrendingUp,
} from 'lucide-react';

export default function Home() {
  const [me, setMe] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);
  const [sessionError, setSessionError] = useState('');
  useEffect(() => {
    if (!getToken()) { setLoaded(true); return; }
    api('/api/auth/me').then((r) => setMe(r.user)).catch((error) => setSessionError(error.message || 'دریافت اطلاعات حساب ممکن نشد.')).finally(() => setLoaded(true));
  }, []);

  if (!loaded) return <Loading text="در حال بارگذاری پرتال…" />;
  return (
    <>
      <SiteHeader />
      {sessionError ? <main id="portal-content" tabIndex={-1} className="portal-container py-12"><div className="alert" role="alert">{sessionError}<button type="button" className="btn btn-outline mt-4" onClick={() => location.reload()}>تلاش مجدد</button></div></main> : me ? <ClientHome user={me} /> : <PublicHome />}
    </>
  );
}

function PublicHome() {
  const [stage, setStage] = useState<'form' | 'otp'>('form');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [devCode, setDevCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault(); setError('');
    if (!isValidPersianName(firstName)) { setError('نام باید حداقل ۲ حرف باشد'); return; }
    if (!isValidPersianName(lastName)) { setError('نام خانوادگی باید حداقل ۲ حرف باشد'); return; }
    if (!isValidMobile(mobile)) { setError('شماره موبایل نامعتبر (۰۹xxxxxxxxx)'); return; }
    setLoading(true);
    try {
      const normalizedMobile = normalizeMobile(mobile);
      const r = await api('/api/auth/register', { method: 'POST', json: { firstName: firstName.trim(), lastName: lastName.trim(), mobile: normalizedMobile } });
      setMobile(normalizedMobile);
      if (r.devCode) setDevCode(r.devCode);
      setStage('otp');
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const r = await api('/api/auth/verify-otp', { method: 'POST', json: { mobile: normalizeMobile(mobile), code: toAscii(otp).trim() } });
      setToken(r.token);
      location.reload();
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  return (
    <main id="portal-content" tabIndex={-1} className="portal-container portal-home">
      <ConnectionGuideBanner />
      <section className="portal-hero">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-7">
            <div className="portal-kicker mb-6">پرتال جایگزین</div>
            <h1 className="portal-hero-title">
            به صفحه جایگزین کلاینت پرتال <span className="display-i">روکو بروکر </span> خوش آمدید.
            </h1>
            <p className="mt-6 max-w-md text-[15px] leading-[1.9] text-[var(--ink-2)]">
            این صفحه برای زمانی طراحی شده که اینترنت بین‌الملل در دسترس نیست. 
            در چند قدم ساده احراز هویت خود را تکمیل نموده تا به پشتیبانی و اطلاعات حساب خود دسترسی داشته باشید.
            </p>
            <button aria-label="مشاهده مراحل و راه‌های پشتیبانی" className="scroll-hint mt-8" onClick={() => window.scrollBy({ top: window.innerHeight * 0.7, behavior: 'smooth' })}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
          </div>

          <div className="lg:col-span-5">
            <div id="register" className="sheet sheet-pad portal-register">
              {stage === 'form' ? (
                <>
                  <div className="portal-card-heading"><span className="eyebrow">شروع دسترسی</span><h2>ایجاد حساب روکو</h2></div>
                  {error && <div className="alert mb-4">{error}</div>}
                  <form onSubmit={requestOtp} className="space-y-4">
                    <label className="field">
                      <span className="field-label"><span className="req">*</span>نام</span>
                      <input className="field-input" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                    </label>
                    <label className="field">
                      <span className="field-label"><span className="req">*</span>نام خانوادگی</span>
                      <input className="field-input" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                    </label>
                    <label className="field">
                      <span className="field-label"><span className="req">*</span>شماره موبایل</span>
                      <input className="field-input" value={mobile} onChange={(e) => setMobile(e.target.value)}
                        placeholder="09xxxxxxxxx" inputMode="numeric" dir="ltr" autoComplete="tel" required />
                    </label>
                    <button className="btn btn-primary w-full" disabled={loading}>
                      {loading ? 'در حال ارسال…' : 'دریافت کد تایید'}
                    </button>
                  </form>
                  <p className="text-sm text-center text-[var(--ink-2)] mt-4 pt-4 border-t border-[var(--line)]">
                    حساب دارید؟ <Link href="/client-login" className="link">ورود</Link>
                  </p>
                </>
              ) : (
                <>
                  <div className="eyebrow mb-4">تایید شماره موبایل</div>
                  {error && <div className="alert mb-4">{error}</div>}
                  <p className="text-sm text-[var(--ink-2)] mb-4">
                    کد تایید به <span className="mono font-medium">{mobile}</span> ارسال شد.
                  </p>
                  <form onSubmit={verifyOtp} className="space-y-4">
                    <input
                      className="otp-input"
                      aria-label="کد تایید پیامکی" dir="ltr" autoComplete="one-time-code"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      maxLength={6}
                      inputMode="numeric"
                      placeholder="••••••"
                      required
                      autoFocus
                    />
                    <button className="btn btn-primary w-full" disabled={loading}>
                      {loading ? 'در حال بررسی…' : 'تایید و ورود'}
                    </button>
                    <button type="button" className="btn btn-ghost w-full" onClick={() => setStage('form')}>
                      تغییر شماره
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <hr />
      <section className="portal-steps">
        {[
          { n: '۰۱', t: 'ایجاد حساب', d: 'نام و شماره موبایل خود را وارد و تایید کنید.' },
          { n: '۰۲', t: 'تکمیل احراز هویت', d: 'ایمیل، رمز عبور و مدارک هویتی ارسال کنید.' },
          { n: '۰۳', t: 'دسترسی کامل', d: 'از خدمات چت، تیکت و پشتیبانی بهره‌مند شوید.' },
        ].map((s) => (
          <div key={s.n} className="portal-step">
            <div className="section-num mb-4">{s.n}</div>
            <div className="font-semibold mb-1">{s.t}</div>
            <div className="text-sm text-[var(--ink-2)] leading-7">{s.d}</div>
          </div>
          
        ))}
      </section>

      <hr />
      <ContactSection />

      <hr />
      <section className="py-12 text-center">
        <a href={MAIN_SITE_URL} target="_blank" rel="noreferrer" className="btn btn-primary">رفتن به سایت اصلی ←</a>
      </section>
      <footer className="border-t border-[var(--line)] py-10 eyebrow text-center">© ROCO BROKER</footer>
    </main>
  );
}

function ClientHome({ user }: { user: any }) {
  const statusFa: Record<string, string> = { not_submitted: 'ثبت نشده', pending: 'در انتظار بررسی', approved: 'تایید‌شده', rejected: 'رد‌شده' };
  const chipClass: Record<string, string> = { pending: 'chip-pending', approved: 'chip-approved', rejected: 'chip-rejected', not_submitted: '' };
  const [kycData, setKycData] = useState<any>(null);
  const [overview, setOverview] = useState({
    loaded: false,
    openTickets: 0,
    unreadNotifications: 0,
  });

  useEffect(() => {
    if (user.kycStatus === 'rejected') api('/api/kyc/mine').then((r) => setKycData(r.kyc)).catch(() => {});
  }, [user.kycStatus]);

  useEffect(() => {
    let active = true;
    const requests: Promise<any>[] = [
      api('/api/tickets/mine').catch(() => ({ tickets: [] })),
      api('/api/notifications?unread=1&limit=1').catch(() => ({ unread: 0 })),
    ];
    Promise.all(requests).then(([ticketResult, notificationResult]) => {
      if (!active) return;
      const tickets = ticketResult?.tickets || [];
      setOverview({
        loaded: true,
        openTickets: tickets.filter((ticket: any) => !['resolved', 'closed'].includes(ticket.status)).length,
        unreadNotifications: Number(notificationResult?.unread || 0),
      });
    });
    return () => { active = false; };
  }, [user.kycStatus]);

  return (
    <main id="portal-content" tabIndex={-1} className="portal-container">
      <ConnectionGuideBanner />
      <section className="py-12 md:py-16 fade-up">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <div className="eyebrow mb-4">نمای کلی حساب</div>
            <h1 className="portal-page-title">
              خوش آمدید، <span className="display-i">{user.firstName}</span>
            </h1>
            <p className="text-sm text-[var(--ink-2)] mt-3">وضعیت حساب و فعالیت‌های مهم شما در یک نگاه</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className={`chip ${chipClass[user.kycStatus]}`}>احراز هویت: {statusFa[user.kycStatus]}</div>
            {overview.unreadNotifications > 0 && (
              <div className="chip status-active"><Bell size={14} /> {overview.unreadNotifications} اعلان خوانده‌نشده</div>
            )}
          </div>
        </div>

        {user.kycStatus === 'not_submitted' && (
          <div className="sheet sheet-pad mt-8 flex flex-col sm:flex-row sm:items-center gap-5" style={{ borderColor: 'var(--accent)' }}>
            <div className="w-11 h-11 rounded-xl bg-[var(--accent-glow)] text-[var(--accent-ink)] flex items-center justify-center shrink-0"><ShieldCheck size={22} /></div>
            <div className="flex-1">
              <h3 className="font-semibold mb-1">احراز هویت شما تکمیل نشده</h3>
              <p className="text-sm text-[var(--ink-2)] leading-7">برای دسترسی به کیف‌پول و خدمات مالی، اطلاعات هویتی خود را تکمیل کنید.</p>
            </div>
            <Link href="/kyc" className="btn btn-primary btn-sm">شروع احراز هویت <ChevronLeft size={16} /></Link>
          </div>
        )}
        {user.kycStatus === 'rejected' && (
          <div className="sheet sheet-pad mt-8 flex flex-col sm:flex-row sm:items-center gap-5" style={{ borderColor: 'var(--status-denied)' }}>
            <div className="flex-1 text-sm text-[var(--ink-2)] leading-7"><b className="text-[var(--ink)] block mb-1">احراز هویت نیاز به اصلاح دارد</b>{kycData?.rejectionReason || 'دلیل رد مشخص نشده است.'}</div>
            <Link href="/kyc" className="btn btn-primary btn-sm">اصلاح و ارسال مجدد <ChevronLeft size={16} /></Link>
          </div>
        )}
      </section>

      <section className="py-10 border-t border-[var(--line)]">
        <div className="flex items-center justify-between mb-5">
          <div><div className="eyebrow mb-2">دسترسی سریع</div><h2 className="text-xl md:text-2xl font-semibold">چه کاری می‌خواهید انجام دهید؟</h2></div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {user.kycStatus === 'approved' && <ActionCard href="/social-trading" icon={<TrendingUp size={22} />} title="سوشال تریدینگ" description="مدیریت حساب معاملات اجتماعی" primary />}
          {user.kycStatus === 'approved' && <ActionCard href="/account/profile#client-accounts" icon={<Layers3 size={22} />} title="مشاهده حساب‌ها" description="مشاهده حساب‌های معاملاتی شما" />}
          <ActionCard href="/chat" icon={<MessageCircle size={22} />} title="چت زنده" description="گفتگو با تیم پشتیبانی" />
          <ActionCard href="/ticket" icon={<Ticket size={22} />} title="تیکت‌ها" description={overview.openTickets ? `${overview.openTickets} درخواست در حال پیگیری` : 'ثبت و پیگیری درخواست'} />
        </div>
      </section>

      <section className="py-8 border-t border-[var(--line)] grid md:grid-cols-2 gap-4">
        <Link href="/account/profile" className="list-item flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-[var(--surface-2)] text-[var(--ink-2)] flex items-center justify-center"><ShieldCheck size={20} /></div>
          <div className="flex-1"><div className="font-semibold text-sm">اطلاعات و امنیت حساب</div><div className="text-xs text-[var(--ink-3)] mt-1">پروفایل، احراز هویت و تنظیمات ورود</div></div><ChevronLeft size={18} className="text-[var(--ink-3)]" />
        </Link>
        <Link href="/connection-guide" className="list-item flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-[var(--surface-2)] text-[var(--ink-2)] flex items-center justify-center"><Bell size={20} /></div>
          <div className="flex-1"><div className="font-semibold text-sm">راهنمای اتصال اضطراری</div><div className="text-xs text-[var(--ink-3)] mt-1">اتصال پایدار به متاتریدر و پرتال</div></div><ChevronLeft size={18} className="text-[var(--ink-3)]" />
        </Link>
      </section>

      <ContactSection />
      <footer className="border-t border-[var(--line)] py-10 eyebrow text-center">© ROCO BROKER</footer>
    </main>
  );
}

function ActionCard({ href, icon, title, description, primary = false }: { href: string; icon: React.ReactNode; title: string; description: string; primary?: boolean }) {
  return (
    <Link href={href} className="sheet sheet-pad group hover:border-[var(--accent)] transition relative overflow-hidden">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-5 transition ${primary ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'bg-[var(--surface-2)] text-[var(--ink-2)] group-hover:text-[var(--accent-ink)]'}`}>{icon}</div>
      <div className="font-semibold mb-1 group-hover:text-[var(--accent-ink)] transition">{title}</div>
      <div className="text-sm text-[var(--ink-3)]">{description}</div>
      <ChevronLeft size={17} className="absolute left-5 bottom-5 text-[var(--ink-3)] group-hover:text-[var(--accent-ink)] group-hover:-translate-x-1 transition" />
    </Link>
  );
}

function ConnectionGuideBanner() {
  return (
    <Link
      href="/connection-guide"
      className="portal-connection-banner sheet mt-6 flex items-center gap-4 hover:border-[var(--focus)] transition group"
      style={{ borderColor: 'var(--line-strong)' }}
    >
      <div className="w-12 h-12 rounded-xl bg-[var(--surface-2)] flex items-center justify-center text-[var(--accent-ink)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-fg)] transition shrink-0">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      </div>
      <div className="flex-1 min-w-0">
        <div className="eyebrow mb-1">راهنما</div>
        <div className="font-semibold text-[15px] leading-6">
        راهنمای اتصال به متاتریدر و کلاینت پرتال روکو با اینترنت ملی 

        </div>
        <div className="text-sm text-[var(--ink-2)] mt-1">
          تنظیم پروکسی متاتریدر ۵ و پروکسی اختصاصی ویندوز برای دسترسی پایدار
        </div>
      </div>
      <div className="text-[var(--accent-ink)] shrink-0 group-hover:translate-x-[-4px] transition" aria-hidden>
        ←
      </div>
    </Link>
  );
}
