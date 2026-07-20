'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Field } from '@/components/Form';
import { Loading } from '@/components/Loading';
import { ClientAccountList } from '@/components/ClientAccountList';

const KYC_LOCKED = ['firstName', 'lastName', 'nationalId', 'birthDate'] as const;
const ACCOUNT_TYPES = [
  'CHEETAH',
  'Cheetah Pip pilot',
  'Cheetah_SocialTrade',
  'Cheetah-Nano',
  'LION',
  'Lion_SocialTrade',
  'Lion-Nano',
  'Nano Matrix',
  'Nano matrix Social Trade',
  'Nano Pip pilot',
];

type FormState = {
  firstName: string;
  lastName: string;
  nationalId: string;
  gender: '' | 'male' | 'female' | 'other';
  birthDate: string;
  country: string;
  address: string;
  rocoAccountNumber: string;
};

const EMPTY: FormState = {
  firstName: '', lastName: '', nationalId: '', gender: '',
  birthDate: '', country: '', address: '', rocoAccountNumber: '',
};

function userToForm(u: any): FormState {
  return {
    firstName: u.firstName || '',
    lastName: u.lastName || '',
    nationalId: u.nationalId || '',
    gender: u.gender || '',
    birthDate: u.birthDate ? String(u.birthDate).slice(0, 10) : '',
    country: u.country || '',
    address: u.address || '',
    rocoAccountNumber: u.rocoAccountNumber || '',
  };
}

export default function AccountProfilePage() {
  const [me, setMe] = useState<any>(null);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [accountsError, setAccountsError] = useState('');
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [requestType, setRequestType] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [requestMsg, setRequestMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    api('/api/auth/me').then((meResponse) => {
      setMe(meResponse.user);
      setForm(userToForm(meResponse.user));
    }).catch(() => {});
    api('/api/users/me/accounts')
      .then((accountsResponse) => setAccounts(accountsResponse.accounts || []))
      .catch((error: any) => setAccountsError(error.message || 'خطا در بارگذاری حساب‌ها'))
      .finally(() => setAccountsLoading(false));
  }, []);

  if (!me) return <Loading text="در حال بارگذاری…" />;

  const locked = me.kycStatus === 'approved';
  const isLocked = (k: string) => locked && (KYC_LOCKED as readonly string[]).includes(k);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const payload: Record<string, any> = {};
    for (const k of Object.keys(form) as (keyof FormState)[]) {
      if (isLocked(k)) continue;
      const cur = form[k];
      const before = userToForm(me)[k];
      if (cur !== before) payload[k] = cur === '' ? null : cur;
    }
    if (Object.keys(payload).length === 0) {
      setSaving(false);
      setMsg({ kind: 'ok', text: 'تغییری برای ذخیره وجود ندارد.' });
      return;
    }
    try {
      const r = await api('/api/users/me/profile', { method: 'PATCH', json: payload });
      setMe(r.user);
      setForm(userToForm(r.user));
      setMsg({ kind: 'ok', text: 'تغییرات ذخیره شد.' });
    } catch (e: any) {
      setMsg({ kind: 'err', text: e.message || 'خطا در ذخیره' });
    } finally {
      setSaving(false);
    }
  }

  async function requestAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!requestType) return;
    setRequesting(true);
    setRequestMsg(null);
    try {
      const response = await api('/api/users/me/accounts', {
        method: 'POST',
        json: { accountType: requestType },
      });
      setAccounts((current) => [...current, response.account].sort(
        (a, b) => a.accountType.localeCompare(b.accountType),
      ));
      setRequestType('');
      setRequestMsg({
        kind: 'ok',
        text: 'درخواست افتتاح حساب ثبت شد و از طریق تیکت در انتظار بررسی پشتیبانی است.',
      });
    } catch (error: any) {
      setRequestMsg({ kind: 'err', text: error.message || 'خطا در ثبت درخواست حساب' });
    } finally {
      setRequesting(false);
    }
  }

  const existingTypes = new Set(accounts.map((account) => account.accountType));
  const availableTypes = ACCOUNT_TYPES.filter((accountType) => !existingTypes.has(accountType));

  return (
    <div className="space-y-6">
      <section id="client-accounts" className="sheet sheet-pad scroll-mt-24">
        <div className="flex flex-col items-start sm:flex-row sm:items-end sm:justify-between gap-3 sm:gap-4 mb-5">
          <div>
            <h2 className="text-xl font-semibold mb-1">حساب‌های معاملاتی من</h2>
            <p className="text-sm text-[var(--ink-3)] leading-7">
              حساب‌های ثبت‌شده و درخواست‌های افتتاح حساب شما
            </p>
          </div>
          {!accountsLoading && !accountsError && (
            <span className="eyebrow text-[var(--ink-3)]">{accounts.length} حساب</span>
          )}
        </div>
        {accountsLoading ? (
          <p className="text-sm text-[var(--ink-3)]" role="status">در حال بارگذاری حساب‌ها…</p>
        ) : accountsError ? (
          <div className="alert" role="alert">{accountsError}</div>
        ) : (
          <ClientAccountList accounts={accounts} />
        )}

        {!accountsLoading && !accountsError && <div className="mt-6 pt-6 border-t border-[var(--line)]">
          <h3 className="font-semibold mb-1">درخواست افتتاح حساب جدید</h3>
          <p className="text-sm text-[var(--ink-3)] leading-7 mb-4">
            نوع حساب را انتخاب کنید. درخواست به‌صورت تیکت ثبت می‌شود و تا تایید پشتیبانی در وضعیت انتظار باقی می‌ماند.
          </p>
          {requestMsg && (
            <div className={`alert mb-4 ${requestMsg.kind === 'ok' ? 'alert-info' : ''}`}>
              {requestMsg.text}
            </div>
          )}
          {me.kycStatus !== 'approved' ? (
            <div className="alert">
              برای ثبت درخواست افتتاح حساب، ابتدا باید احراز هویت شما تایید شود.
            </div>
          ) : availableTypes.length > 0 ? (
            <form onSubmit={requestAccount} className="flex flex-col sm:flex-row gap-3">
              <label htmlFor="account-request-type" className="sr-only">نوع حساب</label>
              <select
                id="account-request-type"
                className="field-input flex-1"
                value={requestType}
                onChange={(event) => setRequestType(event.target.value)}
                required
              >
                <option value="">انتخاب نوع حساب</option>
                {availableTypes.map((accountType) => (
                  <option key={accountType} value={accountType}>{accountType}</option>
                ))}
              </select>
              <button className="btn btn-primary" disabled={requesting || !requestType}>
                {requesting ? 'در حال ثبت…' : 'ثبت درخواست'}
              </button>
            </form>
          ) : (
            <p className="text-sm text-[var(--ink-3)]">همه انواع حساب برای شما ثبت شده‌اند.</p>
          )}
        </div>}
      </section>

      <section className="sheet sheet-pad">
      <h2 className="text-xl font-semibold mb-1">اطلاعات شخصی</h2>
      <p className="text-sm text-[var(--ink-3)] leading-7 mb-6">
        {locked
          ? 'اطلاعات تایید‌شده در احراز هویت قابل ویرایش نیست. برای تغییر آن‌ها با پشتیبانی تماس بگیرید.'
          : 'اطلاعاتی که در این فرم وارد می‌کنید پس از احراز هویت قفل می‌شود.'}
      </p>

      {msg && (
        <div className={`alert mb-6 ${msg.kind === 'ok' ? 'alert-info' : ''}`}>
          {msg.text}
        </div>
      )}

      <form onSubmit={onSubmit} className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
        <Field label={`نام${isLocked('firstName') ? ' (قفل‌شده)' : ''}`}>
          <input className="field-input" disabled={isLocked('firstName')}
            value={form.firstName} onChange={(e) => set('firstName', e.target.value)} />
        </Field>
        <Field label={`نام خانوادگی${isLocked('lastName') ? ' (قفل‌شده)' : ''}`}>
          <input className="field-input" disabled={isLocked('lastName')}
            value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
        </Field>
        <Field label={`کد ملی${isLocked('nationalId') ? ' (قفل‌شده)' : ''}`}>
          <input className="field-input" disabled={isLocked('nationalId')}
            value={form.nationalId} onChange={(e) => set('nationalId', e.target.value)} />
        </Field>
        <Field label={`تاریخ تولد${isLocked('birthDate') ? ' (قفل‌شده)' : ''}`}>
          <input className="field-input" type="date" disabled={isLocked('birthDate')}
            value={form.birthDate} onChange={(e) => set('birthDate', e.target.value)} />
        </Field>
        <Field label="جنسیت">
          <select className="field-input" value={form.gender}
            onChange={(e) => set('gender', e.target.value as FormState['gender'])}>
            <option value="">—</option>
            <option value="male">مرد</option>
            <option value="female">زن</option>
            <option value="other">سایر</option>
          </select>
        </Field>
        <Field label="کشور">
          <input className="field-input" value={form.country}
            onChange={(e) => set('country', e.target.value)} />
        </Field>
        <Field label="شماره حساب روکو">
          <input className="field-input" value={form.rocoAccountNumber}
            onChange={(e) => set('rocoAccountNumber', e.target.value)} />
        </Field>
        <Field label="آدرس" full>
          <textarea className="field-input" rows={3} value={form.address}
            onChange={(e) => set('address', e.target.value)} />
        </Field>

        <div className="sm:col-span-2 flex justify-end">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'در حال ذخیره…' : 'ذخیره تغییرات'}
          </button>
        </div>
      </form>
      </section>
    </div>
  );
}
