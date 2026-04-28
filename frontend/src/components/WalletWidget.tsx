'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api, getToken } from '@/lib/api';

export function WalletWidget() {
  const [hasToken, setHasToken] = useState(false);
  const [me, setMe] = useState<any>(null);
  const [wallet, setWallet] = useState<any>(null);
  const [social, setSocial] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => { setHasToken(!!getToken()); }, []);

  useEffect(() => {
    if (!hasToken) return;
    api('/api/auth/me').then((r) => setMe(r.user)).catch(() => {});
  }, [hasToken]);

  useEffect(() => {
    if (!me || me.kycStatus !== 'approved') return;
    api('/api/wallet/me').then((r) => setWallet(r.wallet)).catch(() => {});
    api('/api/social-trading/me').then((r) => setSocial(r.account)).catch(() => {});
  }, [me]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  if (!hasToken || !me || me.role !== 'client') return null;

  const platformBalance = Number(wallet?.platformBalance || 0);
  const socialBalance = Number(social?.balance || 0);
  const totalText = `${(platformBalance + socialBalance).toFixed(2)} USDT`;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="btn btn-outline btn-sm flex items-center gap-2"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
       {/* <span>💼</span> */}
        <span className="mono hidden sm:inline">{totalText}</span>
      </button>

      {open && (
        <div
          className="sheet sheet-pad absolute end-0 mt-2 w-72 z-30"
          style={{ top: '100%' }}
        >
          {me.kycStatus !== 'approved' ? (
            <div className="text-center">
              <div className="eyebrow mb-2">کیف‌پول</div>
              <p className="text-sm text-[var(--ink-2)] leading-7 mb-4">
                برای دسترسی به کیف‌پول ابتدا احراز هویت خود را تکمیل کنید.
              </p>
              <Link href="/kyc" className="btn btn-primary btn-sm w-full" onClick={() => setOpen(false)}>
                شروع احراز هویت ←
              </Link>
            </div>
          ) : (
            <>
              <div className="eyebrow mb-3">موجودی</div>
              <div className="space-y-3 mb-4">
                <BalanceRow label="کیف‌پول پلتفرم" value={platformBalance} />
                <BalanceRow label="سوشال تریدینگ" value={socialBalance} />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[var(--line)]">
                <a
                  href="/wallet/deposit"
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary btn-sm"
                  onClick={() => setOpen(false)}
                >
                  واریز
                </a>
                <a
                  href="/wallet/withdraw"
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm"
                  onClick={() => setOpen(false)}
                >
                  برداشت
                </a>
              </div>
              <Link
                href="/social-trading"
                className="block text-center text-xs text-[var(--ink-3)] hover:text-[var(--ink)] mt-3 pt-3 border-t border-[var(--line)]"
                onClick={() => setOpen(false)}
              >
                صفحه سوشال تریدینگ ←
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function BalanceRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-[var(--ink-3)]">{label}</span>
      <span className="mono text-sm font-medium">{value.toFixed(2)} USDT</span>
    </div>
  );
}
