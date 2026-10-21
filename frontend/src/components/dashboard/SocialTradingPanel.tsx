'use client';
import { confirmAction } from './ConfirmActionHost';
import { toast } from '@/lib/toast';
import { formatDecimal } from '@/lib/format';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { Avatar } from '@/components/Avatar';
import { formatMessageTime } from '@/lib/time';
import { EmptyState, ListSkeleton } from './EmptyState';

type Status = 'inactive' | 'active' | 'suspended';
type Filter = 'all' | Status;

type Enrollment = {
  _id: string;
  status: Status;
  balance: number | string;
  copiedPositions: number;
  notes: string | null;
  createdAt: string;
  user: { _id: string; firstName?: string; lastName?: string; email?: string; mobile?: string };
  providerRef: { _id: string; name: string };
};

const STATUS_LABEL: Record<Status, string> = {
  inactive: 'در انتظار',
  active: 'فعال',
  suspended: 'تعلیق',
};

const STATUS_CHIP: Record<Status, string> = {
  inactive: 'chip-pending',
  active: 'chip-approved',
  suspended: 'chip-rejected',
};

export function SocialTradingPanel({ openDrawer }: { openDrawer: (id: string) => void }) {
  const [filter, setFilter] = useState<Filter>('inactive');
  const [rows, setRows] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    setLoading(true); setErr('');
    const qs = filter === 'all' ? '' : `?status=${filter}`;
    api(`/api/social-trading${qs}`)
      .then((r) => setRows(r.accounts || []))
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (d === 'social_trading' || d === 'all') load();
    };
    window.addEventListener('panel:refresh', h);
    return () => window.removeEventListener('panel:refresh', h);
  }, [load]);

  async function setStatus(row: Enrollment, status: Status) {
    if (busyId) return;
    const reason = await confirmAction({ title: 'تایید تغییر وضعیت عضویت', description: 'وضعیت عضویت تغییر می‌کند و کاربر اعلان دریافت می‌کند.', requireReason: true,
      changes: [{ label: 'وضعیت', before: STATUS_LABEL[row.status], after: STATUS_LABEL[status] }] });
    if (reason === null) return;
    setBusyId(row._id);
    try {
      await api(`/api/social-trading/user/${row.user._id}`, {
        method: 'PATCH',
        json: { providerId: row.providerRef._id, status, reason },
      });
      await load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const counts = useMemo(() => {
    const c = { all: rows.length, inactive: 0, active: 0, suspended: 0 };
    if (filter !== 'all') return null;
    for (const r of rows) c[r.status]++;
    return c;
  }, [rows, filter]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <h1 className="text-2xl font-medium">سوشال تریدینگ</h1>
        <div className="flex gap-2 flex-wrap">
          {(['inactive', 'active', 'suspended', 'all'] as Filter[]).map((f) => (
            <button
              key={f}
              className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setFilter(f)}
            >
              {f === 'all' ? 'همه' : STATUS_LABEL[f as Status]}
              {filter === 'all' && counts ? ` (${counts[f === 'all' ? 'all' : (f as Status)]})` : ''}
            </button>
          ))}
        </div>
      </div>

      {err && <div className="alert mb-4">{err}</div>}

      <div className="sheet portal-data-table" role="region" aria-label="فهرست اشتراک‌های سوشال" tabIndex={0}>
        <div className="grid grid-cols-12 gap-2 p-4 border-b border-[var(--line)] eyebrow">
          <div className="col-span-3">کاربر</div>
          <div className="col-span-2">ارائه‌دهنده</div>
          <div className="col-span-2">موجودی</div>
          <div className="col-span-2">وضعیت</div>
          <div className="col-span-3">عملیات</div>
        </div>

        {loading && <div className="p-4"><ListSkeleton rows={5} /></div>}
        {!loading && rows.length === 0 && (
          <EmptyState message="موردی یافت نشد." />
        )}

        {!loading && rows.map((r) => {
          const name = [r.user.firstName, r.user.lastName].filter(Boolean).join(' ') || '—';
          return (
            <div key={r._id} className="grid grid-cols-12 gap-2 p-4 border-b border-[var(--line)] text-sm hover:bg-[var(--surface-2)] transition items-center">
              <div className="col-span-3 min-w-0">
                <button
                  onClick={() => openDrawer(r.user._id)}
                  className="flex items-center gap-2 text-right hover:text-[var(--accent-ink)] transition"
                >
                  <Avatar name={name} size={24} />
                  <div className="min-w-0">
                    <div className="font-medium truncate">{name}</div>
                    <div className="text-xs text-[var(--ink-3)] truncate">{r.user.email || r.user.mobile || ''}</div>
                  </div>
                </button>
              </div>
              <div className="col-span-2 truncate">{r.providerRef?.name || '—'}</div>
              <div className="col-span-2 mono" dir="ltr">{formatDecimal(r.balance ?? 0, 2)}</div>
              <div className="col-span-2">
                <span className={`chip ${STATUS_CHIP[r.status]}`} style={{ fontSize: 10, padding: '2px 8px' }}>
                  {STATUS_LABEL[r.status]}
                </span>
                <div className="text-[10px] text-[var(--ink-3)] mt-1">{formatMessageTime(r.createdAt)}</div>
              </div>
              <div className="col-span-3 flex gap-2 flex-wrap">
                {r.status !== 'active' && (
                  <button
                    className="btn btn-primary btn-sm"
                    disabled={busyId === r._id}
                    onClick={() => setStatus(r, 'active')}
                  >
                    {r.status === 'suspended' ? 'فعال‌سازی مجدد' : 'تایید'}
                  </button>
                )}
                {r.status !== 'suspended' && (
                  <button
                    className="btn btn-outline btn-sm"
                    disabled={busyId === r._id}
                    onClick={() => setStatus(r, 'suspended')}
                  >
                    تعلیق عضویت
                  </button>
                )}
                <Link
                  href={`/dashboard/customer/${r.user._id}`}
                  className="btn btn-ghost btn-sm"
                >
                  پروفایل ←
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
