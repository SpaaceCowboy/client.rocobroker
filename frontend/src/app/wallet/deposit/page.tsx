'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, getToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';
import {
  DepositSection,
  AddWalletSection,
  TCFlexDepositSection,
  ExchangeSection,
  useWalletData,
} from '@/components/WalletSections';

type DepositMethod = 'crypto' | 'tcflex' | 'exchange';

export default function WalletDepositPage() {
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [meLoaded, setMeLoaded] = useState(false);
  const [source, setSource] = useState<'platform' | 'social_trading'>('platform');
  const [method, setMethod] = useState<DepositMethod>('crypto');
  const { wallet, addresses, social, error, setWallet } = useWalletData();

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

  if (!meLoaded) return <div className="min-h-screen" />;

  if (me && me.kycStatus !== 'approved') {
    return (
      <>
        <SiteHeader userRole="client" />
        <main className="max-w-3xl mx-auto px-6 md:px-10 py-16 text-center">
          <BackButton to="/" />
          <h1 className="text-2xl font-medium mb-4">دسترسی محدود</h1>
          <p className="text-[var(--ink-2)] mb-6">برای واریز ابتدا احراز هویت خود را تکمیل کنید.</p>
          <Link href="/kyc" className="btn btn-primary">شروع احراز هویت ←</Link>
        </main>
      </>
    );
  }

  const active = social?.status === 'active';

  return (
    <>
      <SiteHeader userRole="client" right={<Link href="/" className="eyebrow hover:text-[var(--ink)]"> صفحه اصلی   ↗</Link>} />
      <main className="max-w-4xl mx-auto px-6 md:px-10 py-12">
        <BackButton to="/" />
        <div className="eyebrow mb-4">واریز</div>
        <h1 className="text-3xl md:text-4xl font-medium leading-tight mb-3">
          <span className="display-i">واریز</span> به حساب
        </h1>

        {error && <div className="alert mt-6">{error}</div>}

        <div className="flex gap-2 mt-8 mb-6">
          {([
            ['platform', 'کیف‌پول پلتفرم'],
            ['social_trading', 'سوشال تریدینگ'],
          ] as const).map(([v, l]) => (
            <button
              key={v}
              onClick={() => setSource(v)}
              className={`chip ${source === v ? 'status-active' : ''}`}
            >
              {l}
            </button>
          ))}
        </div>

        <div className="flex gap-2 mb-6">
          {([
            ['crypto', 'USDT (کریپتو)'],
            ['tcflex', 'TopCHange'],
            ['exchange', 'صرافی'],
          ] as const).map(([v, l]) => (
            <button
              key={v}
              onClick={() => setMethod(v)}
              className={`chip ${method === v ? 'status-active' : ''}`}
            >
              {l}
            </button>
          ))}
        </div>

        {method === 'crypto' && (
          <div className="mb-6">
            <AddWalletSection wallet={wallet} onCreated={(w) => setWallet(w)} />
          </div>
        )}

        {method === 'crypto' && (
          <DepositSection
            addresses={addresses}
            source={source}
            disabled={source === 'social_trading' && !active}
            disabledReason={
              source === 'social_trading' && !social
                ? 'برای واریز به سوشال تریدینگ ابتدا باید حساب آن را در صفحه سوشال تریدینگ افتتاح کنید.'
                : source === 'social_trading' && !active
                  ? 'حساب سوشال تریدینگ شما هنوز فعال نشده است.'
                  : undefined
            }
          />
        )}

        {method === 'tcflex' && <TCFlexDepositSection source={source} />}

        {method === 'exchange' && <ExchangeSection source={source} mode="deposit" />}
      </main>
    </>
  );
}
