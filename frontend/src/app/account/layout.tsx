'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api, getToken } from '@/lib/api';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';
import { Loading } from '@/components/Loading';

type Tab = { href: string; label: string };

const TABS: Tab[] = [
  { href: '/account/profile', label: 'اطلاعات شخصی' },
  { href: '/account/kyc', label: 'احراز هویت' },
  { href: '/account/social-trading', label: 'حساب سوشال' },
  { href: '/account/settings', label: 'امنیت و تنظیمات' },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '';
  const [me, setMe] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.push('/client-login');
      return;
    }
    api('/api/auth/me')
      .then((r) => {
        if (r.user.role !== 'client') {
          router.push('/');
          return;
        }
        setMe(r.user);
      })
      .catch(() => router.push('/client-login'))
      .finally(() => setLoaded(true));
  }, [router]);

  if (!loaded) return (
    <>
      <SiteHeader />
      <Loading text="در حال بارگذاری…" />
    </>
  );
  if (!me) return null;

  const financial = pathname === '/account/wallet' || pathname === '/account/social-trading';
  const title = pathname === '/account/wallet' ? 'کیف‌پول' : pathname === '/account/social-trading' ? 'آمار اشتراک‌ها' : pathname === '/account/kyc' ? 'احراز هویت' : pathname === '/account/settings' ? 'امنیت و تنظیمات' : 'اطلاعات شخصی';

  return (
    <>
      <SiteHeader />
      <main id="portal-content" tabIndex={-1} className="portal-container portal-account-layout py-10 md:py-12">
        <BackButton to="/" />
        <div className="eyebrow mb-3">حساب کاربری · {me.firstName} {me.lastName}</div>
        <h1 className="portal-page-title mb-8">
          {title}
        </h1>

        {!financial && <nav aria-label="بخش‌های حساب کاربری" className="flex flex-wrap gap-x-6 gap-y-1 border-b border-[var(--line)] mb-8 overflow-x-auto">
          {TABS.filter(t => t.href !== '/account/social-trading').map((t) => {
            const active = pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                className="tab"
                data-active={active}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>}

        <div>{children}</div>
      </main>
    </>
  );
}
