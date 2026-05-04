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
  { href: '/account/social-trading', label: 'معاملات اجتماعی' },
  { href: '/account/wallet', label: 'کیف پول' },
  { href: '/account/kyc', label: 'احراز هویت' },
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
      <SiteHeader userRole="client" />
      <Loading text="در حال بارگذاری…" />
    </>
  );
  if (!me) return null;

  return (
    <>
      <SiteHeader
        userRole="client"
        right={<Link href="/" className="eyebrow hover:text-[var(--ink)]"> صفحه اصلی ↗</Link>}
      />
      <main className="max-w-6xl mx-auto px-6 md:px-10 py-10 md:py-12">
        <BackButton to="/" />
        <div className="eyebrow mb-3">پروفایل من</div>
        <h1 className="text-3xl md:text-4xl font-medium mb-8">
          {me.firstName} <span className="display-i">{me.lastName}</span>
        </h1>

        <nav className="flex flex-wrap gap-x-6 gap-y-1 border-b border-[var(--line)] mb-8 overflow-x-auto">
          {TABS.map((t) => {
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
        </nav>

        <div>{children}</div>
      </main>
    </>
  );
}
