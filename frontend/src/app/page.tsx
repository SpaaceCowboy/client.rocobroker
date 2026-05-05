'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, clearToken, getToken, setToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { MAIN_SITE_URL } from '@/lib/config';
import { isValidMobile, isValidPersianName } from '@/lib/validate';

export default function Home() {
  const [me, setMe] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!getToken()) { setLoaded(true); return; }
    api('/api/auth/me').then((r) => setMe(r.user)).catch(() => clearToken()).finally(() => setLoaded(true));
  }, []);

  if (!loaded) return <div className="min-h-screen" />;
  return (
    <>
      <SiteHeader userRole={me?.role} right={me ? (
        <>
          <span className="text-sm text-[var(--ink-2)] hidden sm:inline">{me.firstName}</span>
          <button className="btn-ghost" onClick={() => { clearToken(); location.reload(); }}>خروج</button>
        </>
      ) : (
        <Link href="/client-login" className="btn btn-outline btn-sm">ورود</Link>
      )} />
      {me ? <ClientHome user={me} /> : <PublicHome />}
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
      const r = await api('/api/auth/register', { method: 'POST', json: { firstName, lastName, mobile } });
      if (r.devCode) setDevCode(r.devCode);
      setStage('otp');
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const r = await api('/api/auth/verify-otp', { method: 'POST', json: { mobile, code: otp } });
      setToken(r.token);
      location.reload();
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  return (
    <main className="max-w-6xl mx-auto px-6 md:px-10">
      <ConnectionGuideBanner />
      <section className="py-16 md:py-24">
        <div className="grid md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-7">
            <div className="eyebrow mb-6">پرتال جایگزین</div>
            <h1 className="text-4xl md:text-5xl font-medium leading-[1.15]">
            به صفحه جایگزین کلاینت پرتال <span className="display-i">روکو بروکر </span> خوش آمدید.
            </h1>
            <p className="mt-6 max-w-md text-[15px] leading-[1.9] text-[var(--ink-2)]">
            این صفحه برای زمانی طراحی شده که اینترنت بین‌الملل در دسترس نیست. 
            در چند قدم ساده احراز هویت خود را تکمیل نموده تا به پشتیبانی و اطلاعات حساب خود دسترسی داشته باشید.
            </p>
            <button className="scroll-hint mt-8" onClick={() => window.scrollBy({ top: window.innerHeight * 0.7, behavior: 'smooth' })}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
          </div>

          <div className="md:col-span-5">
            <div className="sheet sheet-pad">
              {stage === 'form' ? (
                <>
                  <div className="eyebrow mb-4">ایجاد حساب</div>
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
                        placeholder="۰۹xxxxxxxxx" inputMode="numeric" required />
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
      <section className="py-16 md:py-20 grid md:grid-cols-3 gap-6">
        {[
          { n: '۰۱', t: 'ایجاد حساب', d: 'نام و شماره موبایل خود را وارد و تایید کنید.' },
          { n: '۰۲', t: 'تکمیل احراز هویت', d: 'ایمیل، رمز عبور و مدارک هویتی ارسال کنید.' },
          { n: '۰۳', t: 'دسترسی کامل', d: 'از خدمات چت، تیکت و پشتیبانی بهره‌مند شوید.' },
        ].map((s) => (
          <div key={s.n} className="sheet sheet-pad text-center">
            <div className="section-num mb-4">{s.n}</div>
            <div className="font-semibold mb-1">{s.t}</div>
            <div className="text-sm text-[var(--ink-2)] leading-7">{s.d}</div>
          </div>
          
        ))}
      </section>

      <hr />
      <section className="py-16 md:py-20">
        <div className="text-center mb-10">
          <div className="eyebrow mb-3">تماس با ما</div>
          <h2 className="text-2xl md:text-3xl font-medium">مشکلی دارید؟ با ما در ارتباط باشید.</h2>
        </div>
        <div className='max-w-2xl mx-auto'>
        <div className="grid sm:grid-cols-3 md:grid-cols-2 gap-10">
          {[
            { icon: <PhoneIcon />, label: 'تلفن', value: '92029496 021', href: 'tel:+982192029496' },
            { icon: <EmailIcon />, label: 'ایمیل', value: 'support@rocobroker.com', href: 'mailto:support@rocobroker.com' },
            { icon: <TelegramIcon />, label: 'پشتیبانی آنلاین روکوبروکر در بله', value: 'invesro@', href: 'https://ble.ir/invesro' },
            { icon: <TelegramIcon />, label: "کانال اطلاع رسانی روکوبروکر", value: 'rocob@', href: 'https://ble.ir/rocob'}

          ].map((c) => (
            <a key={c.label} href={c.href} target="_blank" rel="noreferrer"
              className="sheet sheet-pad  flex items-center gap-4 hover:border-[var(--accent)] transition group">
              <div className="w-12 h-12 rounded-xl bg-[var(--surface-2)] flex items-center justify-center text-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-fg)] transition">{c.icon}</div>
              <div><div className="eyebrow mb-1">{c.label}</div><div className="text-sm font-medium">{c.value}</div></div>
            </a>
          ))}
        </div>
        </div>
      </section>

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
  useEffect(() => {
    if (user.kycStatus === 'rejected') api('/api/kyc/mine').then((r) => setKycData(r.kyc)).catch(() => {});
  }, [user.kycStatus]);

  return (
    <main className="max-w-6xl mx-auto px-6 md:px-10">
      <ConnectionGuideBanner />
      <section className="py-16 md:py-20 fade-up">
        <div className="eyebrow mb-6">پنل کاربری</div>
        <h1 className="text-4xl md:text-5xl font-medium leading-tight">
          خوش آمدید، <span className="display-i">{user.firstName}</span>.
        </h1>
        <div className={`chip ${chipClass[user.kycStatus]} mt-6`}>وضعیت احراز هویت: {statusFa[user.kycStatus]}</div>

        {user.kycStatus === 'not_submitted' && (
          <div className="sheet sheet-pad mt-6" style={{ borderColor: 'var(--accent)' }}>
            <h3 className="font-semibold mb-2">احراز هویت شما تکمیل نشده</h3>
            <p className="text-sm text-[var(--ink-2)] mb-4 leading-7">برای استفاده کامل از خدمات، احراز هویت خود را تکمیل کنید.</p>
            <Link href="/kyc" className="btn btn-primary">شروع احراز هویت ←</Link>
          </div>
        )}
        {user.kycStatus === 'rejected' && (
          <div className="sheet sheet-pad mt-6" style={{ borderColor: 'var(--status-denied)' }}>
            <div className="text-sm text-[var(--ink-2)] mb-3"><b className="text-[var(--ink)]">دلیل رد:</b> {kycData?.rejectionReason || 'مشخص نشده'}</div>
            <Link href="/kyc" className="btn btn-primary btn-sm">ارسال مجدد ←</Link>
          </div>
        )}
      </section>
      <hr />
      <section className="py-16 md:py-20 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/chat" className="sheet sheet-pad group hover:border-[var(--accent)] transition">
          <div className="text-2xl mb-3">💬</div>
          <div className="text-lg font-semibold mb-1 group-hover:text-[var(--accent)]">چت زنده</div>
          <p className="text-sm text-[var(--ink-2)] leading-7">گفتگو با تیم پشتیبانی</p>
        </Link>
        <Link href="/ticket" className="sheet sheet-pad group hover:border-[var(--accent)] transition">
          <div className="text-2xl mb-3">🎫</div>
          <div className="text-lg font-semibold mb-1 group-hover:text-[var(--accent)]">تیکت‌ها</div>
          <p className="text-sm text-[var(--ink-2)] leading-7">ثبت و پیگیری درخواست</p>
        </Link>
        {user.kycStatus === 'approved' && (
          <Link href="/social-trading" className="sheet sheet-pad group hover:border-[var(--accent)] transition">
            <div className="text-2xl mb-3">📈</div>
            <div className="text-lg font-semibold mb-1 group-hover:text-[var(--accent)]">سوشال تریدینگ</div>
            <p className="text-sm text-[var(--ink-2)] leading-7">حساب، واریز و برداشت</p>
          </Link>
        )}
        {(user.kycStatus === 'not_submitted' || user.kycStatus === 'rejected') ? (
          <Link href="/kyc" className="sheet sheet-pad group hover:border-[var(--accent)] transition">
            <div className="text-2xl mb-3">📋</div>
            <div className="text-lg font-semibold mb-1 group-hover:text-[var(--accent)]">احراز هویت</div>
            <p className="text-sm text-[var(--ink-2)] leading-7">تکمیل اطلاعات هویتی</p>
          </Link>
        ) : (
          <a href={MAIN_SITE_URL} target="_blank" rel="noreferrer" className="sheet sheet-pad group hover:border-[var(--accent)] transition">
            <div className="text-2xl mb-3">🌐</div>
            <div className="text-lg font-semibold mb-1 group-hover:text-[var(--accent)]">سایت اصلی</div>
            <p className="text-sm text-[var(--ink-2)] leading-7">پلتفرم معاملاتی روکو</p>
          </a>
        )}
      </section>
      <hr />
      <section className="py-16 md:py-20">
        <div className="eyebrow mb-4 text-center">تماس با ما</div>
        <div className='max-w-2xl mx-auto'>
        <div className="grid sm:grid-cols-3 md:grid-cols-2 gap-10">
          {[
            { icon: <PhoneIcon />, label: 'تلفن', value: '92029496 021', href: 'tel:+982192029496' },
            { icon: <EmailIcon />, label: 'ایمیل', value: 'support@rocobroker.com', href: 'mailto:support@rocobroker.com' },
            { icon: <TelegramIcon />, label: 'پشتیبانی آنلاین روکوبروکر در بله', value: 'invesro@', href: 'https://ble.ir/invesro' },
            { icon: <TelegramIcon />, label: "کانال اطلاع رسانی روکوبروکر", value: 'rocob@', href: 'https://ble.ir/rocob'}

          ].map((c) => (
            <a key={c.label} href={c.href} target="_blank" rel="noreferrer"
              className="sheet sheet-pad  flex items-center gap-4 hover:border-[var(--accent)] transition group">
              <div className="w-12 h-12 rounded-xl bg-[var(--surface-2)] flex items-center justify-center text-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-fg)] transition">{c.icon}</div>
              <div><div className="eyebrow mb-1">{c.label}</div><div className="text-sm font-medium">{c.value}</div></div>
            </a>
          ))}
        </div>
        </div>
      </section>
      <footer className="border-t border-[var(--line)] py-10 eyebrow text-center">© ROCO BROKER</footer>
    </main>
  );
}

function ConnectionGuideBanner() {
  return (
    <Link
      href="/connection-guide"
      className="sheet sheet-pad mt-6 flex items-center gap-4 hover:border-[var(--accent)] transition group"
      style={{ borderColor: 'var(--accent)' }}
    >
      <div className="w-12 h-12 rounded-xl bg-[var(--surface-2)] flex items-center justify-center text-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-fg)] transition shrink-0">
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
      <div className="text-[var(--accent)] shrink-0 group-hover:translate-x-[-4px] transition" aria-hidden>
        ←
      </div>
    </Link>
  );
}

function PhoneIcon() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>; }
function EmailIcon() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>; }
function TelegramIcon() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M11.94 24c-6.6 0-11.94-5.37-11.94-12S5.34 0 11.94 0 24 5.37 24 12s-5.4 12-12.06 12zm5.52-16.5L15.3 17.1c-.12.54-.48.66-.96.42l-2.64-1.95-1.26 1.23c-.15.15-.27.27-.54.27l.18-2.67 4.83-4.35c.21-.18-.06-.3-.33-.12L8.7 13.74l-2.58-.81c-.57-.18-.57-.57.12-.84l10.08-3.87c.45-.18.87.12.72.84z"/></svg>; }
