'use client';
import { isValidPassword } from '@/lib/validate';
import { useEffect, useState } from 'react';
import { api, setToken } from '@/lib/api';
import { Field } from '@/components/Form';
import { Loading } from '@/components/Loading';

// Set right before any credentials PATCH so the auth:invalidate broadcast
// from the server (which goes to every session of this user) is ignored by
// THIS session. See handleAuthInvalidate in lib/api.ts.
function markSelfChange() {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem('auth_self_change', '1');
  }
}

export default function AccountSettingsPage() {
  const [me, setMe] = useState<any>(null);

  useEffect(() => {
    api('/api/auth/me').then((r) => setMe(r.user)).catch(() => {});
  }, []);

  function refresh() {
    api('/api/auth/me').then((r) => setMe(r.user)).catch(() => {});
  }

  if (!me) return <Loading text="در حال بارگذاری…" />;

  return (
    <div className="space-y-6">
      <div className="sheet sheet-pad">
        <h2 className="text-xl font-semibold mb-1">حساب کاربری</h2>
        <p className="text-sm text-[var(--ink-3)] leading-7">
          ایمیل، شماره موبایل و رمز عبور خود را از این بخش مدیریت کنید. برای هر تغییر، رمز عبور فعلی الزامی است.
        </p>
      </div>

      <EmailBlock me={me} onSaved={refresh} />
      <MobileBlock me={me} onSaved={refresh} />
      <PasswordBlock />
    </div>
  );
}

type Msg = { kind: 'ok' | 'err'; text: string } | null;

function Banner({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <div className={`alert mb-4 ${msg.kind === 'ok' ? 'alert-info' : ''}`}>{msg.text}</div>
  );
}

function EmailBlock({ me, onSaved }: { me: any; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState<string>(me.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  function cancel() {
    setEditing(false);
    setEmail(me.email || '');
    setCurrentPassword('');
    setMsg(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!window.confirm(`ایمیل حساب به «${email}» تغییر می‌کند و اطلاعیه‌ای به ایمیل قبلی ارسال می‌شود. ادامه؟`)) return;
    setBusy(true); setMsg(null);
    try {
      markSelfChange();
      const r = await api('/api/users/me/credentials', {
        method: 'PATCH', json: { currentPassword, email },
      });
      if (r.token) setToken(r.token);
      setEditing(false);
      setCurrentPassword('');
      setMsg({ kind: 'ok', text: 'ایمیل به‌روزرسانی شد. اطلاعیه‌ای به ایمیل قبلی شما ارسال شد.' });
      onSaved();
    } catch (e: any) {
      setMsg({ kind: 'err', text: e.message || 'خطا در ذخیره' });
    } finally { setBusy(false); }
  }

  return (
    <div className="sheet sheet-pad">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold">ایمیل</h3>
        {!editing && (
          <button className="btn btn-outline btn-sm" onClick={() => setEditing(true)}>ویرایش</button>
        )}
      </div>
      <Banner msg={msg} />
      {!editing ? (
        <p className="text-sm">{me.email || '—'}</p>
      ) : (
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
          <Field label="ایمیل جدید" required>
            <input className="field-input" type="email" dir="ltr"
              value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="رمز عبور فعلی" required>
            <input className="field-input" type="password"
              value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </Field>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn btn-outline" onClick={cancel} disabled={busy}>انصراف</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'در حال ذخیره…' : 'ذخیره ایمیل'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function MobileBlock({ me, onSaved }: { me: any; onSaved: () => void }) {
  const [stage, setStage] = useState<'view' | 'request' | 'verify'>('view');
  const [newMobile, setNewMobile] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  function reset() {
    setStage('view');
    setNewMobile('');
    setCurrentPassword('');
    setOtp('');
    setDevCode(null);
    setMsg(null);
  }

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const r = await api('/api/users/me/credentials/mobile-otp', {
        method: 'POST', json: { newMobile, currentPassword },
      });
      if (r.devCode) setDevCode(r.devCode);
      setStage('verify');
      setMsg({ kind: 'ok', text: 'کد تایید به شماره جدید ارسال شد.' });
    } catch (e: any) {
      setMsg({ kind: 'err', text: e.message || 'خطا' });
    } finally { setBusy(false); }
  }

  async function commit(e: React.FormEvent) {
    e.preventDefault();
    if (!window.confirm(`شماره موبایل حساب به «${newMobile}» تغییر می‌کند. ادامه؟`)) return;
    setBusy(true); setMsg(null);
    try {
      markSelfChange();
      const r = await api('/api/users/me/credentials', {
        method: 'PATCH', json: { currentPassword, mobile: newMobile, otp },
      });
      if (r.token) setToken(r.token);
      reset();
      setMsg({ kind: 'ok', text: 'شماره موبایل به‌روزرسانی شد.' });
      onSaved();
    } catch (e: any) {
      setMsg({ kind: 'err', text: e.message || 'خطا' });
    } finally { setBusy(false); }
  }

  return (
    <div className="sheet sheet-pad">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold">شماره موبایل</h3>
        {stage === 'view' && (
          <button className="btn btn-outline btn-sm" onClick={() => setStage('request')}>ویرایش</button>
        )}
      </div>
      <Banner msg={msg} />
      {stage === 'view' && <p className="text-sm mono" dir="ltr">{me.mobile || '—'}</p>}

      {stage === 'request' && (
        <form onSubmit={requestOtp} className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
          <Field label="شماره موبایل جدید" required>
            <input className="field-input mono" dir="ltr" placeholder="09xxxxxxxxx"
              value={newMobile} onChange={(e) => setNewMobile(e.target.value)} required />
          </Field>
          <Field label="رمز عبور فعلی" required>
            <input className="field-input" type="password"
              value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </Field>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn btn-outline" onClick={reset} disabled={busy}>انصراف</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'در حال ارسال…' : 'ارسال کد تایید'}
            </button>
          </div>
        </form>
      )}

      {stage === 'verify' && (
        <form onSubmit={commit} className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
          <Field label="کد تایید" required full>
            <input className="field-input mono" dir="ltr" inputMode="numeric"
              value={otp} onChange={(e) => setOtp(e.target.value)} required />
            {devCode && (
              <p className="text-xs text-[var(--ink-3)] mt-1">کد توسعه‌ای: {devCode}</p>
            )}
          </Field>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn btn-outline" onClick={reset} disabled={busy}>انصراف</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'در حال تایید…' : 'تایید و ذخیره'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function PasswordBlock() {
  const [editing, setEditing] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  function reset() {
    setEditing(false);
    setCurrentPassword(''); setNewPassword(''); setConfirm('');
    setMsg(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidPassword(newPassword)) {
      setMsg({ kind: 'err', text: 'رمز جدید باید حداقل ۸ کاراکتر و حداکثر ۷۲ بایت باشد' });
      return;
    }
    if (newPassword !== confirm) {
      setMsg({ kind: 'err', text: 'رمز جدید و تکرار آن یکسان نیست' });
      return;
    }
    setBusy(true); setMsg(null);
    try {
      markSelfChange();
      const r = await api('/api/users/me/credentials', {
        method: 'PATCH', json: { currentPassword, password: newPassword },
      });
      if (r.token) setToken(r.token);
      reset();
      setMsg({ kind: 'ok', text: 'رمز عبور تغییر کرد.' });
    } catch (e: any) {
      setMsg({ kind: 'err', text: e.message || 'خطا' });
    } finally { setBusy(false); }
  }

  return (
    <div className="sheet sheet-pad">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold">رمز عبور</h3>
        {!editing && (
          <button className="btn btn-outline btn-sm" onClick={() => setEditing(true)}>تغییر رمز</button>
        )}
      </div>
      <Banner msg={msg} />
      {editing && (
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
          <Field label="رمز عبور فعلی" required full>
            <input className="field-input" type="password"
              value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </Field>
          <Field label="رمز جدید" required>
            <input className="field-input" type="password"
              value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          </Field>
          <Field label="تکرار رمز جدید" required>
            <input className="field-input" type="password"
              value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </Field>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn btn-outline" onClick={reset} disabled={busy}>انصراف</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'در حال ذخیره…' : 'ذخیره رمز جدید'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
