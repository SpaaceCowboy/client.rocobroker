'use client';
import type { ReactNode } from 'react';
import type { Tab } from './types';

type Item = {
  id: Tab;
  label: string;
  icon: ReactNode;
  adminOnly?: boolean;
};

type Group = { label: string; items: Item[] };

const GROUPS: Group[] = [
  {
    label: 'صف کاری',
    items: [
      { id: 'kyc',     label: 'KYC',       icon: <IdIcon /> },
      { id: 'tickets', label: 'تیکت‌ها',   icon: <TicketIcon /> },
      { id: 'chat',    label: 'چت‌ها',     icon: <ChatIcon /> },
    ],
  },
  {
    label: 'افراد',
    items: [
      { id: 'clients',        label: 'کاربران',           icon: <UsersIcon /> },
      { id: 'internal_notes', label: 'یادداشت‌های داخلی', icon: <NoteIcon /> },
    ],
  },
  {
    label: 'کاتالوگ',
    items: [
      { id: 'providers',      label: 'ارائه‌دهندگان',   icon: <BuildingIcon /> },
      { id: 'social_trading', label: 'سوشال تریدینگ',   icon: <TrendingIcon /> },
      { id: 'academy',        label: 'آکادمی',           icon: <BookIcon /> },
    ],
  },
  {
    label: 'سامانه',
    items: [
      { id: 'changelog', label: 'تغییرات اخیر', icon: <ClipboardIcon /> },
      { id: 'audit',     label: 'لاگ عملیات',   icon: <ShieldIcon />, adminOnly: true },
    ],
  },
];

type Props = {
  tab: Tab;
  setTab: (t: Tab) => void;
  role: 'support' | 'admin' | string;
  badges?: Partial<Record<Tab, number>>;
};

export function Sidebar({ tab, setTab, role, badges = {} }: Props) {
  return (
    <>
      {/* Desktop sidebar — sticky vertical nav, full labels. */}
      <aside className="hidden md:block w-56 shrink-0">
        <nav className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto pl-2 pr-1 py-1 space-y-5">
          {GROUPS.map((g) => (
            <Group key={g.label} group={g} tab={tab} setTab={setTab} role={role} badges={badges} />
          ))}
        </nav>
      </aside>

      {/* Mobile / narrow — horizontal scrolling tab strip. */}
      <nav className="md:hidden flex gap-1 overflow-x-auto pb-3 -mx-2 px-2">
        {GROUPS.flatMap((g) => g.items)
          .filter((i) => !i.adminOnly || role === 'admin')
          .map((i) => {
            const active = tab === i.id;
            const badge = badges[i.id];
            return (
              <button
                key={i.id}
                onClick={() => setTab(i.id)}
                className={
                  'shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ' +
                  (active
                    ? 'border-[var(--accent)] bg-[var(--surface-2)] text-[var(--ink)]'
                    : 'border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]')
                }
              >
                <span className="w-4 h-4">{i.icon}</span>
                <span>{i.label}</span>
                {badge ? <Badge value={badge} /> : null}
              </button>
            );
          })}
      </nav>
    </>
  );
}

function Group({ group, tab, setTab, role, badges }: { group: Group } & Props) {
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
          return (
            <li key={i.id}>
              <button
                onClick={() => setTab(i.id)}
                aria-current={active ? 'page' : undefined}
                className={
                  'w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-right transition-colors ' +
                  (active
                    ? 'bg-[var(--surface-2)] text-[var(--ink)] font-medium'
                    : 'text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]')
                }
              >
                <span
                  className={
                    'w-4 h-4 shrink-0 ' +
                    (active ? 'text-[var(--accent)]' : 'text-[var(--ink-3)]')
                  }
                >
                  {i.icon}
                </span>
                <span className="flex-1 truncate">{i.label}</span>
                {badge ? <Badge value={badge} /> : null}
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
    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--status-pending)] text-white leading-none min-w-[1.25rem] text-center">
      {value > 99 ? '۹۹+' : new Intl.NumberFormat('fa-IR').format(value)}
    </span>
  );
}

/* ── Icons (lucide-style, 16px stroke) ───────────────────────────── */

function IdIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="100%" height="100%" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="12" r="2" />
      <path d="M14 10h4M14 14h3M5 17c1-2 3-2.5 4-2.5s3 .5 4 2.5" />
    </svg>
  );
}

function TicketIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="100%" height="100%" aria-hidden>
      <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4z" />
      <path d="M13 6v12" strokeDasharray="2 2" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="100%" height="100%" aria-hidden>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="100%" height="100%" aria-hidden>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function NoteIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="100%" height="100%" aria-hidden>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="8" y1="13" x2="16" y2="13" />
      <line x1="8" y1="17" x2="13" y2="17" />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="100%" height="100%" aria-hidden>
      <rect x="4" y="3" width="16" height="18" rx="1.5" />
      <line x1="9" y1="8" x2="9" y2="8.01" />
      <line x1="15" y1="8" x2="15" y2="8.01" />
      <line x1="9" y1="12" x2="9" y2="12.01" />
      <line x1="15" y1="12" x2="15" y2="12.01" />
      <path d="M10 21v-4h4v4" />
    </svg>
  );
}

function TrendingIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="100%" height="100%" aria-hidden>
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="100%" height="100%" aria-hidden>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

function ClipboardIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="100%" height="100%" aria-hidden>
      <path d="M9 2h6a1 1 0 0 1 1 1v2H8V3a1 1 0 0 1 1-1z" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <line x1="8" y1="11" x2="16" y2="11" />
      <line x1="8" y1="15" x2="13" y2="15" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="100%" height="100%" aria-hidden>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}
