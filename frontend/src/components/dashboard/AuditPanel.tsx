'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { formatMessageTime } from '@/lib/time';
import { displayName } from '@/lib/staff';
import { EmptyState, ListSkeleton } from './EmptyState';
import type { Tab } from './types';

export function AuditPanel({ onJump }: { onJump: (target: { tab: Tab; entityId: string }) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [entityFilter, setEntityFilter] = useState('');
  const load = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), limit: '30' });
    if (entityFilter) params.set('entity', entityFilter);
    setLoading(true);
    api(`/api/stats/audit?${params}`)
      .then((r) => { setItems(r.items); setTotal(r.total); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [page, entityFilter]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const h = () => load();
    window.addEventListener('panel:refresh', h);
    return () => window.removeEventListener('panel:refresh', h);
  }, [load]);

  const actionFa: Record<string, string> = {
    'kyc.approved': 'تایید KYC', 'kyc.rejected': 'رد KYC',
    'ticket.accepted': 'پذیرش تیکت', 'ticket.transferred': 'واگذاری تیکت',
    'ticket.status.resolved': 'حل تیکت', 'ticket.status.closed': 'بستن تیکت',
    'ticket.status.in_progress': 'بررسی تیکت', 'ticket.status.escalated_tech': 'ارجاع فنی',
    'chat.accepted': 'پذیرش چت', 'chat.transferred': 'واگذاری چت', 'chat.closed': 'بستن چت',
  };
  const entityTabMap: Record<string, Tab> = { kyc: 'kyc', ticket: 'tickets', chat: 'chat' };
  const entityColor: Record<string, string> = { kyc: 'var(--status-done)', ticket: 'var(--status-active)', chat: 'var(--status-elevated)' };

  function formatEntityInfo(item: any): string {
    if (!item.entityInfo) return item.details ? JSON.stringify(item.details).slice(0, 40) : '—';
    if (item.entity === 'ticket') return `تیکت: ${item.entityInfo.subject || '—'}`;
    if (item.entity === 'chat') return `کاربر: ${item.entityInfo.clientName || '—'}`;
    if (item.entity === 'kyc') {
      const name = `کاربر: ${item.entityInfo.clientName || '—'}`;
      return item.details?.reason ? `${name} · دلیل: ${item.details.reason}` : name;
    }
    return '—';
  }

  function handleRowClick(item: any) {
    const targetTab = entityTabMap[item.entity];
    if (!targetTab || !item.entityId) return;
    onJump({ tab: targetTab, entityId: item.entityId });
  }

  return (
    <div>
      <h1 className="text-2xl font-medium mb-6">لاگ <span className="display-i">عملیات</span></h1>
      <div className="flex gap-2 mb-6">
        <button onClick={() => { setEntityFilter(''); setPage(1); }} className={`chip ${!entityFilter ? 'status-active' : ''}`}>همه</button>
        {['kyc', 'ticket', 'chat'].map((e) => (
          <button key={e} onClick={() => { setEntityFilter(e); setPage(1); }} className={`chip ${entityFilter === e ? 'status-active' : ''}`}>{e.toUpperCase()}</button>
        ))}
      </div>
      <div className="sheet portal-data-table" role="region" aria-label="تاریخچه عملیات" tabIndex={0}>
        <div className="grid grid-cols-12 gap-2 p-4 border-b border-[var(--line)] eyebrow">
          <div className="col-span-3">عملیات</div><div className="col-span-2">نوع</div>
          <div className="col-span-3">کارشناس</div><div className="col-span-2">زمان</div><div className="col-span-2">جزئیات</div>
        </div>
        {loading && <div className="p-4"><ListSkeleton rows={6} /></div>}
        {!loading && items.length === 0 && <EmptyState message="لاگی نیست." />}
        {!loading && items.map((item) => {
          const clickable = !!entityTabMap[item.entity] && !!item.entityId;
          return (
            <div key={item._id} role={clickable ? 'button' : undefined} tabIndex={clickable ? 0 : undefined} onKeyDown={(event) => { if (clickable && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); handleRowClick(item); } }} onClick={() => clickable && handleRowClick(item)}
              className={`grid grid-cols-12 gap-2 p-4 border-b border-[var(--line)] text-sm hover:bg-[var(--surface-2)] transition ${clickable ? 'cursor-pointer' : ''}`}>
              <div className="col-span-3 font-medium">{actionFa[item.action] || item.action}</div>
              <div className="col-span-2"><span className="chip" style={{ borderColor: entityColor[item.entity] || 'var(--ink-3)', fontSize: 10, padding: '2px 8px' }}>{item.entity}</span></div>
              <div className="col-span-3 text-[var(--ink-2)]">{displayName(item.actor)}</div>
              <div className="col-span-2 text-[var(--ink-3)]">{formatMessageTime(item.createdAt)}</div>
              <div className="col-span-2 text-[var(--ink-3)] text-xs truncate" title={formatEntityInfo(item)}>{formatEntityInfo(item)}</div>
            </div>
          );
        })}
        {total > 30 && (
          <div className="flex items-center justify-center gap-4 p-4">
            <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>قبلی</button>
            <span className="text-sm text-[var(--ink-3)]">صفحه {page} از {Math.ceil(total / 30)}</span>
            <button className="btn btn-ghost btn-sm" disabled={page >= Math.ceil(total / 30)} onClick={() => setPage(page + 1)}>بعدی</button>
          </div>
        )}
      </div>
    </div>
  );
}
