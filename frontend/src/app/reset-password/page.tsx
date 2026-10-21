'use client';
import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { isValidPassword } from '@/lib/validate';
import { api } from '@/lib/api';
import { AuthHeader } from '@/components/AuthHeader';
import { PasswordInput } from '@/components/PasswordInput';

function ResetForm() {
  const params = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidPassword(password)) { setError('رمز عبور باید حداقل ۸ کاراکتر و حداکثر ۷۲ بایت باشد'); return; }
    if (password !== confirm) { setError('رمز عبور و تکرار یکسان نیست'); return; }
    setError(''); setLoading(true);
    try {
      await api('/api/auth/reset-password', {
        method: 'POST', json: { token, password, passwordConfirm: confirm },
      });
      setDone(true);
    } catch (err: any) { setError(err.message); }
    finally { setLoading(false); }
  }

  if (!token) {
    return (
      <div className="sheet sheet-pad mt-8 text-center">
        <div className="alert">لینک بازنشانی نامعتبر است.</div>
        <Link href="/forgot-password" className="btn btn-outline mt-6">درخواست مجدد</Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="sheet sheet-pad mt-8 text-center">
        <div className="text-3xl mb-4">✓</div>
        <h2 className="text-lg font-semibold mb-2">رمز عبور تغییر کرد</h2>
        <p className="text-sm text-[var(--ink-2)] mb-6">اکنون می‌توانید با رمز جدید وارد شوید.</p>
        <Link href="/client-login" className="btn btn-primary">ورود به حساب</Link>
      </div>
    );
  }

  return (
    <div className="sheet sheet-pad mt-8">
      {error && <div className="alert mb-4">{error}</div>}
      <form onSubmit={submit} className="space-y-5">
        <label className="field">
          <span className="field-label"><span className="req">*</span>رمز عبور جدید</span>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
        </label>
        <label className="field">
          <span className="field-label"><span className="req">*</span>تکرار رمز عبور</span>
          <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} required />
        </label>
        <button className="btn btn-primary w-full" disabled={loading}>
          {loading ? 'در حال تغییر…' : 'تغییر رمز عبور'}
        </button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeader link={{ href: '/client-login', label: 'ورود' }} />
      <main id="portal-content" tabIndex={-1} className="portal-auth-page fade-up">
        <div className="eyebrow mb-4">بازنشانی رمز عبور</div>
        <h1 className="portal-page-title leading-tight mb-3">
          رمز عبور <span className="display-i">جدید</span>
        </h1>
        <Suspense fallback={<div className="text-center py-12 text-[var(--ink-3)]">در حال بارگذاری…</div>}>
          <ResetForm />
        </Suspense>
      </main>
    </>
  );
}
