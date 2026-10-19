'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, getToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';
import { Loading } from '@/components/Loading';
import {
  WithdrawSection,
  AddWalletSection,
  ExchangeSection,
  WalletFlowSteps,
  useWalletData,
} from '@/components/WalletSections';

type WithdrawMethod = 'crypto' | 'exchange';

export default function WalletWithdrawPage() {
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [meLoaded, setMeLoaded] = useState(false);
  const [source, setSource] = useState<'platform' | 'social_trading'>('platform');
  const [method, setMethod] = useState<WithdrawMethod>('crypto');
  const { wallet, social, error, setWallet } = useWalletData();

  useEffect(() => {
    if (!getToken()) {
      router.push('/client-login');
      return;
    }
    api('/api/auth/me')
      .then((r) => setMe(r.user))
      .catch(() => router.push('/client-login'))
      .finally(() => setMeLoaded(true));
  }, [router]);

  if (!meLoaded) return <><SiteHeader /><Loading text="در حال بارگذاری اطلاعات برداشت…" /></>;

  if (me && me.kycStatus !== 'approved') {
    return (
      <>
        <SiteHeader />
        <main id="portal-content" tabIndex={-1} className="max-w-3xl mx-auto px-6 md:px-10 py-16 text-center">
          <BackButton to="/" />
          <h1 className="text-2xl font-medium mb-4">دسترسی محدود</h1>
          <p className="text-[var(--ink-2)] mb-6">برای برداشت ابتدا احراز هویت خود را تکمیل کنید.</p>
          <Link href="/kyc" className="btn btn-primary">شروع احراز هویت ←</Link>
        </main>
      </>
    );
  }

  const active = social?.status === 'active';

  return (
    <>
      <SiteHeader />
      <main id="portal-content" tabIndex={-1} className="max-w-3xl mx-auto px-6 md:px-10 py-12">
        <BackButton to="/" />
        <div className="eyebrow mb-4">برداشت</div>
        <h1 className="portal-page-title leading-tight mb-3">
          درخواست <span className="display-i">برداشت</span>
        </h1>
        <p className="text-sm text-[var(--ink-2)] leading-7 mb-8">مبدا برداشت و روش دریافت را مشخص کنید، سپس مبلغ و مقصد را پیش از ارسال بررسی کنید.</p>

        {error && <div className="alert mt-6">{error}</div>}

        <WalletFlowSteps finalLabel="بررسی و تایید" />

        <section className="sheet sheet-pad mb-5">
          <div className="eyebrow mb-3">۱. برداشت از</div>
          <div className="grid sm:grid-cols-2 gap-3">
            {([['platform', 'کیف‌پول پلتفرم', Number(wallet?.platformBalance || 0)], ['social_trading', 'سوشال تریدینگ', Number(social?.balance || 0)]] as const).map(([value, label, balance]) => (
              <button key={value} type="button" onClick={() => setSource(value)} className={`wallet-choice !justify-start text-right ${source === value ? 'wallet-choice-active' : ''}`}>
                <span className="w-full"><span className="block font-semibold text-sm">{label}</span><span className="block text-xs text-[var(--ink-3)] mt-1 mono">{balance.toFixed(2)} USDT</span></span>
              </button>
            ))}
          </div>
        </section>

        <section className="sheet sheet-pad mb-5">
          <div className="eyebrow mb-3">۲. روش دریافت</div>
          <div className="grid sm:grid-cols-2 gap-3">
            {([['crypto', 'USDT کریپتو', 'به کیف‌پول ثبت‌شده'], ['exchange', 'صرافی', 'هماهنگی جزئیات با پشتیبانی']] as const).map(([value, label, description]) => (
              <button key={value} type="button" onClick={() => setMethod(value)} className={`wallet-choice !justify-start text-right ${method === value ? 'wallet-choice-active' : ''}`}>
                <span><span className="block font-semibold text-sm">{label}</span><span className="block text-xs text-[var(--ink-3)] mt-1">{description}</span></span>
              </button>
            ))}
          </div>
        </section>

        <div className="eyebrow mb-3">۳. مبلغ و تایید</div>

        {method === 'crypto' && (
          <div className="mb-6">
            <AddWalletSection wallet={wallet} onCreated={(w) => setWallet(w)} />
          </div>
        )}

        {method === 'crypto' && (
          <WithdrawSection
            wallet={wallet}
            source={source}
            socialTradingActive={active}
            platformBalance={wallet?.platformBalance ? Number(wallet.platformBalance) : 0}
            socialTradingBalance={social?.balance ? Number(social.balance) : 0}
          />
        )}

        {method === 'exchange' && <ExchangeSection source={source} mode="withdraw" />}
      </main>
    </>
  );
}
