'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Avatar } from '@/components/Avatar';
import { formatMessageTime } from '@/lib/time';
import { formatNumber } from '@/lib/format';
import { reportError } from '@/lib/toast';
import { EmptyState, ListSkeleton, PanelError } from './EmptyState';
import { kycChipColor, kycChipLabel } from './labels';

export function ClientsPanel({ openDrawer }: { openDrawer: (id: string) => void }) {
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [totalAll, setTotalAll] = useState<number | null>(null);
  const [totalToday, setTotalToday] = useState<number | null>(null);
  const limit = 20;

  const load = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search) params.set('search', search);
    setLoading(true); setLoadError(false);
    api(`/api/stats/clients?${params}`)
      .then((r) => { setClients(r.clients); setTotal(r.total); })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, [page, search]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    api('/api/stats/dashboard')
      .then((r) => { setTotalAll(r.totalClients ?? null); setTotalToday(r.totalClientsToday ?? null); })
      .catch((e) => reportError('بارگذاری آمار کاربران ناموفق بود', e));
  }, []);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput);
  }

  const fa = formatNumber;

  return (
    <div>
      <div className="flex items-end justify-between flex-wrap gap-3 mb-6">
        <h1 className="text-2xl font-medium">کاربران</h1>
        <div className="flex items-center gap-2 text-xs">
          {totalAll !== null && (
            <span className="px-3 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)]">
              کل کاربران: <span className="font-semibold text-[var(--ink)]">{fa(totalAll)}</span>
            </span>
          )}
          {totalToday !== null && (
            <span className="px-3 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)]">
              امروز: <span className="font-semibold text-[var(--ink)]">{fa(totalToday)}</span>
            </span>
          )}
        </div>
      </div>
      <form onSubmit={handleSearch} className="flex gap-2 mb-6">
        <input className="field-input flex-1" placeholder="جستجو نام، شناسه مشتری، موبایل، ایمیل، کد ملی…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        <button type="submit" className="btn btn-primary btn-sm">جستجو</button>
        {search && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setSearchInput(''); setPage(1); }}>پاک</button>}
      </form>
      <div className="sheet portal-data-table" role="region" aria-label="فهرست کاربران" tabIndex={0}>
        <div className="grid grid-cols-12 gap-2 p-4 border-b border-[var(--line)] eyebrow">
          <div className="col-span-3">نام</div><div className="col-span-2">شناسه مشتری</div>
          <div className="col-span-2">موبایل</div><div className="col-span-2">ایمیل</div>
          <div className="col-span-1">KYC</div><div className="col-span-2">تاریخ عضویت</div>
        </div>
        {loading && <div className="p-4"><ListSkeleton rows={6} /></div>}
        {!loading && loadError && <PanelError message="بارگذاری کاربران ناموفق بود." onRetry={() => load()} />}
        {!loading && !loadError && clients.length === 0 && <EmptyState message="کاربری یافت نشد." />}
        {!loading && clients.map((c) => (
          <div key={c._id} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openDrawer(c._id); } }} onClick={() => openDrawer(c._id)}
            className="grid grid-cols-12 gap-2 p-4 border-b border-[var(--line)] text-sm hover:bg-[var(--surface-2)] transition cursor-pointer">
            <div className="col-span-3 font-medium flex items-center gap-2">
              <Avatar name={[c.firstName, c.lastName].filter(Boolean).join(' ')} size={24} />
              {[c.firstName, c.lastName].filter(Boolean).join(' ') || '—'}
            </div>
            <div className="col-span-2 text-[var(--ink-2)] mono truncate">{c.externalClientId || '—'}</div>
            <div className="col-span-2 text-[var(--ink-2)] mono">{c.mobile}</div>
            <div className="col-span-2 text-[var(--ink-2)] truncate">{c.email || '—'}</div>
            <div className="col-span-1"><span className={`chip ${kycChipColor[c.kycStatus] || ''}`} style={{ fontSize: 10, padding: '2px 8px' }}>{kycChipLabel[c.kycStatus] || c.kycStatus}</span></div>
            <div className="col-span-2 text-[var(--ink-3)]">{formatMessageTime(c.createdAt)}</div>
          </div>
        ))}
        {total > limit && (
          <div className="flex items-center justify-center gap-4 p-4">
            <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>قبلی</button>
            <span className="text-sm text-[var(--ink-3)]">صفحه {fa(page)} از {fa(Math.ceil(total / limit))}</span>
            <button className="btn btn-ghost btn-sm" disabled={page >= Math.ceil(total / limit)} onClick={() => setPage(page + 1)}>بعدی</button>
          </div>
        )}
      </div>
    </div>
  );
}
