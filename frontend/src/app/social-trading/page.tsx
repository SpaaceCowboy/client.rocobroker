'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, getToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';
import {
  DepositSection,
  WithdrawSection,
  AddWalletSection,
  useWalletData,
} from '@/components/WalletSections';

const providerFa: Record<string, string> = { hayati: 'آقای حیاتی' };
const statusFa: Record<string, string> = {
  inactive: 'غیرفعال',
  active: 'فعال',
  suspended: 'معلق',
};
const statusChip: Record<string, string> = {
  inactive: '',
  active: 'status-done',
  suspended: 'status-denied',
};

export default function SocialTradingPage() {
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [meLoaded, setMeLoaded] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const { wallet, addresses, social, loading, error, reload, setWallet } = useWalletData();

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
        <SiteHeader userRole="client" right={<Link href="/" className="eyebrow hover:text-[var(--ink)]">پنل کاربری ↗</Link>} />
        <main className="max-w-3xl mx-auto px-6 md:px-10 py-16 text-center">
          <BackButton to="/" />
          <div className="eyebrow mb-4">سوشال تریدینگ</div>
          <h1 className="text-3xl md:text-4xl font-medium mb-6">دسترسی محدود</h1>
          <p className="text-[var(--ink-2)] mb-8 leading-8">
            برای استفاده از سوشال تریدینگ ابتدا باید احراز هویت خود را تکمیل کنید.
          </p>
          <Link href="/kyc" className="btn btn-primary">شروع احراز هویت ←</Link>
        </main>
      </>
    );
  }

  const active = social?.status === 'active';

  async function enroll() {
    setEnrolling(true);
    try {
      await api('/api/social-trading/me/enroll', { method: 'POST', json: {} });
      await reload();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setEnrolling(false);
    }
  }

  return (
    <>
      <SiteHeader userRole="client" right={<Link href="/" className="eyebrow hover:text-[var(--ink)]">پنل کاربری ↗</Link>} />
      <main className="max-w-5xl mx-auto px-6 md:px-10 py-12 md:py-16">
        <BackButton to="/" />
        <div className="eyebrow mb-4">سوشال تریدینگ</div>
        <h1 className="text-3xl md:text-5xl font-medium leading-tight mb-3">
          سوشال <span className="display-i">تریدینگ</span>
        </h1>
        <p className="text-sm text-[var(--ink-2)] leading-7 mt-2 max-w-2xl">
          با سرمایه‌گذاری در حساب ارائه‌دهنده، از معاملات حرفه‌ای بهره‌مند شوید.
          تراز و سود/زیان توسط پشتیبانی هر ۲۴ ساعت یک‌بار به‌روزرسانی می‌شود.
        </p>

        {error && <div className="alert mt-6">{error}</div>}

        {/* Provider summary */}
        <section className="sheet sheet-pad mt-8">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <div className="eyebrow mb-2">ارائه‌دهنده</div>
              <h2 className="text-xl font-semibold">{providerFa[social?.provider || 'hayati']}</h2>
            </div>
            <div className={`chip ${statusChip[social?.status || 'inactive']}`}>
              {statusFa[social?.status || 'inactive']}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 mt-6 pt-6 border-t border-[var(--line)]">
            <div>
              <div className="eyebrow mb-1">تراز سوشال تریدینگ</div>
              <div className="text-2xl font-semibold mono">
                {Number(social?.balance || 0).toFixed(2)} <span className="text-sm text-[var(--ink-3)]">USDT</span>
              </div>
            </div>
            <div>
              <div className="eyebrow mb-1">سود / زیان (PnL)</div>
              <div
                className="text-2xl font-semibold mono"
                style={{ color: Number(social?.pnl || 0) >= 0 ? 'var(--status-done)' : 'var(--status-denied)' }}
              >
                {Number(social?.pnl || 0) >= 0 ? '+' : ''}
                {Number(social?.pnl || 0).toFixed(2)} <span className="text-sm text-[var(--ink-3)]">USDT</span>
              </div>
            </div>
          </div>

          {!social && !loading && (
            <div className="mt-6 pt-6 border-t border-[var(--line)]">
              <p className="text-sm text-[var(--ink-2)] leading-7 mb-4">
                هنوز در هیچ ارائه‌دهنده‌ای ثبت‌نام نکرده‌اید. ابتدا حساب خود را افتتاح کنید.
              </p>
              <button className="btn btn-primary" onClick={enroll} disabled={enrolling}>
                {enrolling ? 'در حال ثبت…' : 'افتتاح حساب با آقای حیاتی'}
              </button>
            </div>
          )}

          {social && social.status === 'inactive' && (
            <div className="mt-6 pt-6 border-t border-[var(--line)]">
              <p className="text-sm text-[var(--ink-2)] leading-7">
                درخواست افتتاح حساب شما ثبت شده است. پس از تایید پشتیبانی فعال خواهد شد.
              </p>
            </div>
          )}
        </section>

        {/* Wallet (add or display) */}
        <section className="mt-8">
          <AddWalletSection wallet={wallet} onCreated={(w) => setWallet(w)} />
        </section>

        {/* Deposit */}
        <section className="mt-8">
          <DepositSection
            addresses={addresses}
            source="social_trading"
            disabled={!active}
            disabledReason={
              !social
                ? 'برای واریز ابتدا باید حساب سوشال تریدینگ افتتاح کنید.'
                : !active
                  ? 'حساب سوشال تریدینگ شما هنوز فعال نشده است. پس از فعال‌سازی توسط پشتیبانی می‌توانید واریز کنید.'
                  : undefined
            }
          />
        </section>

        {/* Withdraw */}
        <section className="mt-8">
          <WithdrawSection
            wallet={wallet}
            source="social_trading"
            socialTradingActive={active}
            socialTradingBalance={social?.balance ? Number(social.balance) : 0}
          />
        </section>

        <p className="text-xs text-[var(--ink-3)] leading-7 mt-10 text-center">
          برداشت فقط به همان کیف‌پولی که از آن واریز کرده‌اید امکان‌پذیر است.
          تراز و سود/زیان توسط پشتیبانی هر ۲۴ ساعت یک‌بار به‌روزرسانی می‌شود.
        </p>
      </main>
    </>
  );
}
