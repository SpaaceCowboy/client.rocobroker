'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDecimal, formatNumber } from '@/lib/format';
import { formatMessageTime } from '@/lib/time';
import { displayName } from '@/lib/staff';
import { reportError } from '@/lib/toast';
import { EmptyState, ListSkeleton, PanelError } from './EmptyState';
import type { Tab } from './types';

const ACTION_FA: Record<string, string> = {
  'kyc.approved': 'تایید KYC', 'kyc.rejected': 'رد KYC',
  'kyc.submitted': 'ثبت درخواست KYC', 'kyc.resubmitted': 'ارسال مجدد KYC',
  'ticket.accepted': 'پذیرش تیکت', 'ticket.transferred': 'واگذاری تیکت',
  'ticket.status.resolved': 'حل تیکت', 'ticket.status.closed': 'بستن تیکت',
  'ticket.status.in_progress': 'بررسی تیکت', 'ticket.status.escalated_tech': 'ارجاع فنی',
  'ticket.created_for_client': 'ایجاد تیکت برای کاربر',
  'chat.accepted': 'پذیرش چت', 'chat.transferred': 'واگذاری چت', 'chat.closed': 'بستن چت',
  'user.profile.update': 'ویرایش پروفایل کاربر', 'user.profile.self_update': 'ویرایش پروفایل (توسط کاربر)',
  'user.credentials.update': 'تغییر ایمیل/موبایل کاربر', 'user.credentials.self_update': 'تغییر اطلاعات ورود (توسط کاربر)',
  'user.username.self_update': 'تغییر نام کاربری', 'user.password_reset': 'بازیابی رمز عبور',
  'user.emergency_onboarding.otp_verified': 'تایید کد ورود اضطراری', 'user.emergency_onboarding.completed': 'تکمیل ورود اضطراری',
  'wallet.created': 'ثبت کیف پول', 'wallet.update': 'ویرایش کیف پول', 'wallet.self_update': 'ویرایش کیف پول (توسط کاربر)',
  'social_trading.enroll': 'ثبت‌نام در سوشال تریدینگ', 'social_trading.update': 'ویرایش حساب سوشال تریدینگ',
  'social_trading.remove': 'حذف حساب سوشال تریدینگ',
  'client_account.requested': 'درخواست حساب معاملاتی',
  'client_accounts_import.completed': 'ورود گروهی حساب‌ها', 'emergency_import.completed': 'ورود اضطراری کاربران',
  'provider.create': 'ایجاد ارائه‌دهنده', 'provider.update': 'ویرایش ارائه‌دهنده', 'provider.delete': 'حذف ارائه‌دهنده',
  'post.created': 'ایجاد پست', 'post.updated': 'ویرایش پست', 'post.deleted': 'حذف پست',
  'post_category.created': 'ایجاد دسته‌بندی', 'post_category.updated': 'ویرایش دسته‌بندی', 'post_category.deleted': 'حذف دسته‌بندی',
  'post_tag.created': 'ایجاد برچسب', 'post_tag.deleted': 'حذف برچسب',
  'task.created': 'ایجاد یادداشت داخلی', 'task.updated': 'ویرایش یادداشت داخلی', 'task.deleted': 'حذف یادداشت داخلی',
  'task.comment.added': 'افزودن نظر به یادداشت',
};

// Account / social-trading status values as stored; unknown values render raw.
const STATUS_FA: Record<string, string> = {
  active: 'فعال', inactive: 'در انتظار تایید', pending: 'در انتظار', rejected: 'ردشده',
  disabled: 'غیرفعال', suspended: 'معلق', closed: 'بسته',
};

function actionLabel(action: string): string | null {
  if (ACTION_FA[action]) return ACTION_FA[action];
  if (action.startsWith('client_account.status.')) {
    const status = action.split('.').pop() || '';
    return `تغییر وضعیت حساب معاملاتی (${STATUS_FA[status] || status})`;
  }
  return null;
}

const ENTITY_FA: Record<string, string> = {
  kyc: 'KYC', ticket: 'تیکت', chat: 'چت', user: 'کاربر', wallet: 'کیف پول',
  social_trading_account: 'سوشال تریدینگ', client_account: 'حساب معاملاتی', task: 'یادداشت داخلی',
  provider: 'ارائه‌دهنده', post: 'پست', post_category: 'دسته‌بندی', post_tag: 'برچسب',
};

const ENTITY_COLOR: Record<string, string> = {
  kyc: 'var(--status-done)', user: 'var(--status-done)',
  wallet: 'var(--status-elevated)', social_trading_account: 'var(--status-elevated)', client_account: 'var(--status-elevated)',
  ticket: 'var(--status-active)', chat: 'var(--status-active)', task: 'var(--status-active)',
};

// Panel filters are areas, not tables; each maps to the backend's comma-separated `entity` filter.
const FILTERS = [
  { id: '', label: 'همه' },
  { id: 'wallet,social_trading_account,client_account', label: 'مالی و حساب‌ها' },
  { id: 'user,kyc', label: 'کاربران و هویت' },
  { id: 'ticket,chat,task', label: 'پشتیبانی' },
  { id: 'post,post_category,post_tag,provider', label: 'محتوا و کاتالوگ' },
];

const ENTITY_TAB: Record<string, { tab: Tab; label: string }> = {
  kyc: { tab: 'kyc', label: 'KYC' }, ticket: { tab: 'tickets', label: 'تیکت‌ها' }, chat: { tab: 'chat', label: 'چت‌ها' },
};

const FIELD_FA: Record<string, string> = {
  network: 'شبکه', address: 'آدرس', platformBalance: 'موجودی پلتفرم', notes: 'یادداشت',
  firstName: 'نام', lastName: 'نام خانوادگی', nationalId: 'کد ملی', gender: 'جنسیت', birthDate: 'تاریخ تولد',
  country: 'کشور', rocoAccountNumber: 'شماره اکانت روکو', email: 'ایمیل', mobile: 'موبایل',
  passwordChanged: 'تغییر رمز عبور', username: 'نام کاربری', status: 'وضعیت', previousStatus: 'وضعیت قبلی',
  balance: 'موجودی', pnl: 'سود و زیان', profitThisMonth: 'سود ماه جاری', profitPrevMonth: 'سود ماه قبل',
  feeThisMonth: 'کارمزد ماه جاری', feePrevMonth: 'کارمزد ماه قبل', copiedPositions: 'پوزیشن‌های کپی‌شده',
  title: 'عنوان', category: 'دسته', body: 'متن', reason: 'دلیل', subject: 'موضوع', name: 'نام',
  providerName: 'ارائه‌دهنده', accountType: 'نوع حساب', flow: 'نوع درخواست', slug: 'نشانی', type: 'نوع',
  description: 'توضیحات',
};
const MONEY_KEYS = new Set(['platformBalance', 'balance', 'pnl', 'profitThisMonth', 'profitPrevMonth', 'feeThisMonth', 'feePrevMonth']);
const LTR_KEYS = new Set(['email', 'mobile', 'nationalId', 'rocoAccountNumber', 'birthDate', 'username', 'slug']);
// Defensive: credential material must never render, even if a future audit row carries it.
const SENSITIVE_RE = /(password(?!Changed)|hash|token|secret|otp)/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const fieldLabel = (key: string, entity: string) => (entity === 'wallet' && key === 'address' ? 'آدرس کیف پول' : FIELD_FA[key] || key);

function formatValue(key: string, v: unknown, entity: string): { text: string; ltr: boolean } {
  const ltr = LTR_KEYS.has(key) || (entity === 'wallet' && key === 'address');
  if (v === null || v === undefined || v === '') return { text: '—', ltr: false };
  if (typeof v === 'boolean') return { text: v ? 'بله' : 'خیر', ltr: false };
  if (typeof v === 'number') return { text: MONEY_KEYS.has(key) ? formatDecimal(v, 2) : formatNumber(v), ltr: false };
  if (typeof v === 'object') return { text: JSON.stringify(v).slice(0, 120), ltr: true };
  const s = String(v);
  if ((key === 'status' || key === 'previousStatus') && STATUS_FA[s]) return { text: STATUS_FA[s], ltr: false };
  if (UUID_RE.test(s)) return { text: `${s.slice(0, 8)}…`, ltr: true };
  return { text: s.length > 160 ? `${s.slice(0, 160)}…` : s, ltr };
}

type Change = { key: string; before: unknown; after: unknown };

// Fields that differ between details.before and details.after. A missing
// `before` (record created) lists every non-empty `after` field.
function changesOf(details: unknown): Change[] | null {
  if (!isObj(details) || (!isObj(details.before) && !isObj(details.after))) return null;
  const before = isObj(details.before) ? details.before : {};
  const after = isObj(details.after) ? details.after : {};
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((k) => !SENSITIVE_RE.test(k) && JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null))
    .map((key) => ({ key, before: before[key], after: after[key] }));
}

// Scalar context fields (reason, title, …). Id-shaped keys are skipped: raw UUIDs help nobody.
function extrasOf(details: unknown): [string, unknown][] {
  if (!isObj(details)) return [];
  return Object.entries(details).filter(([k, v]) =>
    k !== 'before' && k !== 'after' && !/(Id|^to|^from)$/.test(k) && !SENSITIVE_RE.test(k) &&
    v !== null && v !== undefined && v !== '' && typeof v !== 'object');
}

function summaryOf(item: any): string {
  const parts: string[] = [];
  if (item.customer?.name) parts.push(item.customer.name);
  const d = item.details || {};
  if (item.entity === 'ticket' && item.entityInfo?.subject) parts.push(item.entityInfo.subject);
  const label = d.title ?? d.name ?? d.providerName;
  if (typeof label === 'string' && label) parts.push(label);
  if (typeof d.reason === 'string' && d.reason) parts.push(`دلیل: ${d.reason}`);
  const n = changesOf(d)?.length;
  if (n) parts.push(`${formatNumber(n)} فیلد تغییر کرد`);
  return parts.join(' · ') || '—';
}

const ROW_GRID = 'grid grid-cols-12 gap-2 p-4 text-sm';

export function AuditPanel({ onJump }: { onJump: (target: { tab: Tab; entityId: string }) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [entityFilter, setEntityFilter] = useState('');

  // `silent` refreshes in the background (socket pushes): no skeleton, and an open row stays open.
  const load = useCallback((silent = false) => {
    const params = new URLSearchParams({ page: String(page), limit: '30' });
    if (entityFilter) params.set('entity', entityFilter);
    if (!silent) { setLoading(true); setLoadError(false); }
    api(`/api/stats/audit?${params}`)
      .then((r) => { setItems(r.items); setTotal(r.total); })
      .catch((e) => {
        if (silent) reportError('به‌روزرسانی لاگ عملیات ناموفق بود', e);
        else setLoadError(true);
      })
      .finally(() => setLoading(false));
  }, [page, entityFilter]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const h = () => load(true);
    window.addEventListener('panel:refresh', h);
    return () => window.removeEventListener('panel:refresh', h);
  }, [load]);

  const pages = Math.ceil(total / 30);

  return (
    <div>
      <h1 className="text-2xl font-medium mb-6">لاگ <span className="display-i">عملیات</span></h1>
      <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label="فیلتر بخش">
        {FILTERS.map((f) => (
          <button key={f.id || 'all'} onClick={() => { setEntityFilter(f.id); setPage(1); }} aria-pressed={entityFilter === f.id}
            className={`chip ${entityFilter === f.id ? 'status-active' : ''}`}>{f.label}</button>
        ))}
      </div>
      <div className="sheet portal-data-table" role="region" aria-label="تاریخچه عملیات" tabIndex={0}>
        <div aria-hidden className={`${ROW_GRID} border-b border-[var(--line)] eyebrow`}>
          <div className="col-span-3">عملیات</div><div className="col-span-2">بخش</div>
          <div className="col-span-2">کارشناس</div><div className="col-span-2">زمان</div><div className="col-span-3">جزئیات</div>
        </div>
        {loading && <div className="p-4"><ListSkeleton rows={6} /></div>}
        {!loading && loadError && <PanelError message="بارگذاری لاگ ناموفق بود." onRetry={() => load()} />}
        {!loading && !loadError && items.length === 0 && <EmptyState message="لاگی نیست." />}
        {!loading && (
          <ul>{items.map((item) => <AuditRow key={item._id} item={item} onJump={onJump} />)}</ul>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-center gap-4 p-4">
            <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>قبلی</button>
            <span className="text-sm text-[var(--ink-3)]">صفحه {formatNumber(page)} از {formatNumber(pages)}</span>
            <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>بعدی</button>
          </div>
        )}
      </div>
    </div>
  );
}

function AuditRow({ item, onJump }: { item: any; onJump: (target: { tab: Tab; entityId: string }) => void }) {
  const [open, setOpen] = useState(false);
  const label = actionLabel(item.action);
  const changes = changesOf(item.details);
  const extras = extrasOf(item.details);
  const jump = ENTITY_TAB[item.entity];
  const canJump = !!jump && !!item.entityId;
  // The IP alone doesn't make a row worth expanding; it is shown once there is something else to see.
  const expandable = !!(changes?.length || extras.length || item.customer || canJump);
  const summary = summaryOf(item);

  const cells = (
    <>
      <span className="col-span-3 font-medium">
        {label ?? <span dir="ltr" className="mono text-xs text-[var(--ink-2)]">{item.action}</span>}
      </span>
      <span className="col-span-2">
        <span className="chip" style={{ borderColor: ENTITY_COLOR[item.entity] || 'var(--ink-3)', padding: '2px 8px' }}>
          {ENTITY_FA[item.entity] || item.entity}
        </span>
      </span>
      <span className="col-span-2 text-[var(--ink-2)]">{displayName(item.actor)}</span>
      <span className="col-span-2 text-[var(--ink-3)]">{formatMessageTime(item.createdAt)}</span>
      <span className="col-span-3 text-[var(--ink-3)] text-xs flex items-center gap-2 min-w-0">
        <span className="truncate flex-1" title={summary}>{summary}</span>
        {expandable && <ChevronDown size={14} strokeWidth={1.8} aria-hidden className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />}
      </span>
    </>
  );

  return (
    <li className="border-b border-[var(--line)]">
      {expandable ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
          className={`${ROW_GRID} w-full text-right hover:bg-[var(--surface-2)] transition-colors`}>{cells}</button>
      ) : (
        <div className={ROW_GRID}>{cells}</div>
      )}
      {open && (
        <div className="mx-4 mb-4 p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--line)] space-y-4 text-sm">
          {!!changes?.length && (
            <div className="space-y-2">
              {changes.map((c) => {
                const from = formatValue(c.key, c.before, item.entity);
                const to = formatValue(c.key, c.after, item.entity);
                return (
                  <div key={c.key} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="eyebrow min-w-[8rem]">{fieldLabel(c.key, item.entity)}</span>
                    <span className="sr-only">قبل:</span>
                    <bdi dir={from.ltr ? 'ltr' : undefined} className={`text-[var(--ink-3)] ${from.ltr ? 'mono' : ''}`}>{from.text}</bdi>
                    <ArrowLeft size={14} strokeWidth={1.8} aria-hidden className="text-[var(--ink-3)] self-center" />
                    <span className="sr-only">بعد:</span>
                    <bdi dir={to.ltr ? 'ltr' : undefined} className={`font-medium ${to.ltr ? 'mono' : ''}`}>{to.text}</bdi>
                  </div>
                );
              })}
            </div>
          )}
          {extras.length > 0 && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
              {extras.map(([k, v]) => {
                const f = formatValue(k, v, item.entity);
                return (
                  <div key={k}>
                    <dt className="eyebrow">{fieldLabel(k, item.entity)}</dt>
                    <dd><bdi dir={f.ltr ? 'ltr' : undefined} className={f.ltr ? 'mono' : ''}>{f.text}</bdi></dd>
                  </div>
                );
              })}
            </dl>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {item.customer && (
              <Link href={`/dashboard/customer/${item.customer.id}`} className="btn btn-outline btn-sm">پروفایل {item.customer.name}</Link>
            )}
            {canJump && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => onJump({ tab: jump.tab, entityId: item.entityId })}>باز کردن در {jump.label}</button>
            )}
            <span className="flex-1" />
            <span dir="ltr" className="mono text-xs text-[var(--ink-3)]">{item.action}{item.ip ? ` · ${item.ip}` : ''}</span>
          </div>
        </div>
      )}
    </li>
  );
}
