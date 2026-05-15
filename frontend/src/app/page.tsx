'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, clearToken, getToken, setToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { ContactSection } from '@/components/ContactSection';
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
      <SiteHeader />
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
      <ContactSection />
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

