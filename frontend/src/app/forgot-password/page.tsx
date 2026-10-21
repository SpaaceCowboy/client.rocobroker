'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { AuthHeader } from '@/components/AuthHeader';
import { BackButton } from '@/components/BackButton';
import { isValidEmail } from '@/lib/validate';
import { Mail } from 'lucide-react';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [devUrl, setDevUrl] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidEmail(email)) { setError('ایمیل نامعتبر است'); return; }
    setError(''); setLoading(true);
    try {
      const r = await api('/api/auth/forgot-password', { method: 'POST', json: { email: email.trim().toLowerCase() } });
      setSent(true);
      if (r.devUrl) setDevUrl(r.devUrl);
    } catch (err: any) { setError(err.message); }
    finally { setLoading(false); }
  }

  return (
    <>
      <AuthHeader link={{ href: '/client-login', label: 'بازگشت به ورود' }} />
      <main id="portal-content" tabIndex={-1} className="portal-auth-page fade-up">
        <BackButton to="/client-login" />
        <div className="eyebrow mb-4">بازنشانی رمز عبور</div>
        <h1 className="portal-page-title leading-tight mb-3">
          فراموشی <span className="display-i">رمز عبور</span>
        </h1>

        {!sent ? (
          <div className="sheet sheet-pad mt-8">
            <p className="text-sm text-[var(--ink-2)] mb-6 leading-7">
              ایمیلی که هنگام احراز هویت وارد کرده‌اید را بنویسید. لینک بازنشانی برای شما ارسال خواهد شد.
            </p>
            {error && <div className="alert mb-4">{error}</div>}
            <form onSubmit={submit} className="space-y-5">
              <label className="field">
                <span className="field-label"><span className="req">*</span>ایمیل</span>
                <input className="field-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
              </label>
              <button className="btn btn-primary w-full" disabled={loading}>
                {loading ? 'در حال ارسال…' : 'ارسال لینک بازنشانی'}
              </button>
              <p className="text-sm text-center text-[var(--ink-2)] pt-3 border-t border-[var(--line)]">
                <Link href="/client-login" className="link">بازگشت به ورود</Link>
              </p>
            </form>
          </div>
        ) : (
          <div className="sheet sheet-pad mt-8 text-center">
            <Mail size={32} className="mx-auto mb-4 text-[var(--accent-ink)]" aria-hidden />
            <h2 className="text-lg font-semibold mb-2">ایمیل ارسال شد</h2>
            <p className="text-sm text-[var(--ink-2)] leading-7">
              اگر این ایمیل در سیستم ثبت شده باشد، لینک بازنشانی ارسال خواهد شد.
              صندوق ورودی و پوشه اسپم خود را بررسی کنید.
            </p>
            {devUrl && (
              <div className="alert alert-info mt-4 text-xs text-left break-all">
                DEV: <a href={devUrl} className="underline">{devUrl}</a>
              </div>
            )}
            <Link href="/client-login" className="btn btn-outline mt-6">بازگشت به ورود</Link>
          </div>
        )}
      </main>
    </>
  );
}
