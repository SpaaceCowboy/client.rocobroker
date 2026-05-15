'use client';
import Link from 'next/link';
import { ThemeToggle } from './ThemeToggle';
import { MuteToggle } from './MuteToggle';
import { NotificationBell } from './NotificationBell';
import { WalletWidget } from './WalletWidget';
import { MAIN_SITE_URL } from '@/lib/config';

// #6: Logo placeholder — replace /logo.svg with your actual logo
export function Brand() {
  return (
    <Link href="/" aria-label="روکو بروکر" className="flex items-center gap-2">
      <img src="/logo.png" alt="روکو بروکر" style={{ height: 36 }} onError={(e) => {
        // Fallback if logo not uploaded yet
        (e.currentTarget as HTMLImageElement).style.display = 'none';
      }} />
    </Link>
  );
}

export function SiteHeader({ right, userRole }: { right?: React.ReactNode; userRole?: string }) {
  return (
    <header className="border-b border-[var(--line)] backdrop-blur-sm bg-[var(--bg)]/80 sticky top-0 z-20">
      <div className="max-w-6xl mx-auto px-6 md:px-10 h-16 flex items-center justify-between">
        <Brand />
        <div className="flex items-center gap-2">
          {right}
          {userRole === 'client' && (
            <Link href="/account" className="btn btn-outline btn-sm">
              حساب کاربری
            </Link>
          )}
          {userRole === 'client' && <WalletWidget />}
          <Link href="/academy" className="btn btn-outline btn-sm" title="مقالات، راهنماها و واژه‌نامهٔ بازارهای مالی">
            آکادمی
          </Link>
          <Link href="/connection-guide" className="btn btn-outline btn-sm hidden md:inline-flex" title="راهنمای اتصال در شرایط محدودیت اینترنت">
            راهنمای اتصال
          </Link>
          <a href={MAIN_SITE_URL} target="_blank" rel="noreferrer"
            className="btn btn-outline btn-sm hidden sm:inline-flex">سایت اصلی ←</a>
          {userRole && <NotificationBell role={userRole as any} />}
          <MuteToggle />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
