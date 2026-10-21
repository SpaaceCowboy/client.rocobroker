'use client';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  ArrowDownToLine, ArrowUpFromLine, Briefcase, ChartNoAxesColumn, ChevronDown, ChevronLeft, CircleHelp, ExternalLink, Globe,
  GraduationCap, House, Layers3, LayoutDashboard, LifeBuoy, Lock, Menu, MessageCircle, Settings, ShieldCheck, Ticket,
  TrendingUp, UserRound, Wallet, X, type LucideIcon,
} from 'lucide-react';
import { api, clearToken, friendlyError, getToken } from '@/lib/api';
import { ThemeToggle } from './ThemeToggle';
import { MuteToggle } from './MuteToggle';
import { DensityToggle } from './DensityToggle';
import { NotificationBell } from './NotificationBell';
import { DrawerBalance, WalletWidget, useBalances } from './WalletWidget';
import { BrandMark } from './BrandMark';
import { MAIN_SITE_URL } from '@/lib/config';
import { kycAction } from '@/lib/kycAction';

type Me = {
  role: 'client' | 'support' | 'admin';
  firstName?: string;
  lastName?: string;
  email?: string;
  avatarUrl?: string;
  kycStatus?: string;
};
type NavLink = { href: string; label: string; icon?: LucideIcon; external?: boolean; exact?: boolean; verifiedOnly?: boolean };
type NavGroup = { label: string; icon?: LucideIcon; links: NavLink[] };
type NavEntry = NavLink | NavGroup;

const PUBLIC_NAV: NavEntry[] = [
  { href: '/academy', label: 'آکادمی', icon: GraduationCap },
  { href: '/connection-guide', label: 'راهنمای اتصال', icon: Globe },
  { href: MAIN_SITE_URL, label: 'سایت اصلی', icon: House, external: true },
];
const CLIENT_NAV: NavEntry[] = [
  { href: '/', label: 'نمای کلی', icon: LayoutDashboard, exact: true },
  { label: 'حساب‌ها و معاملات', icon: Briefcase, links: [
    { href: '/account/profile#client-accounts', label: 'حساب‌های معاملاتی', icon: Layers3, verifiedOnly: true },
    { href: '/social-trading', label: 'سوشال تریدینگ', icon: TrendingUp, verifiedOnly: true },
    { href: '/account/social-trading', label: 'آمار اشتراک‌ها', icon: ChartNoAxesColumn, verifiedOnly: true },
  ] },
  { label: 'کیف‌پول', icon: Wallet, links: [
    { href: '/account/wallet', label: 'موجودی و آدرس کیف‌پول', icon: Wallet, verifiedOnly: true },
    { href: '/wallet/deposit', label: 'واریز', icon: ArrowDownToLine, verifiedOnly: true },
    { href: '/wallet/withdraw', label: 'برداشت', icon: ArrowUpFromLine, verifiedOnly: true },
  ] },
  { label: 'پشتیبانی', icon: LifeBuoy, links: [
    { href: '/support', label: 'مرکز پشتیبانی', icon: CircleHelp },
    { href: '/ticket', label: 'تیکت‌ها', icon: Ticket },
    { href: '/chat', label: 'چت زنده', icon: MessageCircle },
    { href: '/connection-guide', label: 'راهنمای اتصال', icon: Globe },
  ] },
  { href: '/academy', label: 'آکادمی', icon: GraduationCap },
];
const ACCOUNT_LINKS: NavLink[] = [
  { href: '/account/profile', label: 'اطلاعات شخصی', icon: UserRound },
  { href: '/account/kyc', label: 'احراز هویت', icon: ShieldCheck },
  { href: '/account/settings', label: 'امنیت و تنظیمات', icon: Settings },
];

export function Brand() {
  return <Link href="/" aria-label="روکو بروکر — صفحه اصلی" className="portal-brand"><BrandMark /></Link>;
}

// One icon size and stroke for the whole nav; the icon is decorative (the label names the item).
function NavIcon({ icon: Icon }: { icon?: LucideIcon }) {
  return Icon ? <Icon size={16} strokeWidth={1.8} aria-hidden className="shrink-0" /> : null;
}

function isActive(link: NavLink, pathname: string | null) {
  if (!pathname || link.external || link.href.includes('#')) return false;
  const path = link.href.split('?')[0];
  return link.exact ? pathname === path : pathname === path || pathname.startsWith(path + '/');
}

function Preferences({ staff = false }: { staff?: boolean }) {
  // Density only changes the staff dashboard's list cards, so clients are not offered it.
  return <div className="portal-preferences"><span>تنظیمات نمایش</span><div className="flex items-center gap-1"><ThemeToggle /><MuteToggle />{staff && <DensityToggle />}</div></div>;
}

function PortalLink({ link, pathname, onNavigate, className = '' }: {
  link: NavLink; pathname: string | null; onNavigate?: () => void; className?: string;
}) {
  const props = { className: `portal-nav-link ${className}`, 'data-active': isActive(link, pathname), onClick: onNavigate };
  const content = <><NavIcon icon={link.icon} />{link.label}{link.external && <><ExternalLink size={12} aria-hidden className="shrink-0 text-[var(--ink-3)]" /><span className="sr-only">(در تب جدید باز می‌شود)</span></>}</>;
  return link.external
    ? <a href={link.href} target="_blank" rel="noreferrer" {...props}>{content}</a>
    : <Link href={link.href} aria-current={isActive(link, pathname) ? 'page' : undefined} {...props}>{content}</Link>;
}

// Disclosures use native links and Tab order rather than pretending to be ARIA
// menus. Escape restores the trigger; click outside closes without stealing focus.
function Disclosure({ label, active = false, locked = false, children, className = '' }: {
  label: React.ReactNode; active?: boolean; locked?: boolean; children: React.ReactNode; className?: string;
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
        {label}
        {locked && <><Lock size={12} strokeWidth={1.8} aria-hidden className="text-[var(--ink-3)]" /><span className="sr-only">(نیازمند احراز هویت)</span></>}
        <ChevronDown size={14} aria-hidden className={open ? 'rotate-180' : ''} />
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
      <p>{kycAction(me?.kycStatus).note}</p>
      <Link href={kycAction(me?.kycStatus).href} className="link" onClick={onNavigate}>{kycAction(me?.kycStatus).label} <ChevronLeft size={14} aria-hidden className="inline align-middle" /></Link>
    </div> : group.links.map(link => <PortalLink key={link.href} link={link} pathname={pathname} onNavigate={onNavigate} />)}
  </>;
}

function AccountLinks({ me, pathname, onNavigate }: { me: Me; pathname: string | null; onNavigate?: () => void }) {
  return <>
    <div className="portal-account-summary"><strong>{[me.firstName, me.lastName].filter(Boolean).join(' ') || 'حساب کاربری'}</strong>
      {me.email && <span dir="ltr">{me.email}</span>}
    </div>
    {me.role === 'client' ? ACCOUNT_LINKS.map(link => <PortalLink key={link.href} link={link} pathname={pathname} onNavigate={onNavigate} />)
      : <PortalLink link={{ href:'/dashboard', label:'داشبورد پشتیبانی', icon: LayoutDashboard }} pathname={pathname} onNavigate={onNavigate} />}
    <Preferences staff={me.role !== 'client'} />
    <button type="button" className="portal-logout" onClick={() => { clearToken(); location.reload(); }}>خروج از حساب</button>
  </>;
}

export function SiteHeader() {
  const [me, setMe] = useState<Me | null>(null);
  const balances = useBalances(me);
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
      .catch((error) => { if (live) setSessionError(friendlyError(error)); }).finally(() => { if (live) setChecked(true); });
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
    el.querySelector<HTMLElement>('[aria-label="بستن منو"]')?.focus();
    document.body.style.overflow = 'hidden';
    media.addEventListener('change', resize);
    return () => {
      el.close();
      document.body.style.overflow = previousOverflow;
      media.removeEventListener('change', resize);
      mobileTrigger.current?.focus();
    };
  }, [drawerOpen]);
  // A failed session check must not masquerade as a logged-out visitor, so it shows no nav (the retry button remains).
  const entries: NavEntry[] = me?.role === 'client' ? CLIENT_NAV : me ? [{ href: '/dashboard', label: 'داشبورد', icon: LayoutDashboard }] : sessionError ? [] : PUBLIC_NAV;
  const clientLocked = me?.role === 'client' && me.kycStatus !== 'approved';
  // One highlighted trigger per route: the account menu only lights up for routes no nav entry owns.
  const navOwnsRoute = entries.some(entry => 'links' in entry ? entry.links.some(link => isActive(link, pathname)) : isActive(entry, pathname));
  const accountActive = !navOwnsRoute && (!!pathname?.startsWith('/account') || pathname === '/kyc');
  return <>
    <header className="portal-header" data-checked={checked}>
      <div className="portal-header-frame">
        <button type="button" ref={mobileTrigger} className="btn btn-ghost btn-icon portal-mobile-trigger"
          aria-label="باز کردن منو" aria-expanded={drawerOpen} aria-controls="portal-mobile-drawer" onClick={() => setDrawerOpen(true)}><Menu size={21} aria-hidden /></button>
        <Brand />
        <nav className="portal-desktop-nav" aria-label="ناوبری اصلی">
          {entries.map(entry => 'links' in entry
            ? <Disclosure key={entry.label} label={<><NavIcon icon={entry.icon} />{entry.label}</>} active={entry.links.some(link => isActive(link, pathname))} locked={clientLocked && entry.links.some(link => link.verifiedOnly)}>
                <GroupLinks group={entry} me={me} pathname={pathname} />
              </Disclosure>
            : <PortalLink key={entry.href} link={entry} pathname={pathname} />)}
        </nav>
        <div className="portal-header-actions">
          {me?.role === 'client' && <div className="portal-header-balance"><WalletWidget me={me} balances={balances} /></div>}
          {me && <NotificationBell role={me.role} />}
          <div className="portal-desktop-account">
            {checked && (sessionError ? <button type="button" className="btn btn-ghost" onClick={() => reloadSession(v => v + 1)}>تلاش مجدد</button> : me ? <Disclosure className="portal-account" label={<>
              <span className="portal-avatar" aria-hidden>{me.avatarUrl ? <img src={me.avatarUrl} alt="" /> : (me.firstName?.[0] || me.email?.[0] || 'ر')}</span>
              <span className="portal-account-name">{me.firstName || 'حساب من'}</span>
            </>} active={accountActive}><AccountLinks me={me} pathname={pathname} /></Disclosure>
              : <><ThemeToggle /><Link className="portal-login" href="/client-login">ورود</Link><Link className="portal-join" href="/#register">ایجاد حساب</Link></>)}
          </div>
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
        <div className="portal-mobile-heading"><Brand /><button type="button" className="btn btn-ghost btn-icon" aria-label="بستن منو" onClick={() => setDrawerOpen(false)}><X size={21} aria-hidden /></button></div>
        <DrawerBalance me={me} balances={balances} onNavigate={() => setDrawerOpen(false)} />
        <nav aria-label="ناوبری موبایل">{entries.map(entry => 'links' in entry
          ? <section className="portal-mobile-group" key={entry.label}><h2>{entry.label}</h2><GroupLinks group={entry} me={me} pathname={pathname} onNavigate={() => setDrawerOpen(false)} /></section>
          : <PortalLink key={entry.href} link={entry} pathname={pathname} onNavigate={() => setDrawerOpen(false)} />)}</nav>
        {checked && (sessionError ? <div className="portal-verification-note" role="alert">{sessionError}<button type="button" className="btn btn-outline w-full mt-3" onClick={() => reloadSession(v => v + 1)}>تلاش مجدد</button></div> : me ? <AccountLinks me={me} pathname={pathname} onNavigate={() => setDrawerOpen(false)} />
          : <div className="portal-mobile-auth"><Link href="/client-login" className="btn btn-outline" onClick={() => setDrawerOpen(false)}>ورود</Link><Link href="/#register" className="btn btn-primary" onClick={() => setDrawerOpen(false)}>ایجاد حساب</Link><Preferences /></div>)}
      </div>
    </dialog>
  </>;
}
