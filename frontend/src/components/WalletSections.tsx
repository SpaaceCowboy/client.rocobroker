'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '@/lib/api';

const networkFa: Record<string, string> = { erc20: 'ERC20', trc20: 'TRC20', bep20: 'BEP20' };
const networkLong: Record<string, string> = {
  erc20: 'Tether (ERC20)',
  trc20: 'Tether (TRC20)',
  bep20: 'Tether (BEP20)',
};
const NETWORKS: Array<'erc20' | 'trc20' | 'bep20'> = ['erc20', 'trc20', 'bep20'];

export const IRANIAN_DISCLAIMER =
  'این روش فقط برای کیف‌پول‌های ایرانی معتبر است. اگر از کیف‌پول بین‌المللی استفاده می‌کنید، از طریق پلتفرم اصلی واریز و برداشت کنید.';

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {}
      }}
    >
      {copied ? '✓ کپی شد' : 'کپی'}
    </button>
  );
}

export function DepositSection({
  addresses,
  source,
  disabled,
  disabledReason,
}: {
  addresses: Record<string, string>;
  source: 'platform' | 'social_trading';
  disabled?: boolean;
  disabledReason?: string;
}) {
  const sourceFa = source === 'platform' ? 'کیف‌پول پلتفرم' : 'سوشال تریدینگ';
  const ticketHref = `/ticket?category=deposit&source=${source}`;
  const subjectQ = encodeURIComponent(`واریز به ${sourceFa}`);
  const bodyQ = encodeURIComponent(`واریز جدید به ${sourceFa}.\n\nشبکه: \nمبلغ (USDT): \nهش تراکنش: \n\nرسید پیوست شده است.`);

  return (
    <div className="sheet sheet-pad">
      <div className="eyebrow mb-2">واریز به {sourceFa}</div>
      <p className="text-sm text-[var(--ink-2)] leading-7 mb-4">
        مبلغ خود را به یکی از آدرس‌های زیر (USDT) واریز کنید. پس از انجام واریز،
        رسید را از طریق تیکت برای پشتیبانی ارسال کنید تا تراز شما به‌روزرسانی شود.
      </p>

      {disabled && disabledReason && (
        <div className="alert mb-4">{disabledReason}</div>
      )}

      <div className="grid sm:grid-cols-3 gap-4">
        {NETWORKS.map((n) => {
          const addr = addresses[n];
          return (
            <div key={n} className="sheet sheet-pad" style={{ padding: 16 }}>
              <div className="eyebrow mb-2 text-center">{networkLong[n]}</div>
              {addr ? (
                <>
                  <div className="bg-white p-3 rounded mb-3 flex items-center justify-center">
                    <QRCodeSVG value={addr} size={140} includeMargin />
                  </div>
                  <div className="mono text-xs break-all leading-6 mb-2">{addr}</div>
                  <CopyButton value={addr} />
                </>
              ) : (
                <div className="text-xs text-[var(--ink-3)]">آدرس تنظیم نشده است.</div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-6 pt-6 border-t border-[var(--line)]">
        <p className="text-xs text-[var(--ink-3)] leading-7 mb-3">
          {IRANIAN_DISCLAIMER}
        </p>
        {disabled ? (
          <button className="btn btn-primary btn-sm" disabled>ارسال رسید واریز ←</button>
        ) : (
          <Link
            href={`${ticketHref}&subject=${subjectQ}&body=${bodyQ}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary btn-sm"
          >
            ارسال رسید واریز ←
          </Link>
        )}
      </div>
    </div>
  );
}

export function WithdrawSection({
  wallet,
  source,
  socialTradingActive,
  platformBalance,
  socialTradingBalance,
}: {
  wallet: any;
  source: 'platform' | 'social_trading';
  socialTradingActive?: boolean;
  platformBalance?: number;
  socialTradingBalance?: number;
}) {
  const [amount, setAmount] = useState('');
  const sourceFa = source === 'platform' ? 'کیف‌پول پلتفرم' : 'سوشال تریدینگ';
  const balance = source === 'platform' ? platformBalance : socialTradingBalance;
  const canWithdraw = !!wallet?.address && (source !== 'social_trading' || socialTradingActive);

  const subjectQ = encodeURIComponent(`درخواست برداشت از ${sourceFa}`);
  const bodyQ = encodeURIComponent(
    `درخواست برداشت از ${sourceFa}.\n\nمبلغ (USDT): ${amount || '—'}\nشبکه: ${networkFa[wallet?.network] || '—'}\nآدرس مقصد: ${wallet?.address || '—'}`,
  );
  const ticketHref = `/ticket?category=withdraw&source=${source}&subject=${subjectQ}&body=${bodyQ}`;

  return (
    <div className="sheet sheet-pad">
      <div className="eyebrow mb-2">برداشت از {sourceFa}</div>
      <p className="text-sm text-[var(--ink-2)] leading-7 mb-4">
        برداشت فقط به همان کیف‌پولی که از آن واریز کرده‌اید امکان‌پذیر است.
        مبلغ مورد نظر را وارد و درخواست را به صورت تیکت ارسال کنید.
      </p>

      {!wallet?.address && (
        <div className="alert mb-4">
          ابتدا باید کیف‌پول مبدا را ثبت کنید.
        </div>
      )}

      {source === 'social_trading' && !socialTradingActive && (
        <div className="alert mb-4">
          حساب سوشال تریدینگ شما فعال نیست. برای فعال‌سازی با پشتیبانی در تماس باشید.
        </div>
      )}

      {wallet?.address && (
        <div className="grid sm:grid-cols-2 gap-3 mb-4 text-sm">
          <div>
            <div className="eyebrow mb-1">شبکه</div>
            <div>{networkFa[wallet.network] || wallet.network || '—'}</div>
          </div>
          <div>
            <div className="eyebrow mb-1">آدرس مقصد (قفل‌شده)</div>
            <div className="mono text-xs break-all">{wallet.address}</div>
          </div>
        </div>
      )}

      {balance != null && (
        <div className="mb-4 text-sm">
          <span className="eyebrow ms-0 me-2">موجودی قابل برداشت:</span>
          <b className="mono">{Number(balance).toFixed(2)} USDT</b>
        </div>
      )}

      <label className="field mb-4">
        <span className="field-label">مبلغ (USDT)</span>
        <input
          className="field-input"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
          placeholder="مثلاً ۱۰۰"
        />
      </label>

      {canWithdraw ? (
        <Link
          href={ticketHref}
          target="_blank"
          rel="noreferrer"
          className="btn btn-primary btn-sm"
          aria-disabled={!amount}
          onClick={(e) => {
            if (!amount) {
              e.preventDefault();
              alert('مبلغ برداشت را وارد کنید');
            }
          }}
        >
          ارسال درخواست برداشت ←
        </Link>
      ) : (
        <button className="btn btn-primary btn-sm" disabled>
          ارسال درخواست برداشت ←
        </button>
      )}
    </div>
  );
}

const TCFLEX_URL = 'https://tcflex.net/';

export function TCFlexDepositSection({ source }: { source: 'platform' | 'social_trading' }) {
  const sourceFa = source === 'platform' ? 'کیف‌پول پلتفرم' : 'سوشال تریدینگ';
  return (
    <div className="sheet sheet-pad">
      <div className="eyebrow mb-2">واریز با Topchange — {sourceFa}</div>
      <p className="text-sm text-[var(--ink-2)] leading-7 mb-4">
        این روش واریز فقط برای کاربرانی فعال است که پیش از محدودیت‌های اینترنت
        در TopChange (tcFlex)  حساب کاربری ساخته‌اند. اگر حساب  TopChange ندارید، لطفاً از روش‌های
        دیگر واریز استفاده کنید.
      </p>
      <a
        href={TCFLEX_URL}
        target="_blank"
        rel="noreferrer"
        className="btn btn-primary btn-sm"
      >
        ورود به TopChange ↗
      </a>
    </div>
  );
}

export function ExchangeSection({
  source,
  mode,
}: {
  source: 'platform' | 'social_trading';
  mode: 'deposit' | 'withdraw';
}) {
  const [amount, setAmount] = useState('');
  const sourceFa = source === 'platform' ? 'کیف‌پول پلتفرم' : 'سوشال تریدینگ';
  const modeFa = mode === 'deposit' ? 'واریز' : 'برداشت';
  const category = mode === 'deposit' ? 'deposit' : 'withdraw';

  const subjectQ = encodeURIComponent(`درخواست ${modeFa} از طریق صرافی — ${sourceFa}`);
  const bodyQ = encodeURIComponent(
    `درخواست ${modeFa} از طریق صرافی به ${sourceFa}.\n\nمبلغ (USDT): ${amount || '—'}\n\nلطفاً جزئیات صرافی و مراحل بعدی را اعلام کنید.`,
  );
  const ticketHref = `/ticket?category=${category}&source=${source}&subject=${subjectQ}&body=${bodyQ}`;

  return (
    <div className="sheet sheet-pad">
      <div className="eyebrow mb-2">{modeFa} از طریق صرافی — {sourceFa}</div>
      <p className="text-sm text-[var(--ink-2)] leading-7 mb-4">
        مبلغ مورد نظر را وارد و درخواست را به صورت تیکت ارسال کنید. پشتیبانی
        جزئیات صرافی و مراحل بعدی را برای شما ارسال خواهد کرد.
      </p>

      <label className="field mb-4">
        <span className="field-label">مبلغ (USDT)</span>
        <input
          className="field-input"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
          placeholder="مثلاً ۱۰۰"
        />
      </label>

      <Link
        href={ticketHref}
        target="_blank"
        rel="noreferrer"
        className="btn btn-primary btn-sm"
        aria-disabled={!amount}
        onClick={(e) => {
          if (!amount) {
            e.preventDefault();
            alert('مبلغ را وارد کنید');
          }
        }}
      >
        ارسال درخواست از طریق تیکت ←
      </Link>
    </div>
  );
}

export function AddWalletSection({
  wallet,
  onCreated,
}: {
  wallet: any;
  onCreated?: (w: any) => void;
}) {
  const [network, setNetwork] = useState<'erc20' | 'trc20' | 'bep20'>('trc20');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (wallet?.address) {
    return (
      <div className="sheet sheet-pad">
        <div className="eyebrow mb-2">کیف‌پول شما</div>
        <div className="grid sm:grid-cols-2 gap-3 text-sm mb-4">
          <div>
            <div className="eyebrow mb-1">شبکه</div>
            <div>{networkFa[wallet.network] || '—'}</div>
          </div>
          <div>
            <div className="eyebrow mb-1">آدرس</div>
            <div className="mono text-xs break-all">{wallet.address}</div>
          </div>
        </div>
        <p className="text-xs text-[var(--ink-3)] leading-7">
          برای تغییر کیف‌پول، باید از طریق تیکت با پشتیبانی در تماس باشید.
        </p>
        <div className="mt-3">
          <Link
            href={`/ticket?category=general&subject=${encodeURIComponent('درخواست تغییر کیف‌پول')}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-outline btn-sm"
          >
            ارسال تیکت تغییر کیف‌پول
          </Link>
        </div>
      </div>
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!address.trim() || address.trim().length < 8) {
      setError('آدرس کیف‌پول نامعتبر');
      return;
    }
    setSaving(true);
    try {
      const r = await api('/api/wallet/me', { method: 'POST', json: { network, address: address.trim() } });
      onCreated?.(r.wallet);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="sheet sheet-pad">
      <div className="eyebrow mb-2">ثبت کیف‌پول شما</div>
      <p className="text-sm text-[var(--ink-2)] leading-7 mb-4">
        برای واریز و برداشت ابتدا کیف‌پول خود را ثبت کنید. این آدرس قفل می‌شود
        و برای تمام برداشت‌ها استفاده خواهد شد.
      </p>
      <p className="text-xs text-[var(--ink-3)] leading-7 mb-4">{IRANIAN_DISCLAIMER}</p>

      {error && <div className="alert mb-4">{error}</div>}

      <form onSubmit={save} className="space-y-4">
        <label className="field">
          <span className="field-label">شبکه</span>
          <select
            className="field-input"
            value={network}
            onChange={(e) => setNetwork(e.target.value as any)}
          >
            {NETWORKS.map((n) => (
              <option key={n} value={n}>{networkLong[n]}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">آدرس کیف‌پول</span>
          <input
            className="field-input mono"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="آدرس USDT خود را وارد کنید"
            required
          />
        </label>
        <button className="btn btn-primary w-full" disabled={saving}>
          {saving ? 'در حال ثبت…' : 'ثبت کیف‌پول'}
        </button>
      </form>
    </div>
  );
}

export function useWalletData() {
  const [wallet, setWallet] = useState<any>(null);
  const [addresses, setAddresses] = useState<Record<string, string>>({ erc20: '', trc20: '', bep20: '' });
  const [social, setSocial] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function reload() {
    try {
      const [w, s] = await Promise.all([
        api('/api/wallet/me'),
        api('/api/social-trading/me').catch(() => ({ account: null })),
      ]);
      setWallet(w.wallet);
      setAddresses(w.addresses || { erc20: '', trc20: '', bep20: '' });
      setSocial(s.account);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { reload(); }, []);
  return { wallet, addresses, social, loading, error, reload, setWallet };
}
