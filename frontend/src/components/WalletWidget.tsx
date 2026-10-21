'use client';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronLeft, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import { kycAction } from '@/lib/kycAction';

type LoadStatus = 'loading' | 'ok' | 'error';
export type Balances = { status: LoadStatus; platform: number; social: number; reload: () => void };

// One fetch for the whole header (pill and drawer). A failure must read as "could not load", never as 0.00.
export function useBalances(me: any): Balances {
  const approved = me?.role === 'client' && me?.kycStatus === 'approved';
  const [state, setState] = useState<{ status: LoadStatus; platform: number; social: number }>({ status: 'loading', platform: 0, social: 0 });
  const load = useCallback(() => {
    setState((s) => ({ ...s, status: 'loading' }));
    Promise.all([api('/api/wallet/me'), api('/api/social-trading/me')])
      .then(([w, s]) => setState({ status: 'ok', platform: Number(w?.wallet?.platformBalance || 0), social: Number(s?.account?.balance || 0) }))
      .catch((error) => { console.error('header: balance load failed', error); setState({ status: 'error', platform: 0, social: 0 }); });
  }, []);
  useEffect(() => { if (approved) load(); }, [approved, load]);
  return { ...state, reload: load };
}

const usdt = (value: number) => `${value.toFixed(2)} USDT`;

export function WalletWidget({ me, balances }: { me: any; balances: Balances }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointer(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onPointer); document.removeEventListener('keydown', onKey); };
  }, [open]);

  if (me?.role !== 'client') return null;

  const approved = me.kycStatus === 'approved';
  const total = balances.platform + balances.social;
  const shown = !approved ? 'کیف‌پول' : balances.status === 'ok' ? usdt(total) : '—';
  const label = !approved ? 'کیف‌پول' : balances.status === 'ok' ? `موجودی کیف‌پول: ${usdt(total)}` : balances.status === 'error' ? 'موجودی کیف‌پول بارگیری نشد' : 'در حال بارگیری موجودی کیف‌پول';
  const action = kycAction(me.kycStatus);
  const close = () => setOpen(false);

  return (
    <div className="relative" ref={ref}>
      <button
        ref={trigger} type="button" className="btn btn-outline btn-sm portal-wallet-pill"
        onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={open ? panelId : undefined}
        aria-label={label} aria-busy={approved && balances.status === 'loading'}
      >
        <Wallet size={16} strokeWidth={1.8} aria-hidden />
        <span className="mono">{shown}</span>
        <ChevronDown size={14} aria-hidden className={open ? 'rotate-180' : ''} />
      </button>

      {open && (
        <div id={panelId} role="dialog" aria-label="کیف‌پول" className="sheet sheet-pad absolute end-0 mt-2 w-72 z-30" style={{ top: '100%' }}>
          {!approved ? (
            <>
              <p className="text-sm text-[var(--ink-2)] leading-7 mb-4">{action.note}</p>
              <Link href={action.href} className="btn btn-primary btn-sm w-full" onClick={close}>
                {action.label} <ChevronLeft size={16} aria-hidden />
              </Link>
            </>
          ) : (
            <>
              <h2 className="text-sm font-semibold mb-3">موجودی</h2>
              {balances.status === 'error' ? (
                <div className="mb-4">
                  <p className="text-sm text-[var(--ink-2)] leading-7 mb-3">موجودی بارگیری نشد. اتصال خود را بررسی کنید و دوباره تلاش کنید.</p>
                  <button type="button" className="btn btn-outline btn-sm w-full" onClick={balances.reload}>تلاش مجدد</button>
                </div>
              ) : (
                <div className="space-y-3 mb-4">
                  <BalanceRow label="کیف‌پول پلتفرم" value={balances.status === 'ok' ? usdt(balances.platform) : '—'} />
                  <BalanceRow label="سوشال تریدینگ" value={balances.status === 'ok' ? usdt(balances.social) : '—'} />
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[var(--line)]">
                <Link href="/wallet/deposit" className="btn btn-primary btn-sm" onClick={close}>واریز</Link>
                <Link href="/wallet/withdraw" className="btn btn-outline btn-sm" onClick={close}>برداشت</Link>
              </div>
              <Link href="/social-trading" className="mt-3 flex min-h-11 items-center justify-center gap-1 border-t border-[var(--line)] pt-3 text-xs text-[var(--ink-3)] hover:text-[var(--ink)]" onClick={close}>
                صفحه سوشال تریدینگ <ChevronLeft size={14} aria-hidden />
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// Drawer (below 1200px): the pill is hidden there, so the balance is pinned as the first row.
export function DrawerBalance({ me, balances, onNavigate }: { me: any; balances: Balances; onNavigate: () => void }) {
  if (me?.role !== 'client' || me.kycStatus !== 'approved') return null;
  return balances.status === 'error' ? (
    <button type="button" className="portal-mobile-balance" onClick={balances.reload}>
      <span className="inline-flex items-center gap-2"><Wallet size={16} strokeWidth={1.8} aria-hidden />موجودی بارگیری نشد</span>
      <span className="text-[var(--ink-2)]">تلاش مجدد</span>
    </button>
  ) : (
    <Link href="/account/wallet" className="portal-mobile-balance" onClick={onNavigate}>
      <span className="inline-flex items-center gap-2"><Wallet size={16} strokeWidth={1.8} aria-hidden />موجودی کیف‌پول</span>
      <span className="mono">{balances.status === 'ok' ? usdt(balances.platform + balances.social) : '—'}</span>
    </Link>
  );
}

function BalanceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-[var(--ink-3)]">{label}</span>
      <span className="mono text-sm font-medium">{value}</span>
    </div>
  );
}
