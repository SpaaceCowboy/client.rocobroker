'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, getToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';
import { Loading } from '@/components/Loading';
import {
  DepositSection,
  AddWalletSection,
  TCFlexDepositSection,
  ExchangeSection,
  WalletFlowSteps,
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

  if (!meLoaded) return <><SiteHeader /><Loading text="در حال بارگذاری اطلاعات واریز…" /></>;

  if (me && me.kycStatus !== 'approved') {
    return (
      <>
        <SiteHeader />
        <main id="portal-content" tabIndex={-1} className="max-w-3xl mx-auto px-6 md:px-10 py-16 text-center">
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
      <SiteHeader />
      <main id="portal-content" tabIndex={-1} className="max-w-4xl mx-auto px-6 md:px-10 py-12">
        <BackButton to="/" />
        <div className="eyebrow mb-4">واریز</div>
        <h1 className="portal-page-title leading-tight mb-3">
          <span className="display-i">واریز</span> به حساب
        </h1>
        <p className="text-sm text-[var(--ink-2)] leading-7 mb-8">حساب مقصد و روش پرداخت را انتخاب کنید، سپس اطلاعات انتقال را دریافت کنید.</p>

        {error && <div className="alert mt-6">{error}</div>}

        <WalletFlowSteps finalLabel="دریافت اطلاعات" />

        <section className="sheet sheet-pad mb-5">
          <div className="eyebrow mb-3">۱. حساب مقصد</div>
          <div className="grid sm:grid-cols-2 gap-3">
            {([['platform', 'کیف‌پول پلتفرم', 'موجودی اصلی پرتال'], ['social_trading', 'سوشال تریدینگ', 'حساب معاملات اجتماعی']] as const).map(([value, label, description]) => (
              <button key={value} type="button" onClick={() => setSource(value)} className={`wallet-choice !justify-start text-right ${source === value ? 'wallet-choice-active' : ''}`}>
                <span><span className="block font-semibold text-sm">{label}</span><span className="block text-xs text-[var(--ink-3)] mt-1">{description}</span></span>
              </button>
            ))}
          </div>
          {source === 'social_trading' && !active && <div className="alert mt-4 text-xs">حساب سوشال تریدینگ فعال نیست؛ ارسال رسید تا زمان فعال‌سازی محدود است.</div>}
        </section>

        <section className="sheet sheet-pad mb-5">
          <div className="eyebrow mb-3">۲. روش واریز</div>
          <div className="grid sm:grid-cols-3 gap-3">
            {([['crypto', 'USDT کریپتو', 'انتقال مستقیم روی شبکه'], ['tcflex', 'TopChange', 'برای حساب‌های موجود'], ['exchange', 'صرافی', 'هماهنگی با پشتیبانی']] as const).map(([value, label, description]) => (
              <button key={value} type="button" onClick={() => setMethod(value)} className={`wallet-choice !justify-start text-right ${method === value ? 'wallet-choice-active' : ''}`}>
                <span><span className="block font-semibold text-sm">{label}</span><span className="block text-xs text-[var(--ink-3)] mt-1">{description}</span></span>
              </button>
            ))}
          </div>
        </section>

        <div className="eyebrow mb-3">۳. اطلاعات واریز</div>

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
