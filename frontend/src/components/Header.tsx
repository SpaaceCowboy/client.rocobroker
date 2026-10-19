'use client';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ChevronDown, Menu, X } from 'lucide-react';
import { api, clearToken, getToken } from '@/lib/api';
import { ThemeToggle } from './ThemeToggle';
import { MuteToggle } from './MuteToggle';
import { DensityToggle } from './DensityToggle';
import { NotificationBell } from './NotificationBell';
import { WalletWidget } from './WalletWidget';
import { BrandMark } from './BrandMark';
import { MAIN_SITE_URL } from '@/lib/config';

type Me = {
  role: 'client' | 'support' | 'admin';
  firstName?: string;
  lastName?: string;
  email?: string;
  avatarUrl?: string;
  kycStatus?: string;
};
type NavLink = { href: string; label: string; external?: boolean; exact?: boolean; verifiedOnly?: boolean };
type NavGroup = { label: string; links: NavLink[] };
type NavEntry = NavLink | NavGroup;

const PUBLIC_NAV: NavEntry[] = [
  { href: '/academy', label: 'آکادمی' },
  { href: '/connection-guide', label: 'راهنمای اتصال' },
  { href: MAIN_SITE_URL, label: 'سایت اصلی', external: true },
];
const CLIENT_NAV: NavEntry[] = [
  { href: '/', label: 'نمای کلی', exact: true },
  { label: 'حساب‌ها و معاملات', links: [
    { href: '/account/profile#client-accounts', label: 'حساب‌های معاملاتی', verifiedOnly: true },
    { href: '/social-trading', label: 'سوشال تریدینگ', verifiedOnly: true },
    { href: '/account/social-trading', label: 'آمار اشتراک‌ها', verifiedOnly: true },
  ] },
  { label: 'کیف‌پول', links: [
    { href: '/account/wallet', label: 'موجودی و آدرس کیف‌پول', verifiedOnly: true },
    { href: '/wallet/deposit', label: 'واریز', verifiedOnly: true },
    { href: '/wallet/withdraw', label: 'برداشت', verifiedOnly: true },
  ] },
  { label: 'پشتیبانی', links: [
    { href: '/support', label: 'مرکز پشتیبانی' },
    { href: '/ticket', label: 'تیکت‌ها' },
    { href: '/chat', label: 'چت زنده' },
    { href: '/connection-guide', label: 'راهنمای اتصال' },
  ] },
  { href: '/academy', label: 'آکادمی' },
];
const ACCOUNT_LINKS: NavLink[] = [
  { href: '/account/profile', label: 'اطلاعات شخصی' },
  { href: '/account/kyc', label: 'وضعیت احراز هویت' },
  { href: '/account/settings', label: 'امنیت و تنظیمات' },
];

export function Brand() {
  return <Link href="/" aria-label="روکو بروکر — صفحه اصلی" className="portal-brand"><BrandMark /></Link>;
}

function isActive(link: NavLink, pathname: string | null) {
  if (!pathname || link.external || link.href.includes('#')) return false;
  const path = link.href.split('?')[0];
  return link.exact ? pathname === path : pathname === path || pathname.startsWith(path + '/');
}

function Preferences() {
  return <div className="portal-preferences"><span>تنظیمات نمایش</span><div className="flex items-center gap-1"><ThemeToggle /><MuteToggle /><DensityToggle /></div></div>;
}

function PortalLink({ link, pathname, onNavigate, className = '' }: {
  link: NavLink; pathname: string | null; onNavigate?: () => void; className?: string;
}) {
  const props = { className: `portal-nav-link ${className}`, 'data-active': isActive(link, pathname), onClick: onNavigate };
  return link.external
    ? <a href={link.href} target="_blank" rel="noreferrer" {...props}>{link.label}</a>
    : <Link href={link.href} aria-current={isActive(link, pathname) ? 'page' : undefined} {...props}>{link.label}</Link>;
}

// Disclosures use native links and Tab order rather than pretending to be ARIA
// menus. Escape restores the trigger; click outside closes without stealing focus.
function Disclosure({ label, active = false, children, className = '' }: {
  label: React.ReactNode; active?: boolean; children: React.ReactNode; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const pathname = usePathname();
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!container.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return (
    <div className={`portal-disclosure ${className}`} ref={container}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); trigger.current?.focus(); }
      }}>
      <button type="button" ref={trigger} className="portal-nav-trigger" data-active={active}
        aria-expanded={open} aria-controls={id} onClick={() => setOpen(v => !v)}>
        {label}<ChevronDown size={14} aria-hidden className={open ? 'rotate-180' : ''} />
      </button>
      {open && <div id={id} className="portal-dropdown" onClick={(e) => {
        if ((e.target as HTMLElement).closest('a')) setOpen(false);
      }}>{children}</div>}
    </div>
  );
}

function GroupLinks({ group, me, pathname, onNavigate }: { group: NavGroup; me: Me | null; pathname: string | null; onNavigate?: () => void }) {
  const restricted = me?.kycStatus !== 'approved' && group.links.some(link => link.verifiedOnly);
  return <>
    {restricted ? <div className="portal-verification-note">
      <p>برای دسترسی به خدمات مالی، احراز هویت خود را تکمیل کنید.</p>
      <Link href="/account/kyc" className="link" onClick={onNavigate}>مشاهده وضعیت احراز هویت ←</Link>
    </div> : group.links.map(link => <PortalLink key={link.href} link={link} pathname={pathname} onNavigate={onNavigate} />)}
  </>;
}

function AccountLinks({ me, pathname, onNavigate }: { me: Me; pathname: string | null; onNavigate?: () => void }) {
  return <>
    <div className="portal-account-summary"><strong>{[me.firstName, me.lastName].filter(Boolean).join(' ') || 'حساب کاربری'}</strong>
      {me.email && <span dir="ltr">{me.email}</span>}
    </div>
    {me.role === 'client' ? ACCOUNT_LINKS.map(link => <PortalLink key={link.href} link={link} pathname={pathname} onNavigate={onNavigate} />)
      : <PortalLink link={{ href:'/dashboard', label:'داشبورد پشتیبانی' }} pathname={pathname} onNavigate={onNavigate} />}
    <Preferences />
    <button type="button" className="portal-logout" onClick={() => { clearToken(); location.reload(); }}>خروج از حساب</button>
  </>;
}

export function SiteHeader() {
  const [me, setMe] = useState<Me | null>(null);
  const [checked, setChecked] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const [sessionReload, reloadSession] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    let live = true;
    setSessionError('');
    if (!getToken()) { setChecked(true); return; }
    api('/api/auth/me').then(r => { if (live) setMe(r.user); })
      .catch((error) => { if (live) setSessionError(error.message || 'دریافت اطلاعات حساب ممکن نشد.'); }).finally(() => { if (live) setChecked(true); });
    return () => { live = false; };
  }, [sessionReload]);
  useEffect(() => { setDrawerOpen(false); }, [pathname]);
  useEffect(() => {
    if (!drawerOpen || !dialog.current) return;
    const el = dialog.current;
    const previousOverflow = document.body.style.overflow;
    const media = window.matchMedia('(min-width: 1200px)');
    function resize() { if (media.matches) setDrawerOpen(false); }
    el.showModal();
    el.querySelector<HTMLElement>('a[href],button')?.focus();
    document.body.style.overflow = 'hidden';
    media.addEventListener('change', resize);
    return () => {
      el.close();
      document.body.style.overflow = previousOverflow;
      media.removeEventListener('change', resize);
      mobileTrigger.current?.focus();
    };
  }, [drawerOpen]);
  const entries = me?.role === 'client' ? CLIENT_NAV : me ? [{href:'/dashboard', label:'داشبورد'}] : PUBLIC_NAV;
  return <>
    <header className="portal-header">
      <div className="portal-header-frame">
        <Brand />
        <nav className="portal-desktop-nav" aria-label="ناوبری اصلی">
          {entries.map(entry => 'links' in entry
            ? <Disclosure key={entry.label} label={entry.label} active={entry.links.some(link => isActive(link, pathname))}>
                <GroupLinks group={entry} me={me} pathname={pathname} />
              </Disclosure>
            : <PortalLink key={entry.href} link={entry} pathname={pathname} />)}
        </nav>
        <div className="portal-header-actions">
          {me?.role === 'client' && <div className="portal-header-balance"><WalletWidget /></div>}
          {me && <NotificationBell role={me.role} />}
          <div className="portal-desktop-account">
            {checked && (sessionError ? <button type="button" className="btn btn-ghost" onClick={() => reloadSession(v => v + 1)}>تلاش مجدد</button> : me ? <Disclosure className="portal-account" label={<>
              <span className="portal-avatar">{me.avatarUrl ? <img src={me.avatarUrl} alt="" /> : (me.firstName?.[0] || me.email?.[0] || 'ر')}</span>
              <span className="portal-account-name">{me.firstName || 'حساب من'}</span>
            </>} active={!!pathname?.startsWith('/account')}><AccountLinks me={me} pathname={pathname} /></Disclosure>
              : <><ThemeToggle /><Link className="portal-login" href="/client-login">ورود</Link><Link className="portal-join" href="/#register">ایجاد حساب</Link></>)}
          </div>
          <button type="button" ref={mobileTrigger} className="btn btn-ghost btn-icon portal-mobile-trigger"
            aria-label="باز کردن منو" aria-expanded={drawerOpen} aria-controls="portal-mobile-drawer" onClick={() => setDrawerOpen(true)}><Menu size={21} /></button>
        </div>
      </div>
    </header>
    <dialog id="portal-mobile-drawer" ref={dialog} className="portal-mobile-drawer" aria-label="منوی پرتال" aria-modal="true"
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),[tabindex="0"]')).filter(el => el.getClientRects().length > 0);
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }}
      onCancel={(e) => { e.preventDefault(); setDrawerOpen(false); }}
      onClick={(e) => { if (e.target === e.currentTarget) setDrawerOpen(false); }}>
      <div className="portal-mobile-panel">
        <div className="portal-mobile-heading"><Brand /><button type="button" className="btn btn-ghost btn-icon" aria-label="بستن منو" onClick={() => setDrawerOpen(false)}><X size={21} /></button></div>
        <nav aria-label="ناوبری موبایل">{entries.map(entry => 'links' in entry
          ? <section className="portal-mobile-group" key={entry.label}><h2>{entry.label}</h2><GroupLinks group={entry} me={me} pathname={pathname} onNavigate={() => setDrawerOpen(false)} /></section>
          : <PortalLink key={entry.href} link={entry} pathname={pathname} onNavigate={() => setDrawerOpen(false)} />)}</nav>
        {checked && (sessionError ? <div className="portal-verification-note" role="alert">{sessionError}<button type="button" className="btn btn-outline w-full mt-3" onClick={() => reloadSession(v => v + 1)}>تلاش مجدد</button></div> : me ? <AccountLinks me={me} pathname={pathname} onNavigate={() => setDrawerOpen(false)} />
          : <div className="portal-mobile-auth"><Link href="/client-login" className="btn btn-outline" onClick={() => setDrawerOpen(false)}>ورود</Link><Link href="/#register" className="btn btn-primary" onClick={() => setDrawerOpen(false)}>ایجاد حساب</Link><Preferences /></div>)}
      </div>
    </dialog>
  </>;
}
