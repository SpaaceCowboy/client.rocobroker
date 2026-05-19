'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, setToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';
import { PasswordInput } from '@/components/PasswordInput';
import { isValidMobile, isValidEmail, toAscii } from '@/lib/validate';
import { toast } from '@/lib/toast';

type LoginTab = 'phone' | 'email';

export default function ClientLogin() {
  const router = useRouter();
  const [tab, setTab] = useState<LoginTab>('phone');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Phone OTP state
  const [mobile, setMobile] = useState('');
  const [otpStage, setOtpStage] = useState(false);
  const [otp, setOtp] = useState('');

  // Email state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Remember me — email login only
  const [remember, setRemember] = useState(true);

  // Session expired message — surfaced as a toast so typing into the form
  // doesn't dismiss it (the inline `error` slot gets cleared on the next
  // attempt). UI2.
  useEffect(() => {
    try {
      if (sessionStorage.getItem('session_expired')) {
        toast.info('جلسه شما منقضی شده است. لطفاً دوباره وارد شوید.', 6000);
        sessionStorage.removeItem('session_expired');
      }
    } catch {}
  }, []);

  async function sendOtp(e: React.FormEvent) {
    e.preventDefault(); setError('');
    const m = toAscii(mobile);
    if (!isValidMobile(m)) { setError('شماره موبایل نامعتبر'); return; }
    setMobile(m);
    setLoading(true);
    try {
      await api('/api/auth/send-login-otp', { method: 'POST', json: { mobile: m } });
      setOtpStage(true);
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  async function verifyOtp(e?: React.FormEvent) {
    e?.preventDefault(); setError(''); setLoading(true);
    try {
      const r = await api('/api/auth/verify-otp', { method: 'POST', json: { mobile, code: toAscii(otp) } });
      setToken(r.token);
      router.push('/');
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  // CC4 — auto-submit OTP when the user types the 6th digit.
  function onOtpChange(v: string) {
    const ascii = toAscii(v).replace(/\D/g, '').slice(0, 6);
    setOtp(ascii);
    if (ascii.length === 6 && !loading) verifyOtp();
  }

  async function emailLogin(e: React.FormEvent) {
    e.preventDefault(); setError('');
    if (!isValidEmail(email)) { setError('ایمیل نامعتبر'); return; }
    setLoading(true);
    try {
      const r = await api('/api/auth/client-login', { method: 'POST', json: { email, password } });
      setToken(r.token, remember);
      router.push('/');
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  return (
    <>
      <SiteHeader />
      <main className="max-w-md mx-auto px-6 py-16 md:py-24 fade-up">
        <BackButton to="/" />
        <div className="eyebrow mb-4">ورود به حساب</div>
        <h1 className="text-3xl md:text-4xl font-medium leading-tight mb-8">
          ورود به <span className="display-i">روکو</span>
        </h1>

        {/* Tab switcher */}
        <div className="flex border-b border-[var(--line)] mb-6">
          <button onClick={() => { setTab('phone'); setError(''); }} data-active={tab === 'phone'} className="tab flex-1 text-center">
            ورود با موبایل
          </button>
          <button onClick={() => { setTab('email'); setError(''); }} data-active={tab === 'email'} className="tab flex-1 text-center">
            ورود با ایمیل
          </button>
        </div>

        <div className="sheet sheet-pad">
          {error && <div className="alert mb-6">{error}</div>}

          {/* ── Phone OTP tab ── */}
          {tab === 'phone' && !otpStage && (
            <form onSubmit={sendOtp} className="space-y-5">
              <label className="field">
                <span className="field-label"><span className="req">*</span>شماره موبایل</span>
                <input className="field-input" value={mobile} onChange={(e) => setMobile(e.target.value)}
                  placeholder="09xxxxxxxxx" inputMode="numeric" dir="ltr" required autoFocus />
              </label>
              <button className="btn btn-primary w-full" disabled={loading}>
                {loading ? 'در حال ارسال…' : 'دریافت کد تایید'}
              </button>
            </form>
          )}

          {tab === 'phone' && otpStage && (
            <form onSubmit={verifyOtp} className="space-y-5 text-center">
              <p className="text-sm text-[var(--ink-2)]">
                کد تایید به <span className="mono font-medium">{mobile}</span> ارسال شد.
              </p>
              <input className="otp-input" value={otp} onChange={(e) => onOtpChange(e.target.value)}
                maxLength={6} inputMode="numeric" dir="ltr" placeholder="••••••" required autoFocus />
              <button className="btn btn-primary w-full" disabled={loading}>
                {loading ? 'در حال بررسی…' : 'ورود'}
              </button>
              <button type="button" className="btn btn-ghost w-full" onClick={() => { setOtpStage(false); setOtp(''); }}>
                تغییر شماره
              </button>
            </form>
          )}

          {/* ── Email tab ── */}
          {tab === 'email' && (
            <form onSubmit={emailLogin} className="space-y-5">
              <p className="text-xs text-[var(--ink-3)] mb-2">
                ورود با ایمیل فقط پس از تکمیل احراز هویت فعال می‌شود.
              </p>
              <label className="field">
                <span className="field-label"><span className="req">*</span>ایمیل</span>
                <input className="field-input" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </label>
              <label className="field">
                <span className="field-label"><span className="req">*</span>رمز عبور</span>
                <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} required />
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                <span>مرا به خاطر بسپار</span>
              </label>
              <button className="btn btn-primary w-full" disabled={loading}>
                {loading ? 'در حال ورود…' : 'ورود'}
              </button>
              <div className="text-center pt-3 border-t border-[var(--line)]">
                <Link href="/forgot-password" className="link text-sm">فراموشی رمز عبور</Link>
              </div>
            </form>
          )}

          <p className="text-sm text-center text-[var(--ink-2)] mt-6 pt-4 border-t border-[var(--line)]">
            حساب ندارید؟ <Link href="/" className="link">ثبت‌نام</Link>
          </p>
        </div>
      </main>
    </>
  );
}
