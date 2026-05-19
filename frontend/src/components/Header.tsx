'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { api, clearToken, getToken } from '@/lib/api';
import { ThemeToggle } from './ThemeToggle';
import { MuteToggle } from './MuteToggle';
import { DensityToggle } from './DensityToggle';
import { NotificationBell } from './NotificationBell';
import { WalletWidget } from './WalletWidget';
import { MAIN_SITE_URL } from '@/lib/config';

type Me = {
  id?: string;
  role?: 'client' | 'support' | 'admin';
  firstName?: string;
  lastName?: string;
  email?: string;
  avatarUrl?: string;
};

type NavLink = { href: string; label: string; external?: boolean };

// Public-facing primary nav. External entries open in a new tab; the
// rest are matched against the current pathname for the active state.
const NAV_LINKS: NavLink[] = [
  { href: '/academy', label: 'آکادمی' },
  { href: '/connection-guide', label: 'راهنمای اتصال' },
  { href: MAIN_SITE_URL, label: 'سایت اصلی', external: true },
];

export function Brand() {
  return (
    <Link href="/" aria-label="روکو بروکر" className="flex items-center gap-2 shrink-0">
      <img
        src="/logo.png"
        alt="روکو بروکر"
        style={{ height: 36 }}
        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
      />
    </Link>
  );
}

// Self-contained site header. Fetches the current user on mount and
// switches between «ورود / ثبت‌نام» (logged out) and an avatar dropdown
// (logged in). On `<md` collapses to a brand + bell + hamburger row
// with a slide-in drawer.
export function SiteHeader() {
  const [me, setMe] = useState<Me | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!getToken()) { setAuthChecked(true); return; }
    api('/api/auth/me')
      .then((r) => setMe(r.user))
      .catch(() => clearToken())
      .finally(() => setAuthChecked(true));
  }, []);

  // Close the drawer on route change.
  useEffect(() => { setDrawerOpen(false); }, [pathname]);

  // Lock body scroll while drawer is open.
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [drawerOpen]);

  const role = me?.role;

  return (
    <>
      <header className="border-b border-[var(--line)] backdrop-blur-md bg-[var(--bg)]/75 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Brand />
            <nav className="hidden md:flex items-center gap-6 text-sm">
              {NAV_LINKS.map((l) => <NavItem key={l.href} link={l} pathname={pathname} />)}
            </nav>
          </div>

          <div className="flex items-center gap-1.5">
            {role === 'client' && <span className="hidden md:inline-flex"><WalletWidget /></span>}
            {role && <NotificationBell role={role} />}

            <div className="hidden md:flex items-center">
              {authChecked && (me ? <AccountMenu me={me} /> : <AuthCta />)}
            </div>

            <button
              type="button"
              className="md:hidden btn btn-ghost btn-icon"
              aria-label={drawerOpen ? 'بستن منو' : 'باز کردن منو'}
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((v) => !v)}
            >
              <HamburgerIcon open={drawerOpen} />
            </button>
          </div>
        </div>
      </header>

      <MobileDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        me={me}
        pathname={pathname}
        authChecked={authChecked}
      />
    </>
  );
}

function NavItem({ link, pathname }: { link: NavLink; pathname: string | null }) {
  const active =
    !link.external &&
    !!pathname &&
    (pathname === link.href || pathname.startsWith(link.href + '/'));
  const className =
    'transition-colors py-2 ' +
    (active
      ? 'text-[var(--ink)] font-medium'
      : 'text-[var(--ink-2)] hover:text-[var(--ink)]');
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noreferrer" className={className}>
        {link.label}
      </a>
    );
  }
  return (
    <Link href={link.href} className={className} aria-current={active ? 'page' : undefined}>
      {link.label}
    </Link>
  );
}

function AuthCta() {
  return (
    <Link href="/client-login" className="btn btn-primary btn-sm">
      ورود / ثبت‌نام
    </Link>
  );
}

function AccountMenu({ me }: { me: Me }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const initials =
    (me.firstName?.[0] || '') + (me.lastName?.[0] || '') || (me.email?.[0]?.toUpperCase() || '?');
  const home = me.role === 'client' ? '/account' : '/dashboard';

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="flex items-center gap-2 rounded-full pl-2 pr-1 py-1 border border-[var(--line)] hover:border-[var(--line-bright)] transition-colors"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="text-sm text-[var(--ink-2)] hidden lg:inline max-w-[8rem] truncate">
          {me.firstName || me.email}
        </span>
        <span className="w-8 h-8 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] text-xs font-semibold flex items-center justify-center overflow-hidden">
          {me.avatarUrl
            ? <img src={me.avatarUrl} alt="" className="w-full h-full object-cover" />
            : initials}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 mt-2 w-60 rounded-lg border border-[var(--line)] bg-[var(--surface)] shadow-lg overflow-hidden text-sm z-40"
        >
          <div className="px-3 py-3 border-b border-[var(--line)]">
            <div className="font-medium truncate">
              {(me.firstName || '') + (me.lastName ? ' ' + me.lastName : '') || me.email}
            </div>
            {me.email && (
              <div className="text-xs text-[var(--ink-3)] truncate" dir="ltr">{me.email}</div>
            )}
          </div>

          <Link
            href={home}
            className="block px-3 py-2 hover:bg-[var(--surface-2)]"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            {me.role === 'client' ? 'حساب کاربری' : 'داشبورد'}
          </Link>

          <div className="border-t border-[var(--line)] flex items-center justify-between px-3 py-2">
            <span className="text-[var(--ink-2)] text-xs">تنظیمات</span>
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <MuteToggle />
              <DensityToggle />
            </div>
          </div>

          <button
            type="button"
            className="block w-full text-right px-3 py-2 border-t border-[var(--line)] hover:bg-[var(--surface-2)] text-[var(--danger)]"
            role="menuitem"
            onClick={() => { clearToken(); location.reload(); }}
          >
            خروج
          </button>
        </div>
      )}
    </div>
  );
}

function MobileDrawer({
  open, onClose, me, pathname, authChecked,
}: {
  open: boolean;
  onClose: () => void;
  me: Me | null;
  pathname: string | null;
  authChecked: boolean;
}) {
  return (
    <div
      className={'md:hidden fixed inset-0 z-40 ' + (open ? '' : 'pointer-events-none')}
      aria-hidden={!open}
    >
      <div
        className={
          'absolute inset-0 bg-black/40 transition-opacity duration-200 ' +
          (open ? 'opacity-100' : 'opacity-0')
        }
        onClick={onClose}
      />
      <aside
        className={
          'absolute top-0 right-0 h-full w-[80%] max-w-sm bg-[var(--bg)] border-l border-[var(--line)] ' +
          'shadow-xl transition-transform duration-200 will-change-transform ' +
          (open ? 'translate-x-0' : 'translate-x-full')
        }
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-[var(--line)]">
          <Brand />
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="بستن منو"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="overflow-y-auto h-[calc(100%-4rem)] py-2">
          <nav className="flex flex-col">
            {NAV_LINKS.map((l) => {
              const active =
                !l.external && !!pathname &&
                (pathname === l.href || pathname.startsWith(l.href + '/'));
              const className =
                'px-5 py-3 text-base border-r-2 ' +
                (active
                  ? 'text-[var(--ink)] border-[var(--accent)] bg-[var(--surface-2)]'
                  : 'text-[var(--ink-2)] border-transparent hover:bg-[var(--surface-2)]');
              return l.external ? (
                <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className={className}>
                  {l.label}
                </a>
              ) : (
                <Link key={l.href} href={l.href} className={className}>{l.label}</Link>
              );
            })}
          </nav>

          {authChecked && (
            <div className="border-t border-[var(--line)] mt-2 pt-2 px-5">
              {me ? (
                <>
                  <div className="py-2">
                    <div className="text-sm font-medium truncate">
                      {(me.firstName || '') + (me.lastName ? ' ' + me.lastName : '') || me.email}
                    </div>
                    {me.email && (
                      <div className="text-xs text-[var(--ink-3)] truncate" dir="ltr">{me.email}</div>
                    )}
                  </div>
                  <Link
                    href={me.role === 'client' ? '/account' : '/dashboard'}
                    className="block py-2 text-sm text-[var(--ink-2)] hover:text-[var(--ink)]"
                  >
                    {me.role === 'client' ? 'حساب کاربری' : 'داشبورد'}
                  </Link>
                  <button
                    type="button"
                    className="block w-full text-right py-2 text-sm text-[var(--danger)]"
                    onClick={() => { clearToken(); location.reload(); }}
                  >
                    خروج
                  </button>
                </>
              ) : (
                <Link
                  href="/client-login"
                  className="btn btn-primary btn-sm w-full justify-center mt-2"
                >
                  ورود / ثبت‌نام
                </Link>
              )}
            </div>
          )}

          <div className="border-t border-[var(--line)] mt-2 pt-3 px-5 flex items-center justify-between">
            <span className="text-xs text-[var(--ink-3)]">تنظیمات</span>
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <MuteToggle />
              <DensityToggle />
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

function HamburgerIcon({ open }: { open: boolean }) {
  return open ? <CloseIcon /> : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <line x1="6" y1="6" x2="18" y2="18" />
      <line x1="6" y1="18" x2="18" y2="6" />
    </svg>
  );
}
