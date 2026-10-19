'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Field } from '@/components/Form';
import { Loading } from '@/components/Loading';

const networkFa: Record<string, string> = { erc20: 'ERC20', trc20: 'TRC20', bep20: 'BEP20' };

type Wallet = {
  _id: string;
  network: 'erc20' | 'trc20' | 'bep20' | null;
  address: string | null;
  platformBalance: string | number;
};

export default function AccountWalletPage() {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [loaded, setLoaded] = useState(false);

  function load() {
    api('/api/wallet/me').then((r) => setWallet(r.wallet || null))
      .catch(() => setWallet(null))
      .finally(() => setLoaded(true));
  }

  useEffect(() => { load(); }, []);

  if (!loaded) return <Loading text="در حال بارگذاری…" />;

  if (!wallet) return <CreateWalletCard onCreated={(w) => setWallet(w)} />;

  return <ExistingWallet wallet={wallet} onSaved={(w) => setWallet(w)} />;
}

function CreateWalletCard({ onCreated }: { onCreated: (w: Wallet) => void }) {
  const [network, setNetwork] = useState<Wallet['network']>(null);
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const r = await api('/api/wallet/me', { method: 'POST', json: { network, address } });
      onCreated(r.wallet);
    } catch (e: any) {
      setErr(e.message || 'خطا در ثبت');
    } finally { setBusy(false); }
  }

  return (
    <div className="sheet sheet-pad">
      <h2 className="text-xl font-semibold mb-1">ثبت کیف‌پول</h2>
      <p className="text-sm text-[var(--ink-3)] leading-7 mb-6">
        برای استفاده از واریز و برداشت، آدرس کیف‌پول USDT خود را ثبت کنید. این آدرس برای واریز از سمت شما و برداشت‌های آینده استفاده می‌شود.
      </p>
      {err && <div className="alert mb-4">{err}</div>}
      <form onSubmit={submit} className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
        <Field label="شبکه" required>
          <select className="field-input" value={network || ''}
            onChange={(e) => setNetwork((e.target.value || null) as Wallet['network'])} required>
            <option value="">—</option>
            <option value="erc20">ERC20</option>
            <option value="trc20">TRC20</option>
            <option value="bep20">BEP20</option>
          </select>
        </Field>
        <Field label="آدرس" required full>
          <input className="field-input mono" dir="ltr"
            value={address} onChange={(e) => setAddress(e.target.value)} required />
        </Field>
        <div className="sm:col-span-2 flex justify-end">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'در حال ثبت…' : 'ثبت کیف‌پول'}
          </button>
        </div>
      </form>
    </div>
  );
}

function ExistingWallet({ wallet, onSaved }: { wallet: Wallet; onSaved: (w: Wallet) => void }) {
  const [editing, setEditing] = useState(false);
  const [network, setNetwork] = useState<Wallet['network']>(wallet.network);
  const [address, setAddress] = useState(wallet.address || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const balance = Number(wallet.platformBalance || 0);
  const addressChanging = address.trim() !== (wallet.address || '');

  function cancel() {
    setNetwork(wallet.network);
    setAddress(wallet.address || '');
    setCurrentPassword('');
    setEditing(false);
    setMsg(null);
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (addressChanging && !window.confirm('تغییر آدرس برداشت یک عملیات امنیتی است. ادامه؟')) return;
    setSaving(true); setMsg(null);
    try {
      const body: any = { network, address };
      if (addressChanging) body.currentPassword = currentPassword;
      const r = await api('/api/wallet/me', { method: 'PATCH', json: body });
      onSaved(r.wallet);
      setEditing(false);
      setCurrentPassword('');
      setMsg({ kind: 'ok', text: 'کیف‌پول به‌روز شد. در صورت تغییر آدرس، اطلاعیه امنیتی برای شما ارسال شد.' });
    } catch (e: any) {
      setMsg({ kind: 'err', text: e.message || 'خطا در ذخیره' });
    } finally { setSaving(false); }
  }

  return (
    <div className="space-y-6">
      <div className="sheet sheet-pad">
        <h2 className="text-xl font-semibold mb-1">موجودی پلتفرم</h2>
        <p className="text-sm text-[var(--ink-3)] leading-7 mb-4">
          موجودی شما توسط پشتیبانی هر ۲۴ ساعت یک‌بار به‌روزرسانی می‌شود و قابل ویرایش توسط شما نیست.
        </p>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="text-3xl font-semibold mono">
            {balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
            <span className="text-base text-[var(--ink-3)]">USDT</span>
          </div>
          <Link href="/wallet/deposit" className="btn btn-primary btn-sm">
            افزایش موجودی ←
          </Link>
        </div>
      </div>

      <div className="sheet sheet-pad">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 className="text-xl font-semibold">آدرس برداشت</h2>
          {!editing && (
            <button className="btn btn-outline btn-sm" onClick={() => setEditing(true)}>ویرایش</button>
          )}
        </div>

        {msg && (
          <div className={`alert mb-4 ${msg.kind === 'ok' ? 'alert-info' : ''}`}>{msg.text}</div>
        )}

        {!editing ? (
          <dl className="text-sm space-y-3">
            <div className="flex items-baseline gap-3">
              <dt className="text-[var(--ink-3)] w-20">شبکه</dt>
              <dd>{wallet.network ? networkFa[wallet.network] : '—'}</dd>
            </div>
            <div className="flex items-baseline gap-3">
              <dt className="text-[var(--ink-3)] w-20">آدرس</dt>
              <dd dir="ltr" className="mono text-xs break-all flex-1">{wallet.address || '—'}</dd>
            </div>
          </dl>
        ) : (
          <form onSubmit={onSave} className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
            <Field label="شبکه" required>
              <select className="field-input" value={network || ''}
                onChange={(e) => setNetwork((e.target.value || null) as Wallet['network'])}>
                <option value="">—</option>
                <option value="erc20">ERC20</option>
                <option value="trc20">TRC20</option>
                <option value="bep20">BEP20</option>
              </select>
            </Field>
            <Field label="آدرس" required full>
              <input className="field-input mono" dir="ltr"
                value={address} onChange={(e) => setAddress(e.target.value)} />
            </Field>
            {addressChanging && (
              <Field label="رمز عبور فعلی" required full>
                <input className="field-input" type="password"
                  value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
              </Field>
            )}
            <div className="sm:col-span-2 flex items-center justify-between flex-wrap gap-3">
              <p className="text-xs text-[var(--ink-3)] leading-6">
                تغییر آدرس امنیتی است؛ پس از ذخیره برای شما اطلاعیه ارسال خواهد شد.
              </p>
              <div className="flex gap-2">
                <button type="button" className="btn btn-outline" onClick={cancel} disabled={saving}>انصراف</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'در حال ذخیره…' : 'ذخیره'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
