'use client';
import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { api, getToken, setToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';
import { PasswordInput } from '@/components/PasswordInput';
import { FormSection, Field, FileField, DoneScreen } from '@/components/Form';
import { validateKycFields, isValidEmail, toAscii, normalizeEmail, isValidPassword } from '@/lib/validate';

export default function KycPage() {
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [flow, setFlow] = useState<'existing' | 'new'>('new');

  const [f, setF] = useState({
    firstName: '', lastName: '', nationalId: '',
    email: '', password: '', passwordConfirm: '',
    rocoAccountNumber: '', gender: 'male', birthDate: '', country: '', address: '',
  });
  const [files, setFiles] = useState<{ front?: File; back?: File; selfie?: File }>({});
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const setFile = (k: 'front' | 'back' | 'selfie') => (e: any) => setFiles({ ...files, [k]: e.target.files?.[0] });
  const clearFile = (k: 'front' | 'back' | 'selfie') => () => setFiles((prev) => ({ ...prev, [k]: undefined }));

  // CC8 — draft autosave key. Scoped per user so multi-account browsers don't
  // collide. Drafts include text fields only (never password, never File
  // objects — those can't be safely serialized to localStorage anyway).
  const draftKey = me ? `kyc:draft:${me.id}` : null;

  useEffect(() => {
    if (!getToken()) { router.push('/client-login'); return; }
    api('/api/auth/me').then((r) => {
      setMe(r.user);
      if (r.user.firstName) setF((prev) => ({ ...prev, firstName: r.user.firstName, lastName: r.user.lastName || '' }));
      if (r.user.email) setF((prev) => ({ ...prev, email: r.user.email }));
      if (r.user.flow) setFlow(r.user.flow);
      // Hydrate from a previously saved draft (overlay on top of profile
      // prefill so a half-typed nationalId/address survives a refresh).
      try {
        const raw = localStorage.getItem(`kyc:draft:${r.user.id}`);
        if (raw) {
          const saved = JSON.parse(raw);
          setF((prev) => ({ ...prev, ...saved.f }));
          if (saved.flow) setFlow(saved.flow);
        }
      } catch {}
    }).catch(() => router.push('/client-login'));
  }, [router]);

  // Persist on every change to non-secret fields. Cheap enough without a
  // debounce — localStorage writes ~µs and the form has at most a dozen
  // fields.
  useEffect(() => {
    if (!draftKey) return;
    try {
      const { password, passwordConfirm, ...safe } = f;
      localStorage.setItem(draftKey, JSON.stringify({ f: safe, flow }));
    } catch {}
  }, [f, flow, draftKey]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    // CC7 — normalize Persian/Arabic-Indic digits in number-shaped fields
    // before validation, so users typing ۰۹۱۲ aren't rejected by the
    // ASCII-only regex checks.
    const normalized = {
      ...f,
      email: normalizeEmail(f.email),
      nationalId: toAscii(f.nationalId),
      rocoAccountNumber: toAscii(f.rocoAccountNumber),
    };
    const valErr = validateKycFields(normalized, flow);
    if (valErr) { setError(valErr); return; }
    if (!isValidEmail(normalized.email)) { setError('ایمیل نامعتبر'); return; }
    if (!isValidPassword(normalized.password)) { setError('رمز عبور باید حداقل ۸ کاراکتر و حداکثر ۷۲ بایت باشد'); return; }
    if (normalized.password !== normalized.passwordConfirm) { setError('رمز عبور و تکرار یکسان نیست'); return; }
    if (!files.front || !files.back || !files.selfie) { setError('هر سه تصویر الزامی'); return; }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('flow', flow);
      Object.entries(normalized).forEach(([k, v]) => fd.append(k, v));
      fd.append('idCardFront', files.front!);
      fd.append('idCardBack', files.back!);
      fd.append('selfieWithId', files.selfie!);
      const endpoint = me?.kycStatus === 'rejected' ? '/api/kyc/resubmit' : '/api/kyc/submit';
      sessionStorage.setItem('auth_self_change', '1');
      const result = await api(endpoint, { method: 'POST', form: fd });
      if (result.token) setToken(result.token, localStorage.getItem('token') !== null);
      sessionStorage.removeItem('auth_self_change');
      // CC8 — clear the autosave draft once the server has the data.
      if (draftKey) { try { localStorage.removeItem(draftKey); } catch {} }
      setDone(true);
    } catch (err: any) { sessionStorage.removeItem('auth_self_change'); setError(err.message); } finally { setLoading(false); }
  }

  const sectionsFilled = useMemo(() => {
    const identityCommon = !!(f.firstName.trim() && f.lastName.trim() && f.nationalId.trim());
    const identity = identityCommon && (flow === 'existing'
      ? true
      : !!(f.gender && f.birthDate && f.country.trim() && f.address.trim()));
    const credentials = !!(f.email.trim() && f.password && f.passwordConfirm && f.password === f.passwordConfirm);
    const docs = !!(files.front && files.back && files.selfie);
    return [identity, credentials, docs];
  }, [f, flow, files]);
  const filledCount = sectionsFilled.filter(Boolean).length;
  const totalSections = 3;

  if (!me) return null;
  if (done) return <DoneScreen />;

  return (
    <>
      <SiteHeader />
      <main id="portal-content" tabIndex={-1} className="max-w-4xl mx-auto px-6 md:px-10 py-12 md:py-16">
        <BackButton to="/" />
        <div className="eyebrow mb-4">احراز هویت</div>
        <h1 className="portal-page-title mb-4">
          تکمیل <span className="display-i">احراز هویت</span>
        </h1>
        <p className="text-[15px] text-[var(--ink-2)] max-w-xl leading-8 mb-4">
          {me.kycStatus === 'rejected' ? 'اطلاعات خود را اصلاح و مجدداً ارسال کنید.' :
            'اطلاعات هویتی، ایمیل و رمز عبور خود را وارد کنید. از ایمیل و رمز عبور برای ورودهای بعدی استفاده خواهید کرد.'}
        </p>

        <div
          className="sticky top-[var(--header-h)] z-30 -mx-6 md:-mx-10 px-6 md:px-10 py-2 mt-4 mb-2 backdrop-blur"
          style={{ background: 'color-mix(in srgb, var(--bg) 80%, transparent)' }}
        >
          <div className="flex items-center justify-between text-xs text-[var(--ink-2)] mb-1.5">
            <span>پیشرفت تکمیل فرم</span>
            <span className="mono">{filledCount} از {totalSections} بخش</span>
          </div>
          <div className="h-1 w-full rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
            <div
              className="h-full transition-all duration-300 ease-out"
              style={{
                width: `${(filledCount / totalSections) * 100}%`,
                background: filledCount === totalSections ? 'var(--success)' : 'var(--accent)',
              }}
            />
          </div>
        </div>

        <div className="sheet sheet-pad mt-2">
          {error && <div className="alert mb-6">{error}</div>}

          <div className="flex gap-3 mb-8">
            <button onClick={() => setFlow('existing')} className={`btn btn-sm ${flow === 'existing' ? 'btn-primary' : 'btn-outline'}`}>
              دارای حساب روکو
            </button>
            <button onClick={() => setFlow('new')} className={`btn btn-sm ${flow === 'new' ? 'btn-primary' : 'btn-outline'}`}>
              کاربر جدید
            </button>
          </div>

          <form onSubmit={submit} className="space-y-10">
            <FormSection n="۰۱" title="اطلاعات هویتی">
              <Field label="نام" required><input className="field-input" value={f.firstName} onChange={set('firstName')} required /></Field>
              <Field label="نام خانوادگی" required><input className="field-input" value={f.lastName} onChange={set('lastName')} required /></Field>
              <Field label="کد ملی" required><input className="field-input" dir="ltr" inputMode="numeric" value={f.nationalId} onChange={set('nationalId')} required /></Field>
              {flow === 'existing' ? (
                <Field label="شماره اکانت روکو" >
                  <input className="field-input" dir="ltr" inputMode="numeric" value={f.rocoAccountNumber} onChange={set('rocoAccountNumber')} />
                </Field>
              ) : (
                <>
                  <Field label="جنسیت" required>
                    <select className="field-input" value={f.gender} onChange={set('gender')}>
                      <option value="male">مرد</option><option value="female">زن</option><option value="other">سایر</option>
                    </select>
                  </Field>
                  <Field label="تاریخ تولد" required><input className="field-input" type="date" value={f.birthDate} onChange={set('birthDate')} required /></Field>
                  <Field label="کشور" required><input className="field-input" value={f.country} onChange={set('country')} required /></Field>
                  <Field label="آدرس" required full><input className="field-input" value={f.address} onChange={set('address')} required /></Field>
                </>
              )}
            </FormSection>

            <FormSection n="۰۲" title="ایمیل و رمز عبور">
              <Field label="ایمیل" required>
                <input className="field-input" type="email" dir="ltr" value={f.email} onChange={set('email')} required />
                {flow === 'existing' && (
                  <p className="text-xs text-[var(--accent-ink)] mt-2">
                    لطفاً از همان ایمیلی که در سایت اصلی روکو استفاده کرده‌اید استفاده کنید.
                  </p>
                )}
              </Field>
              <Field label="رمز عبور (حداقل ۸ کاراکتر)" required>
                <PasswordInput value={f.password} onChange={set('password')} minLength={8} required />
              </Field>
              <Field label="تکرار رمز عبور" required>
                <PasswordInput value={f.passwordConfirm} onChange={set('passwordConfirm')} minLength={8} required />
              </Field>
            </FormSection>

            <FormSection n="۰۳" title="بارگذاری مدارک">
              <FileField label="روی کارت ملی" file={files.front} onChange={setFile('front')} onClear={clearFile('front')} />
              <FileField label="پشت کارت ملی" file={files.back} onChange={setFile('back')} onClear={clearFile('back')} />
              <FileField label="سلفی با کارت ملی" file={files.selfie} onChange={setFile('selfie')} onClear={clearFile('selfie')} full />
            </FormSection>

            <div className="flex justify-end pt-4 border-t border-[var(--line)]">
              <button className="btn btn-primary" disabled={loading}>{loading ? 'در حال ارسال…' : 'ثبت درخواست'}</button>
            </div>
          </form>
        </div>
      </main>
    </>
  );
}
