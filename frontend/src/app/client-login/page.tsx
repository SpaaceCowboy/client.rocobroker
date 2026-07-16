'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, clearToken, setToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';
import { PasswordInput } from '@/components/PasswordInput';
import { isValidMobile, isValidEmail, toAscii } from '@/lib/validate';
import { toast } from '@/lib/toast';

type LoginTab = 'phone' | 'email';
type OnboardingStage = 'otp' | 'password' | null;

const ONBOARDING_TOKEN_KEY = 'emergency_onboarding_token';
const ONBOARDING_STAGE_KEY = 'emergency_onboarding_stage';
const ONBOARDING_MOBILE_KEY = 'emergency_onboarding_mobile_hint';
const ONBOARDING_REMEMBER_KEY = 'emergency_onboarding_remember';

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

  // Emergency-imported client onboarding state. The restricted token is
  // intentionally kept in sessionStorage, never in the normal JWT slot.
  const [onboardingStage, setOnboardingStage] = useState<OnboardingStage>(null);
  const [onboardingToken, setOnboardingToken] = useState('');
  const [onboardingOtp, setOnboardingOtp] = useState('');
  const [mobileHint, setMobileHint] = useState('');
  const [onboardingLastName, setOnboardingLastName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [devCode, setDevCode] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);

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
      const savedToken = sessionStorage.getItem(ONBOARDING_TOKEN_KEY) || '';
      const savedStage = sessionStorage.getItem(ONBOARDING_STAGE_KEY);
      if (savedToken && (savedStage === 'otp' || savedStage === 'password')) {
        setOnboardingToken(savedToken);
        setOnboardingStage(savedStage);
        setMobileHint(sessionStorage.getItem(ONBOARDING_MOBILE_KEY) || 'شماره ثبت‌شده');
        setRemember(sessionStorage.getItem(ONBOARDING_REMEMBER_KEY) !== '0');
        setTab('email');
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setInterval(() => setResendSeconds((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  function saveOnboarding(token: string, stage: Exclude<OnboardingStage, null>, hint = mobileHint) {
    clearToken();
    setOnboardingToken(token);
    setOnboardingStage(stage);
    if (hint) setMobileHint(hint);
    try {
      sessionStorage.setItem(ONBOARDING_TOKEN_KEY, token);
      sessionStorage.setItem(ONBOARDING_STAGE_KEY, stage);
      sessionStorage.setItem(ONBOARDING_MOBILE_KEY, hint || 'شماره ثبت‌شده');
      sessionStorage.setItem(ONBOARDING_REMEMBER_KEY, remember ? '1' : '0');
    } catch {}
  }

  function clearOnboarding() {
    setOnboardingStage(null);
    setOnboardingToken('');
    setOnboardingOtp('');
    setOnboardingLastName('');
    setNewPassword('');
    setNewPasswordConfirm('');
    setMobileHint('');
    setDevCode('');
    setResendSeconds(0);
    try {
      sessionStorage.removeItem(ONBOARDING_TOKEN_KEY);
      sessionStorage.removeItem(ONBOARDING_STAGE_KEY);
      sessionStorage.removeItem(ONBOARDING_MOBILE_KEY);
      sessionStorage.removeItem(ONBOARDING_REMEMBER_KEY);
    } catch {}
  }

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

  async function verifyOtp(e?: React.FormEvent, submittedCode = otp) {
    e?.preventDefault(); setError(''); setLoading(true);
    try {
      const r = await api('/api/auth/verify-otp', { method: 'POST', json: { mobile, code: toAscii(submittedCode) } });
      setToken(r.token);
      router.push('/');
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  // CC4 — auto-submit OTP when the user types the 6th digit.
  function onOtpChange(v: string) {
    const ascii = toAscii(v).replace(/\D/g, '').slice(0, 6);
    setOtp(ascii);
    if (ascii.length === 6 && !loading) verifyOtp(undefined, ascii);
  }

  async function emailLogin(e: React.FormEvent) {
    e.preventDefault(); setError('');
    if (!isValidEmail(email)) { setError('ایمیل نامعتبر'); return; }
    setLoading(true);
    try {
      const r = await api('/api/auth/client-login', { method: 'POST', json: { email, password } });
      if (r.requiresOnboarding) {
        saveOnboarding(r.onboardingToken, r.stage, r.mobileHint);
        setDevCode(r.devCode || '');
        setResendSeconds(r.stage === 'otp' ? 60 : 0);
        setPassword('');
        return;
      }
      setToken(r.token, remember);
      router.push('/');
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  async function verifyOnboardingOtp(e?: React.FormEvent, submittedCode = onboardingOtp) {
    e?.preventDefault(); setError('');
    const code = toAscii(submittedCode).replace(/\D/g, '').slice(0, 6);
    if (code.length !== 6) { setError('کد تایید باید ۶ رقم باشد'); return; }
    setLoading(true);
    try {
      const r = await api('/api/auth/emergency-onboarding/otp/verify', {
        method: 'POST',
        authToken: onboardingToken,
        json: { code },
      });
      saveOnboarding(r.onboardingToken, 'password');
      setOnboardingOtp('');
      setDevCode('');
      setResendSeconds(0);
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  function onOnboardingOtpChange(v: string) {
    const ascii = toAscii(v).replace(/\D/g, '').slice(0, 6);
    setOnboardingOtp(ascii);
    if (ascii.length === 6 && !loading) verifyOnboardingOtp(undefined, ascii);
  }

  async function resendOnboardingOtp() {
    if (resendSeconds > 0 || loading) return;
    setError(''); setLoading(true);
    try {
      const r = await api('/api/auth/emergency-onboarding/otp/resend', {
        method: 'POST',
        authToken: onboardingToken,
      });
      setDevCode(r.devCode || '');
      setResendSeconds(60);
      setOnboardingOtp('');
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  async function completeOnboarding(e: React.FormEvent) {
    e.preventDefault(); setError('');
    if (onboardingLastName.trim().length < 2) { setError('نام خانوادگی باید حداقل ۲ کاراکتر باشد'); return; }
    if (newPassword.length < 8) { setError('رمز عبور جدید باید حداقل ۸ کاراکتر باشد'); return; }
    if (newPassword !== newPasswordConfirm) { setError('تکرار رمز عبور مطابقت ندارد'); return; }
    setLoading(true);
    try {
      const r = await api('/api/auth/emergency-onboarding/password', {
        method: 'POST',
        authToken: onboardingToken,
        json: {
          lastName: onboardingLastName.trim(),
          password: newPassword,
          passwordConfirm: newPasswordConfirm,
        },
      });
      clearOnboarding();
      setToken(r.token, remember);
      toast.success('رمز عبور شما با موفقیت تغییر کرد.');
      router.push('/');
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  return (
    <>
      <SiteHeader />
      <main className="max-w-md mx-auto px-6 py-16 md:py-24 fade-up">
        <BackButton to="/" />
        <div className="eyebrow mb-4">{onboardingStage ? 'تکمیل امنیت حساب' : 'ورود به حساب'}</div>
        <h1 className="text-3xl md:text-4xl font-medium leading-tight mb-8">
          {onboardingStage ? 'راه‌اندازی ' : 'ورود به '}<span className="display-i">روکو</span>
        </h1>

        {/* Tab switcher */}
        {!onboardingStage && <div className="flex border-b border-[var(--line)] mb-6">
          <button onClick={() => { setTab('phone'); setError(''); }} data-active={tab === 'phone'} className="tab flex-1 text-center">
            ورود با موبایل
          </button>
          <button onClick={() => { setTab('email'); setError(''); }} data-active={tab === 'email'} className="tab flex-1 text-center">
            ورود با ایمیل
          </button>
        </div>}

        <div className="sheet sheet-pad">
          {error && <div className="alert mb-6">{error}</div>}

          {onboardingStage === 'otp' && (
            <form onSubmit={verifyOnboardingOtp} className="space-y-5 text-center">
              <div className="alert alert-info text-right leading-7">
                برای حفاظت از حساب، کد تایید ارسال‌شده به <span className="mono font-medium" dir="ltr">{mobileHint}</span> را وارد کنید.
              </div>
              <div className="alert alert-warn text-right leading-7">
                <div className="font-medium text-[var(--ink)] mb-2">به شماره ثبت‌شده دسترسی ندارید؟</div>
                <p className="mb-3">
                  برای تغییر شماره موبایل، پیش از ادامه با پشتیبانی تماس بگیرید. همکاران ما پس از بررسی هویت شما شماره را اصلاح می‌کنند.
                </p>
                <div className="flex flex-wrap gap-2">
                  <a href="https://ble.ir/invesro" target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                    چت زنده با پشتیبانی
                  </a>
                  <a href="mailto:support@rocobroker.com?subject=%D8%AF%D8%B1%D8%AE%D9%88%D8%A7%D8%B3%D8%AA%20%D8%AA%D8%BA%DB%8C%DB%8C%D8%B1%20%D8%B4%D9%85%D8%A7%D8%B1%D9%87%20%D9%85%D9%88%D8%A8%D8%A7%DB%8C%D9%84" className="btn btn-outline btn-sm">
                    ارسال تیکت پشتیبانی
                  </a>
                </div>
              </div>
              {devCode && <div className="text-xs text-[var(--ink-3)]">کد محیط توسعه: <span className="mono">{devCode}</span></div>}
              <input className="otp-input" value={onboardingOtp} onChange={(e) => onOnboardingOtpChange(e.target.value)}
                maxLength={6} inputMode="numeric" dir="ltr" placeholder="••••••" required autoFocus />
              <button className="btn btn-primary w-full" disabled={loading}>
                {loading ? 'در حال بررسی…' : 'تایید شماره موبایل'}
              </button>
              <button type="button" className="btn btn-ghost w-full" disabled={loading || resendSeconds > 0} onClick={resendOnboardingOtp}>
                {resendSeconds > 0 ? `ارسال مجدد تا ${resendSeconds} ثانیه` : 'ارسال مجدد کد'}
              </button>
              <button type="button" className="link text-sm" onClick={() => { clearOnboarding(); setError(''); }}>
                بازگشت به ورود
              </button>
            </form>
          )}

          {onboardingStage === 'password' && (
            <form onSubmit={completeOnboarding} className="space-y-5">
              <div className="alert alert-info leading-7">
                شماره موبایل تایید شد. نام خانوادگی خود را تکمیل و یک رمز عبور جدید و اختصاصی انتخاب کنید.
              </div>
              <label className="field">
                <span className="field-label"><span className="req">*</span>نام خانوادگی</span>
                <input className="field-input" value={onboardingLastName}
                  onChange={(e) => setOnboardingLastName(e.target.value)} minLength={2} required autoFocus />
              </label>
              <label className="field">
                <span className="field-label"><span className="req">*</span>رمز عبور جدید</span>
                <PasswordInput value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required />
                <span className="text-xs text-[var(--ink-3)]">حداقل ۸ کاراکتر و متفاوت از رمز عبور موقت</span>
              </label>
              <label className="field">
                <span className="field-label"><span className="req">*</span>تکرار رمز عبور جدید</span>
                <PasswordInput value={newPasswordConfirm} onChange={(e) => setNewPasswordConfirm(e.target.value)} minLength={8} required />
              </label>
              <button className="btn btn-primary w-full" disabled={loading}>
                {loading ? 'در حال ذخیره…' : 'ذخیره رمز عبور و ورود'}
              </button>
              <button type="button" className="btn btn-ghost w-full" onClick={() => { clearOnboarding(); setError(''); }}>
                لغو و بازگشت به ورود
              </button>
            </form>
          )}

          {/* ── Phone OTP tab ── */}
          {!onboardingStage && tab === 'phone' && !otpStage && (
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

          {!onboardingStage && tab === 'phone' && otpStage && (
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
          {!onboardingStage && tab === 'email' && (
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

          {!onboardingStage && <p className="text-sm text-center text-[var(--ink-2)] mt-6 pt-4 border-t border-[var(--line)]">
            حساب ندارید؟ <Link href="/" className="link">ثبت‌نام</Link>
          </p>}
        </div>
      </main>
    </>
  );
}
