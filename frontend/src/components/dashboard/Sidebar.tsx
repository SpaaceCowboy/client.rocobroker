'use client';
import type { ReactNode } from 'react';
import {
  IdCard, Ticket, MessageSquare, Users, FileText,
  Building2, TrendingUp, BookOpen, ClipboardList, ShieldCheck,
  LayoutDashboard, MessagesSquare,
} from 'lucide-react';
import { formatNumber } from '@/lib/format';
import type { Tab } from './types';

type Item = {
  id: Tab;
  label: string;
  icon: ReactNode;
  adminOnly?: boolean;
  disabled?: boolean;
  upcoming?: boolean;
};

type Group = { label: string; items: Item[] };

const ICON_PROPS = { size: 16, strokeWidth: 1.8 } as const;

const GROUPS: Group[] = [
  {
    label: 'نمای کلی',
    items: [
      { id: 'overview', label: 'مرکز عملیات', icon: <LayoutDashboard {...ICON_PROPS} /> },
    ],
  },
  {
    label: 'صف کاری',
    items: [
      { id: 'kyc',     label: 'KYC',       icon: <IdCard {...ICON_PROPS} /> },
      { id: 'tickets', label: 'تیکت‌ها',   icon: <Ticket {...ICON_PROPS} /> },
      { id: 'chat',    label: 'چت‌ها',     icon: <MessageSquare {...ICON_PROPS} /> },
    ],
  },
  {
    label: 'افراد',
    items: [
      { id: 'clients',        label: 'کاربران',           icon: <Users {...ICON_PROPS} /> },
      { id: 'staff_chat',     label: 'گفتگوی کارکنان',    icon: <MessagesSquare {...ICON_PROPS} />, disabled: true, upcoming: true },
      { id: 'internal_notes', label: 'یادداشت‌های داخلی', icon: <FileText {...ICON_PROPS} /> },
    ],
  },
  {
    label: 'کاتالوگ',
    items: [
      { id: 'providers',      label: 'ارائه‌دهندگان',   icon: <Building2 {...ICON_PROPS} /> },
      { id: 'social_trading', label: 'سوشال تریدینگ',   icon: <TrendingUp {...ICON_PROPS} /> },
      { id: 'academy',        label: 'آکادمی',           icon: <BookOpen {...ICON_PROPS} /> },
    ],
  },
  {
    label: 'سامانه',
    items: [
      { id: 'changelog', label: 'تغییرات اخیر', icon: <ClipboardList {...ICON_PROPS} /> },
      { id: 'audit',     label: 'لاگ عملیات',   icon: <ShieldCheck {...ICON_PROPS} />, adminOnly: true },
    ],
  },
];

type Props = {
  tab: Tab;
  setTab: (t: Tab) => void;
  role: 'support' | 'admin' | string;
  badges?: Partial<Record<Tab, number>>;
  order?: Tab[];
};

// Single source for the 1–9 tab shortcuts: the sidebar's own top-to-bottom
// order, minus disabled and role-gated items, so the digit printed on an
// item is the key that opens it.
export function sidebarTabOrder(role: string): Tab[] {
  return GROUPS.flatMap((g) => g.items)
    .filter((i) => !i.disabled && (!i.adminOnly || role === 'admin'))
    .map((i) => i.id);
}

export function Sidebar({ tab, setTab, role, badges = {} }: Props) {
  const order = sidebarTabOrder(role);
  return (
    <>
      {/* Desktop sidebar — sticky vertical nav, full labels. */}
      <aside className="portal-staff-sidebar hidden md:block w-56 shrink-0">
        <nav aria-label="بخش‌های داشبورد" className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto p-3 space-y-5">
          {GROUPS.map((g) => (
            <Group key={g.label} group={g} tab={tab} setTab={setTab} role={role} badges={badges} order={order} />
          ))}
        </nav>
      </aside>

      {/* Mobile / narrow — horizontal scrolling tab strip. */}
      <nav aria-label="بخش‌های داشبورد پشتیبانی" className="portal-staff-mobile-tabs md:hidden flex gap-1 overflow-x-auto pb-3 w-full">
        {GROUPS.flatMap((g) => g.items)
          .filter((i) => !i.adminOnly || role === 'admin')
          .map((i) => {
            const active = tab === i.id;
            const badge = badges[i.id];
            return (
              <button
                key={i.id}
                onClick={() => { if (!i.disabled) setTab(i.id); }}
                disabled={i.disabled}
                className={
                  'shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ' +
                  (active
                    ? 'border-[var(--accent)] bg-[var(--surface-2)] text-[var(--ink)]'
                    : 'border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]') +
                  (i.disabled ? ' opacity-55 cursor-not-allowed' : '')
                }
              >
                <span className="inline-flex items-center justify-center w-4 h-4">{i.icon}</span>
                <span>{i.label}</span>
                {i.upcoming && <span className="text-[9px] text-[var(--ink-3)]">به‌زودی</span>}
                {badge ? <Badge value={badge} /> : null}
              </button>
            );
          })}
      </nav>
    </>
  );
}

function Group({ group, tab, setTab, role, badges = {}, order = [] }: { group: Group } & Props) {
  const items = group.items.filter((i) => !i.adminOnly || role === 'admin');
  if (items.length === 0) return null;
  return (
    <div>
      <div className="px-3 mb-1.5 text-[10px] uppercase tracking-wider text-[var(--ink-3)]">
        {group.label}
      </div>
      <ul className="space-y-0.5">
        {items.map((i) => {
          const active = tab === i.id;
          const badge = badges[i.id];
          const n = order.indexOf(i.id) + 1;
          const digit = n >= 1 && n <= 9 ? n : 0;
          return (
            <li key={i.id}>
              <button
                onClick={() => { if (!i.disabled) setTab(i.id); }}
                disabled={i.disabled}
                aria-current={active ? 'page' : undefined}
                aria-keyshortcuts={digit ? String(digit) : undefined}
                className={
                  'w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-right transition-colors ' +
                  (active
                    ? 'bg-[var(--surface-2)] text-[var(--ink)] font-medium'
                    : 'text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]') +
                  (i.disabled ? ' opacity-55 cursor-not-allowed hover:bg-transparent' : '')
                }
              >
                <span
                  className={
                    'inline-flex items-center justify-center w-4 h-4 shrink-0 ' +
                    (active ? 'text-[var(--accent-ink)]' : 'text-[var(--ink-3)]')
                  }
                >
                  {i.icon}
                </span>
                <span className="flex-1 truncate">{i.label}</span>
                {i.upcoming && <span className="text-[9px] text-[var(--ink-3)]">به‌زودی</span>}
                {badge ? <Badge value={badge} /> : null}
                {digit > 0 && (
                  <kbd aria-hidden className="shrink-0 w-3 text-center text-xs font-sans -ms-1 text-[var(--ink-3)]">{formatNumber(digit)}</kbd>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Badge({ value }: { value: number }) {
  return (
    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] leading-none min-w-[1.25rem] text-center">
      {value > 99 ? '۹۹+' : formatNumber(value)}
    </span>
  );
}
