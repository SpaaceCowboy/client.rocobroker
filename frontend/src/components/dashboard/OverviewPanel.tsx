'use client';
import { IdCard, MessageSquare, Ticket, Users, UserPlus, ClipboardList, ChevronLeft } from 'lucide-react';
import { formatNumber } from '@/lib/format';
import type { Tab } from './types';

type Stats = {
  pendingKyc?: number;
  openTickets?: number;
  pendingChats?: number;
  pendingGuestChats?: number;
  totalClientsToday?: number;
  totalClients?: number;
};

export function OverviewPanel({ me, stats, tasksUnread, failed, onRetry, setTab }: { me: any; stats: Stats | null; tasksUnread: number | null; failed: boolean; onRetry: () => void; setTab: (tab: Tab) => void }) {
  const queues = [
    { tab: 'kyc' as Tab, label: 'KYC در انتظار', value: stats?.pendingKyc, icon: IdCard, color: 'var(--status-pending)', description: 'درخواست‌های آماده بررسی' },
    { tab: 'tickets' as Tab, label: 'تیکت‌های بدون کارشناس', value: stats?.openTickets, icon: Ticket, color: 'var(--status-active)', description: 'درخواست‌های فعال در انتظار پذیرش' },
    { tab: 'chat' as Tab, key: 'chat', label: 'چت‌های منتظر', value: stats?.pendingChats, icon: MessageSquare, color: 'var(--status-elevated)', description: 'همهٔ گفتگوهای منتظر؛ شامل مهمان‌ها' },
    { tab: 'chat' as Tab, key: 'guests', label: 'مهمان‌های منتظر', value: stats?.pendingGuestChats, icon: MessageSquare, color: 'var(--status-pending)', description: 'از مجموع گفتگوهای منتظر' },
    { tab: 'internal_notes' as Tab, label: 'یادداشت‌های جدید', value: tasksUnread, icon: ClipboardList, color: 'var(--accent-ink)', description: 'بروزرسانی‌های داخلی خوانده‌نشده' },
  ];
  // Until both counts have arrived the total is unknown, not zero. `pendingChats` already
  // includes waiting guests (they are pending rooms with a guest session), so don't add them again.
  const unknown = stats == null || tasksUnread == null;
  const queueTotal = (stats?.pendingKyc || 0) + (stats?.openTickets || 0) + (stats?.pendingChats || 0) + (tasksUnread || 0);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-7">
        <div><div className="eyebrow mb-2">مرکز عملیات</div><h1 className="text-2xl md:text-3xl font-medium">سلام {me.firstName || me.username || ''}</h1><p className="text-sm text-[var(--ink-2)] mt-2">صف‌های کاری و فعالیت امروز در یک نگاه</p></div>
        <div className="flex flex-wrap items-center gap-2" role="status">
          {unknown ? (
            <span className={`chip ${failed ? 'status-pending' : ''}`}>{failed ? 'وضعیت صف‌ها نامشخص است' : 'در حال بارگذاری…'}</span>
          ) : (
            <span className={`chip ${queueTotal ? 'status-pending' : 'status-done'}`}>{queueTotal ? `${formatNumber(queueTotal)} مورد نیازمند توجه` : 'صف‌های کاری خالی است'}</span>
          )}
          {failed && (
            <>
              {!unknown && <span className="text-xs text-[var(--ink-3)]">آخرین به‌روزرسانی ناموفق بود</span>}
              <button className="btn btn-outline btn-sm" onClick={onRetry}>تلاش دوباره</button>
            </>
          )}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-7">
        {queues.map(({ tab, key, label, value, icon: Icon, color, description }) => (
          <button key={key || tab} onClick={() => setTab(tab)} className="sheet sheet-pad text-right group hover:border-[var(--line-bright)] transition min-h-44 flex flex-col">
            <div className="flex items-center justify-between mb-6"><Icon size={21} style={{ color }} /><ChevronLeft size={17} className="text-[var(--ink-3)] group-hover:text-[var(--accent-ink)] group-hover:-translate-x-1 transition" /></div>
            <div className="text-3xl font-semibold mono mb-2">{value == null ? '—' : formatNumber(value)}</div>
            <div className="font-semibold text-sm mb-1">{label}</div><div className="text-xs text-[var(--ink-3)]">{description}</div>
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <div className="sheet sheet-pad md:col-span-2">
          <div className="eyebrow mb-5">کاربران</div>
          <div className="grid grid-cols-2 gap-5">
            <div><Users size={19} className="text-[var(--ink-3)] mb-4" /><div className="text-2xl font-semibold mono">{stats?.totalClients == null ? '—' : formatNumber(stats.totalClients)}</div><div className="text-xs text-[var(--ink-3)] mt-1">کل کاربران</div></div>
            <div><UserPlus size={19} className="text-[var(--accent-ink)] mb-4" /><div className="text-2xl font-semibold mono">{stats?.totalClientsToday == null ? '—' : formatNumber(stats.totalClientsToday)}</div><div className="text-xs text-[var(--ink-3)] mt-1">ثبت‌نام امروز</div></div>
          </div>
          <button className="btn btn-outline btn-sm mt-6" onClick={() => setTab('clients')}>مشاهده کاربران</button>
        </div>
        <div className="sheet sheet-pad">
          <div className="eyebrow mb-5">دسترسی سریع</div>
          <div className="space-y-2">
            <button className="list-item w-full text-right text-sm" onClick={() => setTab('clients')}>جستجوی کاربر</button>
            <button className="list-item w-full text-right text-sm" onClick={() => setTab('internal_notes')}>یادداشت‌های داخلی</button>
            <button className="list-item w-full text-right text-sm" onClick={() => setTab('social_trading')}>حساب‌های سوشال</button>
          </div>
        </div>
      </div>
    </div>
  );
}
