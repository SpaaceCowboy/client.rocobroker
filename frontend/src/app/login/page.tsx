'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, setToken } from '@/lib/api';
import { AuthHeader } from '@/components/AuthHeader';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const r = await api('/api/auth/login', { method: 'POST', json: { email: email.trim().toLowerCase(), password } });
      setToken(r.token, remember);
      router.push('/dashboard');
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  return (
    <>
      <AuthHeader link={{ href: '/client-login', label: 'ورود مشتریان' }} />
      <main id="portal-content" tabIndex={-1} className="portal-auth-page fade-up">
        <div className="eyebrow mb-4">پنل پشتیبانی / ورود</div>
        <h1 className="portal-page-title leading-tight mb-3">
          ورود <span className="display-i text-[var(--accent-ink)]">پشتیبانی</span>
        </h1>
        <p className="text-sm text-[var(--ink-2)] leading-7 mb-10">
          با ایمیل و رمز عبور اختصاصی کارکنان پشتیبانی وارد شوید.
        </p>

        <div className="sheet sheet-pad">
          {error && <div className="alert mb-6">{error}</div>}
          <form onSubmit={submit} className="space-y-8">
            <label className="field">
              <span className="field-label"><span className="req">*</span>ایمیل</span>
              <input className="field-input" type="email" dir="ltr" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label className="field">
              <span className="field-label"><span className="req">*</span>رمز عبور</span>
              <input className="field-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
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
          </form>
        </div>
      </main>
    </>
  );
}
