'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { formatMessageTime } from '@/lib/time';
import { PanelError } from './dashboard/EmptyState';
import { displayName } from '@/lib/staff';

export const auditActionFa: Record<string, string> = {
  'user.profile.update': 'ویرایش اطلاعات شخصی',
  'user.profile.self_update': 'ویرایش اطلاعات شخصی توسط شما',
  'user.credentials.update': 'تغییر اطلاعات ورود',
  'wallet.update': 'ویرایش کیف‌پول',
  'wallet.self_update': 'ویرایش کیف‌پول توسط شما',
  'wallet.created': 'ایجاد کیف‌پول',
  'social_trading.update': 'ویرایش حساب سوشال تریدینگ',
  'social_trading.enroll': 'ثبت‌نام در سوشال تریدینگ',
  'kyc.approved': 'تایید KYC',
  'kyc.rejected': 'رد KYC',
  'chat.accepted': 'پذیرش چت',
  'chat.transferred': 'واگذاری چت',
  'chat.closed': 'بستن چت',
};

export function AuditTimeline({ endpoint }: { endpoint: string }) {
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    setLoading(true); setErr('');
    api(endpoint)
      .then((r) => setEntries(r.entries || []))
      .catch((e) => setErr(e.message || 'خطا'))
      .finally(() => setLoading(false));
  }, [endpoint, attempt]);

  function toggle(id: string) {
    setExpanded((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  }

  if (loading) return <p className="text-xs text-[var(--ink-3)]">در حال بارگذاری…</p>;
  if (err) return <PanelError message={err} onRetry={() => setAttempt(n => n + 1)} />;
  if (entries.length === 0) {
    return <p className="text-xs text-[var(--ink-3)]">رویدادی ثبت نشده.</p>;
  }

  return (
    <div className="space-y-2">
      {entries.map((e) => {
        const id = e._id || e.id;
        const actorName = e.actor ? displayName(e.actor) : 'سیستم';
        const isOpen = expanded.has(id);
        return (
          <div key={id} className="border border-[var(--line)] rounded p-3">
            <button
              onClick={() => toggle(id)}
              className="w-full text-right flex items-center justify-between gap-3"
            >
              <div className="flex-1">
                <div className="text-sm font-semibold">
                  {auditActionFa[e.action] || e.action}
                </div>
                <div className="text-[11px] text-[var(--ink-3)] mt-1">
                  {actorName}
                  {e.actor?.role && ` · ${e.actor.role}`} ·{' '}
                  {formatMessageTime(e.createdAt)}
                </div>
              </div>
              <span className="text-[var(--ink-3)] text-xs">
                {isOpen ? '▲' : '▼'}
              </span>
            </button>
            {isOpen && e.details && (
              <pre className="mt-3 p-2 bg-[var(--bg-elevated)] rounded text-[11px] overflow-x-auto whitespace-pre-wrap">
                {JSON.stringify(e.details, null, 2)}
              </pre>
            )}
          </div>
        );
      })}
    </div>
  );
}
