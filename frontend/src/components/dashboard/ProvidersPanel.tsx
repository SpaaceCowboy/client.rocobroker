'use client';
import { toast } from '@/lib/toast';
import { confirmAction } from '@/components/dashboard/ConfirmActionHost';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { toAscii } from '@/lib/validate';
import { formatDecimal } from '@/lib/format';
import { EmptyState, ListSkeleton, PanelError } from './EmptyState';

type Provider = {
  _id: string;
  name: string;
  balance: number;
  maxDrawdown: number | string;
  winrate: number | string;
  totalTrades: number;
  profitableTrades: number;
  losingTrades: number;
  ageDays: number;
  performanceFee: number;
};

type StatField = {
  key: keyof Provider;
  label: string;
  suffix?: string;
  decimals?: number;
  pctOf?: keyof Provider;
};

const STATS: StatField[] = [
  { key: 'balance', label: 'موجودی' },
  { key: 'maxDrawdown', label: 'بیشترین افت سرمایه', suffix: '%', decimals: 2 },
  { key: 'winrate', label: 'نرخ برد', suffix: '%', decimals: 2 },
  { key: 'totalTrades', label: 'تعداد معاملات' },
  { key: 'profitableTrades', label: 'معاملات سودده', pctOf: 'totalTrades' },
  { key: 'losingTrades', label: 'معاملات زیان‌ده', pctOf: 'totalTrades' },
  { key: 'ageDays', label: 'سابقه (روز)' },
  { key: 'performanceFee', label: 'کارمزد عملکرد', suffix: '%' },
];

const EMPTY_DRAFT = {
  name: '',
  balance: 0, maxDrawdown: 0, winrate: 0, totalTrades: 0,
  profitableTrades: 0, losingTrades: 0, ageDays: 0, performanceFee: 0,
};

function formatStat(p: Provider, f: StatField): string {
  const n = Number(p[f.key] ?? 0);
  const decimals = f.decimals ?? 0;
  const v = formatDecimal(n, decimals, decimals);
  if (f.pctOf) {
    const total = Number(p[f.pctOf] ?? 0);
    const pct = total > 0 ? (n / total) * 100 : 0;
    return `${v} (${formatDecimal(pct, 1, 1)}٪)`;
  }
  return f.suffix ? `${v}${f.suffix}` : v;
}

export function ProvidersPanel() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<any>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    setLoading(true); setLoadError(false);
    api('/api/providers')
      .then((r) => setProviders(r.providers || []))
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (d === 'provider' || d === 'all') load();
    };
    window.addEventListener('panel:refresh', h);
    return () => window.removeEventListener('panel:refresh', h);
  }, [load]);

  function startAdd() {
    setEditingId(null);
    setAdding(true);
    setDraft(EMPTY_DRAFT);
    setErr('');
  }

  function startEdit(p: Provider) {
    setAdding(false);
    setEditingId(p._id);
    setDraft({
      name: p.name,
      balance: Number(p.balance),
      maxDrawdown: Number(p.maxDrawdown),
      winrate: Number(p.winrate),
      totalTrades: Number(p.totalTrades),
      profitableTrades: Number(p.profitableTrades),
      losingTrades: Number(p.losingTrades),
      ageDays: Number(p.ageDays),
      performanceFee: Number(p.performanceFee),
    });
    setErr('');
  }

  function cancel() {
    setEditingId(null);
    setAdding(false);
    setErr('');
  }

  async function save() {
    setErr('');
    if (!draft.name?.trim()) { setErr('نام ارائه‌دهنده الزامی است'); return; }
    for (const f of STATS) {
      const value = String(draft[f.key] ?? '').trim();
      const percent = ['maxDrawdown', 'winrate'].includes(f.key);
      if (!(percent ? /^\d{1,3}(\.\d{1,2})?$/ : /^\d{1,10}$/).test(value) || Number(value) > (percent || f.key === 'performanceFee' ? 100 : 2147483647)) {
        setErr(`مقدار «${f.label}» نامعتبر است`); return;
      }
    }
    const reason = await confirmAction({ title: 'تایید انتشار آمار ارائه‌دهنده', description: 'این اطلاعات برای کاربران نمایش داده می‌شود.', requireReason: true,
      changes: STATS.filter(f => String(draft[f.key]) !== String(providers.find(p => p._id === editingId)?.[f.key] ?? '')).map(f => ({ label: f.label, before: providers.find(p => p._id === editingId) ? formatDecimal(providers.find(p => p._id === editingId)![f.key] as any, f.decimals ?? 0) : '—', after: formatDecimal(draft[f.key], f.decimals ?? 0) })) });
    if (reason === null) return;
    setSaving(true);
    try {
      if (adding) {
        await api('/api/providers', { method: 'POST', json: { ...draft, reason } });
      } else if (editingId) {
        await api(`/api/providers/${editingId}`, { method: 'PATCH', json: { ...draft, reason } });
      }
      await load();
      cancel();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(p: Provider) {
    if (await confirmAction({ description: `حذف ارائه‌دهنده «${p.name}»؟`, destructive: true, confirmLabel: 'تایید و حذف' }) === null) return;
    try {
      await api(`/api/providers/${p._id}`, { method: 'DELETE' });
      await load();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-medium">ارائه‌دهندگان سوشال تریدینگ</h1>
        {!adding && !editingId && (
          <button className="btn btn-primary btn-sm" onClick={startAdd}>+ افزودن</button>
        )}
      </div>

      {err && <div className="alert mb-4">{err}</div>}

      {adding && (
        <ProviderForm
          title="ارائه‌دهنده جدید"
          draft={draft}
          setDraft={setDraft}
          onSave={save}
          onCancel={cancel}
          saving={saving}
        />
      )}

      {loading && !adding && <ListSkeleton rows={4} />}
      {!loading && loadError && <PanelError message="بارگذاری ارائه‌دهندگان ناموفق بود." onRetry={load} />}
      {!loading && !loadError && providers.length === 0 && !adding && (
        <EmptyState message="هیچ ارائه‌دهنده‌ای ثبت نشده." />
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {providers.map((p) => (
          editingId === p._id ? (
            <div key={p._id} className="md:col-span-2">
              <ProviderForm
                title={`ویرایش — ${p.name}`}
                draft={draft}
                setDraft={setDraft}
                onSave={save}
                onCancel={cancel}
                saving={saving}
              />
            </div>
          ) : (
            <div key={p._id} className="sheet sheet-pad">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-base font-semibold">{p.name}</h2>
                </div>
                <div className="flex gap-2">
                  <button className="btn btn-outline btn-sm" onClick={() => startEdit(p)}>ویرایش</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => remove(p)}>حذف</button>
                </div>
              </div>
              <dl className="text-sm border-t border-[var(--line)] pt-2">
                {STATS.map((f) => (
                  <div key={f.key as string} className="flex items-baseline justify-between py-1.5 border-b border-[var(--line)] last:border-b-0">
                    <dt className="text-[var(--ink-3)]">{f.label}</dt>
                    <dd className="font-semibold mono">{formatStat(p, f)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )
        ))}
      </div>
    </div>
  );
}

function ProviderForm({
  title, draft, setDraft, onSave, onCancel, saving,
}: {
  title: string;
  draft: any;
  setDraft: (d: any) => void;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
}) {
  return (
    <div className="sheet sheet-pad mb-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <div className="flex gap-2">
          <button className="btn btn-primary btn-sm" onClick={onSave} disabled={saving}>
            {saving ? 'در حال ذخیره…' : 'ذخیره'}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={onCancel} disabled={saving}>انصراف</button>
        </div>
      </div>
      <label className="field mb-4 block">
        <span className="field-label">نام</span>
        <input
          className="field-input"
          value={draft.name || ''}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
      </label>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pt-4 border-t border-[var(--line)]">
        {STATS.map((f) => (
          <label key={f.key as string} className="field">
            <span className="field-label">{f.label}{f.suffix ? ` (${f.suffix})` : ''}</span>
            <input
              className="field-input mono"
              dir="ltr"
              type="text"
              inputMode="decimal"
              step={f.decimals != null ? '0.01' : '1'}
              value={draft[f.key] ?? ''}
              onChange={(e) => setDraft({ ...draft, [f.key]: toAscii(e.target.value).replace(/٫/g, '.').replace(/[٬,]/g, '') })}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
