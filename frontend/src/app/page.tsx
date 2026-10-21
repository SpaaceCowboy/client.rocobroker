'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ApiError, api, friendlyError, getToken, setToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { ContactSection } from '@/components/ContactSection';
import { MAIN_SITE_URL } from '@/lib/config';
import { isValidMobile, isValidPersianName, normalizeMobile, toAscii } from '@/lib/validate';
import { Loading } from '@/components/Loading';
import {
  ArrowLeft,
  Bell,
  ChevronLeft,
  CircleCheck,
  Clock,
  Globe,
  Layers3,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  TrendingUp,
} from 'lucide-react';

const REQUEST_TIMEOUT_MS = 20000;
const OTP_RESEND_SECONDS = 60;

// Without a timeout a stalled national-network request leaves the button on
// "sending…" forever. Older browsers lack AbortSignal.timeout: no signal there.
function timeoutSignal() {
  return typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(REQUEST_TIMEOUT_MS) : undefined;
}

export default function Home() {
  const [me, setMe] = useState<any>(null);
  // The logged-out page is server-rendered; only visitors holding a token wait on /me.
  const [checking, setChecking] = useState(false);
  const [sessionError, setSessionError] = useState('');
  useEffect(() => {
    // The layout script hides the register form for token holders; un-hide it after a logout in this SPA session.
    if (!getToken()) { document.documentElement.removeAttribute('data-session'); return; }
    setChecking(true);
    api('/api/auth/me', { signal: timeoutSignal() }).then((r) => setMe(r.user)).catch((error) => setSessionError(friendlyError(error))).finally(() => setChecking(false));
  }, []);

  return (
    <>
      <SiteHeader />
      {sessionError ? <main id="portal-content" tabIndex={-1} className="portal-container py-12"><div className="alert" role="alert">{sessionError}<button type="button" className="btn btn-outline mt-4" onClick={() => location.reload()}>تلاش مجدد</button></div></main>
        : me ? <ClientHome user={me} />
        : checking ? <Loading text="در حال بارگذاری پرتال…" />
        : <PublicHome />}
    </>
  );
}

type FieldErrors = Partial<Record<'firstName' | 'lastName' | 'mobile', string>>;

function PublicHome() {
  const [stage, setStage] = useState<'form' | 'otp'>('form');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  // One-second countdown for the resend button; stops itself at zero.
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  // Sends (or re-sends) the SMS. Returns true when the code was sent.
  async function sendCode() {
    const normalizedMobile = normalizeMobile(mobile);
    try {
      const r = await api('/api/auth/register', { method: 'POST', signal: timeoutSignal(), json: { firstName: firstName.trim(), lastName: lastName.trim(), mobile: normalizedMobile } });
      setMobile(normalizedMobile);
      setResendIn(OTP_RESEND_SECONDS);
      return true;
    } catch (err) {
      // Server-side rate limit: honour its wait instead of letting the button invite another 429.
      if (err instanceof ApiError && err.status === 429 && err.retryAfterSeconds) setResendIn(err.retryAfterSeconds);
      setError(friendlyError(err));
      return false;
    }
  }

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError('');
    const errors: FieldErrors = {};
    if (!isValidPersianName(firstName)) errors.firstName = 'نام را وارد کنید (حداقل ۲ حرف، بدون عدد).';
    if (!isValidPersianName(lastName)) errors.lastName = 'نام خانوادگی را وارد کنید (حداقل ۲ حرف، بدون عدد).';
    if (!isValidMobile(mobile)) errors.mobile = 'شماره موبایل را به‌صورت ۰۹xxxxxxxxx وارد کنید.';
    setFieldErrors(errors);
    const first = Object.keys(errors)[0];
    if (first) { formRef.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus(); return; }
    setLoading(true);
    if (await sendCode()) setStage('otp');
    setLoading(false);
  }

  async function resendOtp() {
    if (loading || resendIn > 0) return;
    setError(''); setLoading(true);
    await sendCode();
    setLoading(false);
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError('');
    if (otp.length !== 6) { setError('کد تایید ۶ رقم است. همهٔ ارقام پیامک را وارد کنید.'); return; }
    setLoading(true);
    try {
      const r = await api('/api/auth/verify-otp', { method: 'POST', signal: timeoutSignal(), json: { mobile: normalizeMobile(mobile), code: otp } });
      setToken(r.token);
      location.reload();
    } catch (err) { setError(friendlyError(err)); setLoading(false); }
  }

  function backToForm() {
    // A code typed for the previous number must not survive into the next attempt.
    setOtp(''); setError(''); setStage('form');
  }

  const fieldProps = (name: keyof FieldErrors) => ({
    name,
    'aria-required': true,
    'aria-invalid': fieldErrors[name] ? true : undefined,
    'aria-describedby': fieldErrors[name] ? `err-${name}` : undefined,
  });
  const clearField = (name: keyof FieldErrors) => setFieldErrors((f) => (f[name] ? { ...f, [name]: undefined } : f));

  return (
    <>
    <main id="portal-content" tabIndex={-1} className="portal-container portal-home">
      <section className="portal-hero">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-7">
            <h1 className="portal-hero-title">
              ثبت‌نام و احراز هویت روکو، حتی با <span className="display-i">اینترنت ملی</span>
            </h1>
            <p className="portal-hero-lede">
              این صفحه برای زمانی است که اینترنت بین‌الملل در دسترس نیست. شماره موبایل خود را تایید کنید و گام‌به‌گام احراز هویت را تکمیل کنید تا به پشتیبانی و اطلاعات حساب خود دسترسی داشته باشید.
            </p>
            <Link href="/connection-guide" className="portal-hero-link">
              راهنمای اتصال به متاتریدر ۵ و پرتال با اینترنت ملی <ChevronLeft size={18} aria-hidden />
            </Link>
          </div>

          <div className="lg:col-span-5">
            <div id="register" className="sheet sheet-pad portal-register">
              {stage === 'form' ? (
                <>
                  <div className="portal-card-heading">
                    <h2>ثبت‌نام در پرتال کلاینت</h2>
                    <p className="portal-login-line">قبلاً ثبت‌نام کرده‌اید؟ <Link href="/client-login" className="link portal-login-link">ورود به حساب</Link></p>
                  </div>
                  <p className="field-hint mb-5">
                    پس از تایید شماره موبایل، ایمیل و رمز عبور تعیین می‌کنید و تصویر روی و پشت کارت ملی و یک سلفی با کارت ملی ارسال می‌کنید.
                  </p>
                  {error && <div className="alert mb-4" role="alert">{error}</div>}
                  <form ref={formRef} onSubmit={requestOtp} noValidate className="space-y-4">
                    <label className="field">
                      <span className="field-label"><span className="req">*</span>نام</span>
                      <input className="field-input" value={firstName} maxLength={50} autoComplete="given-name" {...fieldProps('firstName')}
                        onChange={(e) => { setFirstName(e.target.value); clearField('firstName'); }} />
                      {fieldErrors.firstName && <p id="err-firstName" className="field-error">{fieldErrors.firstName}</p>}
                    </label>
                    <label className="field">
                      <span className="field-label"><span className="req">*</span>نام خانوادگی</span>
                      <input className="field-input" value={lastName} maxLength={50} autoComplete="family-name" {...fieldProps('lastName')}
                        onChange={(e) => { setLastName(e.target.value); clearField('lastName'); }} />
                      {fieldErrors.lastName && <p id="err-lastName" className="field-error">{fieldErrors.lastName}</p>}
                    </label>
                    <label className="field">
                      <span className="field-label"><span className="req">*</span>شماره موبایل</span>
                      <input className="field-input" value={mobile} maxLength={20} placeholder="09xxxxxxxxx" inputMode="numeric" dir="ltr" autoComplete="tel"
                        {...fieldProps('mobile')} aria-describedby={fieldErrors.mobile ? 'err-mobile mobile-hint' : 'mobile-hint'}
                        onChange={(e) => { setMobile(e.target.value); clearField('mobile'); }} />
                      {fieldErrors.mobile && <p id="err-mobile" className="field-error">{fieldErrors.mobile}</p>}
                    </label>
                    <p id="mobile-hint" className="field-hint">
                      کد تایید فقط برای شماره‌های موبایل ایران ارسال می‌شود. شماره ایرانی ندارید؟ <a href="#contact" className="link">با پشتیبانی تماس بگیرید</a>.
                    </p>
                    <button className="btn btn-primary w-full" disabled={loading}>
                      {loading ? 'در حال ارسال…' : 'دریافت کد تایید'}
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <div className="portal-card-heading"><h2>تایید شماره موبایل</h2></div>
                  {error && <div className="alert mb-4" role="alert">{error}</div>}
                  <p className="text-sm text-[var(--ink-2)] mb-4">
                    کد ۶ رقمی به <span className="mono font-medium">{mobile}</span> ارسال شد. پیامک ممکن است چند دقیقه طول بکشد.
                  </p>
                  <form onSubmit={verifyOtp} noValidate className="space-y-4">
                    <input
                      className="otp-input"
                      aria-label="کد تایید پیامکی" dir="ltr" autoComplete="one-time-code"
                      value={otp}
                      onChange={(e) => setOtp(toAscii(e.target.value).replace(/\D/g, '').slice(0, 6))}
                      maxLength={6}
                      inputMode="numeric"
                      placeholder="••••••"
                      autoFocus
                    />
                    <button className="btn btn-primary w-full" disabled={loading}>
                      {loading ? 'در حال بررسی…' : 'تایید و ورود'}
                    </button>
                    <button type="button" className="btn btn-outline w-full" onClick={resendOtp} disabled={loading || resendIn > 0}>
                      {resendIn > 0 ? `ارسال مجدد کد (${new Intl.NumberFormat('fa-IR').format(resendIn)} ثانیه)` : 'ارسال مجدد کد'}
                    </button>
                    <button type="button" className="btn btn-ghost w-full" onClick={backToForm}>
                      تغییر شماره
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <ol className="portal-steps" aria-label="مراحل ثبت‌نام">
        {[
          { n: '۰۱', t: 'ایجاد حساب', d: 'نام و شماره موبایل خود را وارد و تایید کنید.' },
          { n: '۰۲', t: 'تکمیل احراز هویت', d: 'ایمیل، رمز عبور و مدارک هویتی ارسال کنید.' },
          { n: '۰۳', t: 'دسترسی کامل', d: 'از خدمات چت، تیکت و پشتیبانی بهره‌مند شوید.' },
        ].map((s) => (
          <li key={s.n} className="portal-step">
            <div className="section-num mb-4">{s.n}</div>
            <div className="font-semibold mb-1">{s.t}</div>
            <div className="text-sm text-[var(--ink-2)] leading-7">{s.d}</div>
          </li>
        ))}
      </ol>

      <ContactSection />

      <section className="portal-closing">
        <a
          href="#register"
          className="btn btn-primary"
          onClick={(e) => {
            // The hash jump alone leaves focus on the link; send it to the first field instead.
            const field = document.querySelector<HTMLInputElement>('#register [name="firstName"]');
            if (field) { e.preventDefault(); field.focus(); }
          }}
        >
          ثبت‌نام در پرتال کلاینت
        </a>
        <a href={MAIN_SITE_URL} target="_blank" rel="noreferrer" className="btn btn-ghost">
          رفتن به سایت اصلی <ArrowLeft size={16} aria-hidden />
        </a>
      </section>
    </main>
      <PortalFooter className="portal-home" />
    </>
  );
}

type LoadStatus = 'loading' | 'ok' | 'error';
type Rejection = { status: LoadStatus; reason: string };

function ClientHome({ user }: { user: any }) {
  // Each source loads and fails on its own: a failure must read as "could not load", never as "none".
  const [rejection, setRejection] = useState<Rejection>({ status: 'loading', reason: '' });
  const [tickets, setTickets] = useState<{ status: LoadStatus; open: number }>({ status: 'loading', open: 0 });
  const [notifications, setNotifications] = useState<{ status: LoadStatus; unread: number }>({ status: 'loading', unread: 0 });

  function loadRejection() {
    setRejection((s) => ({ ...s, status: 'loading' }));
    api('/api/kyc/mine').then((r) => setRejection({ status: 'ok', reason: r.kyc?.rejectionReason || '' }))
      .catch((error) => { console.error('home: /api/kyc/mine failed', error); setRejection({ status: 'error', reason: '' }); });
  }
  function loadTickets() {
    api('/api/tickets/mine').then((r) => setTickets({
      status: 'ok',
      open: (r?.tickets || []).filter((ticket: any) => !['resolved', 'closed'].includes(ticket.status)).length,
    })).catch((error) => { console.error('home: /api/tickets/mine failed', error); setTickets({ status: 'error', open: 0 }); });
  }
  function loadNotifications() {
    setNotifications((s) => ({ ...s, status: 'loading' }));
    api('/api/notifications?unread=1&limit=1').then((r) => setNotifications({ status: 'ok', unread: Number(r?.unread || 0) }))
      .catch((error) => { console.error('home: /api/notifications failed', error); setNotifications({ status: 'error', unread: 0 }); });
  }

  useEffect(() => {
    if (user.kycStatus === 'rejected') loadRejection();
  }, [user.kycStatus]);

  useEffect(() => {
    loadTickets();
    loadNotifications();
  }, [user.kycStatus]);

  const approved = user.kycStatus === 'approved';
  const firstName = typeof user.firstName === 'string' ? user.firstName.trim() : '';

  return (
    <>
    <main id="portal-content" tabIndex={-1} className="portal-container">
      <section className="pt-10 md:pt-14 fade-up grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,440px)] lg:gap-16 lg:items-center">
        <div className="min-w-0">
          <h1 className="portal-page-title [overflow-wrap:anywhere]">
            {firstName ? <>خوش آمدید، <span className="display-i">{firstName}</span></> : 'خوش آمدید'}
          </h1>
          <p className="text-sm text-[var(--ink-2)] mt-3">وضعیت حساب و فعالیت‌های مهم شما در یک نگاه</p>
          {notifications.status === 'ok' && notifications.unread > 0 && (
            <p className="mt-4 inline-flex items-center gap-2 text-sm text-[var(--status-active)]"><Bell size={16} aria-hidden /> {notifications.unread} اعلان خوانده‌نشده</p>
          )}
          {notifications.status === 'error' && (
            <button type="button" className="mt-2 block min-h-11 text-sm text-[var(--ink-2)] underline underline-offset-4 cursor-pointer" onClick={loadNotifications}>اعلان‌ها بارگیری نشد · تلاش مجدد</button>
          )}
        </div>
        <KycStatusRegion status={user.kycStatus} rejection={rejection} onRetry={loadRejection} />
      </section>

      <section className="pt-14">
        <h2 className="text-xl md:text-2xl font-semibold mb-5">چه کاری می‌خواهید انجام دهید؟</h2>
        <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {approved && <ActionTile href="/social-trading" icon={<TrendingUp size={22} aria-hidden />} title="سوشال تریدینگ" description="مدیریت حساب معاملات اجتماعی" primary />}
          {approved && <ActionTile href="/account/profile#client-accounts" icon={<Layers3 size={22} aria-hidden />} title="مشاهده حساب‌ها" description="مشاهده حساب‌های معاملاتی شما" />}
          <ActionTile href="/chat" icon={<MessageCircle size={22} aria-hidden />} title="چت زنده" description="گفتگو با تیم پشتیبانی" />
          <ActionTile href="/ticket" icon={<Ticket size={22} aria-hidden />} title="تیکت‌ها" description={tickets.status === 'error' ? 'وضعیت درخواست‌ها بارگیری نشد' : tickets.open ? `${tickets.open} درخواست در حال پیگیری` : 'ثبت و پیگیری درخواست'} />
          {/* Without the two approved-only tiles the row is half empty, so the guide takes that space. */}
          {!approved && <li className="sm:col-span-2"><ConnectionGuideCard /></li>}
        </ul>
      </section>

      <section className="pt-14 pb-14">
        <h2 className="text-xl md:text-2xl font-semibold mb-5">به کمک نیاز دارید؟</h2>
        {approved ? (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-12 lg:items-start">
            <ContactSection compact />
            <ConnectionGuideCard />
          </div>
        ) : <ContactSection compact wide />}
      </section>
    </main>
      <PortalFooter />
    </>
  );
}

function PortalFooter({ className = '' }: { className?: string }) {
  return (
    <footer className={`portal-container ${className}`}>
      <div className="border-t border-[var(--line)] py-10 text-center text-xs text-[var(--ink-3)]">© ROCO BROKER</div>
    </footer>
  );
}

function ActionTile({ href, icon, title, description, primary = false }: { href: string; icon: React.ReactNode; title: string; description: string; primary?: boolean }) {
  return (
    <li>
      <Link href={href} className="sheet sheet-pad group flex h-full flex-col gap-5 transition-colors hover:border-[var(--accent)]">
        <span className="flex items-start justify-between">
          <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${primary ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'bg-[var(--surface-2)] text-[var(--ink-2)] group-hover:text-[var(--accent-ink)]'} transition-colors`}>{icon}</span>
          <ChevronLeft size={18} aria-hidden className="text-[var(--ink-3)] transition group-hover:-translate-x-1 group-hover:text-[var(--accent-ink)]" />
        </span>
        <span>
          <span className="block font-semibold transition-colors group-hover:text-[var(--accent-ink)]">{title}</span>
          <span className="block text-sm text-[var(--ink-3)] mt-1">{description}</span>
        </span>
      </Link>
    </li>
  );
}

function KycStatusRegion({ status, rejection, onRetry }: { status: string; rejection: Rejection; onRetry: () => void }) {
  const chat = <Link href="/chat" className="btn btn-outline btn-sm w-full">گفتگو با پشتیبانی <ChevronLeft size={16} aria-hidden /></Link>;
  const views: Record<string, { Icon: typeof Clock; tone: string; title: string; body: React.ReactNode; action?: React.ReactNode }> = {
    not_submitted: {
      Icon: ShieldCheck, tone: 'text-[var(--accent-ink)]', title: 'احراز هویت شما تکمیل نشده',
      body: 'برای دسترسی به کیف‌پول و خدمات مالی، اطلاعات هویتی خود را تکمیل کنید.',
      action: <Link href="/kyc" className="btn btn-primary btn-sm w-full">شروع احراز هویت <ChevronLeft size={16} aria-hidden /></Link>,
    },
    pending: {
      Icon: Clock, tone: 'text-[var(--ink-2)]', title: 'مدارک شما در حال بررسی است',
      body: 'مدارک ارسال‌شده در صف بررسی تیم ما قرار دارد. با اعلام نتیجه، یک اعلان در پرتال برای شما ثبت می‌شود و تا آن زمان اقدام دیگری لازم نیست. اگر موضوع فوری دارید، با پشتیبانی گفتگو کنید.',
      action: chat,
    },
    rejected: {
      Icon: ShieldAlert, tone: 'text-[var(--status-denied)]', title: 'احراز هویت نیاز به اصلاح دارد',
      body: <>
        {rejection.status === 'loading' && 'در حال بارگیری دلیل…'}
        {rejection.status === 'ok' && (rejection.reason || 'دلیل رد مشخص نشده است.')}
        {rejection.status === 'error' && (
          <>
            دلیل رد بارگیری نشد.
            <button type="button" className="btn btn-outline btn-sm mt-2 block" onClick={onRetry}>تلاش مجدد</button>
          </>
        )}
      </>,
      action: <Link href="/kyc" className="btn btn-primary btn-sm w-full">اصلاح و ارسال مجدد <ChevronLeft size={16} aria-hidden /></Link>,
    },
    approved: { Icon: CircleCheck, tone: 'text-[var(--status-active)]', title: 'احراز هویت شما تایید شده است', body: 'به سرویس‌های روکو دسترسی دارید.' },
  };
  const { Icon, tone, title, body, action } = views[status] ?? {
    Icon: Clock, tone: 'text-[var(--ink-2)]', title: 'وضعیت احراز هویت نامشخص است',
    body: 'اگر این پیام ادامه پیدا کرد، با پشتیبانی تماس بگیرید.', action: chat,
  };
  const border = status === 'not_submitted' ? 'var(--accent)' : status === 'rejected' ? 'var(--status-denied)' : undefined;
  return (
    <section aria-labelledby="kyc-status" className="sheet sheet-pad flex flex-col gap-5" style={{ borderColor: border }}>
      <div className="flex items-start gap-4 min-w-0">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${status === 'not_submitted' ? 'bg-[var(--accent-glow)]' : 'bg-[var(--surface-2)]'} ${tone}`}><Icon size={22} aria-hidden /></span>
        <div className="min-w-0">
          <h2 id="kyc-status" className="text-lg font-semibold">{title}</h2>
          <div className="text-sm text-[var(--ink-2)] leading-7 mt-1">{body}</div>
        </div>
      </div>
      {action}
    </section>
  );
}

function ConnectionGuideCard() {
  return (
    <Link href="/connection-guide" className="sheet sheet-pad group flex h-full items-start gap-4 transition-colors hover:border-[var(--accent)]">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-2)] text-[var(--accent-ink)]"><Globe size={22} aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-[var(--ink-3)]">اگر پرتال یا متاتریدر باز نمی‌شود</span>
        <span className="mt-1 block font-semibold transition-colors group-hover:text-[var(--accent-ink)]">راهنمای اتصال با اینترنت ملی</span>
        <span className="mt-1 block text-sm leading-7 text-[var(--ink-2)] [text-wrap:pretty]">تنظیم پروکسی متاتریدر ۵ و پروکسی اختصاصی ویندوز برای دسترسی پایدار</span>
      </span>
      <ChevronLeft size={18} aria-hidden className="shrink-0 text-[var(--ink-3)] transition group-hover:-translate-x-1 group-hover:text-[var(--accent-ink)]" />
    </Link>
  );
}
