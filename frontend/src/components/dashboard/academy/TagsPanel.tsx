'use client';
import { toast } from '@/lib/toast';
import { confirmAction } from '@/components/dashboard/ConfirmActionHost';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { reportError } from '@/lib/toast';
import type { Tag } from './types';

export function TagsPanel() {
  const [items, setItems] = useState<Tag[]>([]);
  const [draft, setDraft] = useState({ name: '', slug: '' });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    api('/api/post-tags').then((r) => setItems(r.tags || [])).catch((e) => reportError('بارگذاری برچسب‌ها ناموفق بود', e));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function add() {
    setErr('');
    if (!draft.name.trim()) { setErr('نام الزامی است'); return; }
    setSaving(true);
    try {
      await api('/api/post-tags', { method: 'POST', json: draft });
      setDraft({ name: '', slug: '' });
      await load();
    } catch (e: any) { setErr(e.message); } finally { setSaving(false); }
  }
  async function remove(t: Tag) {
    if (await confirmAction({ description: `حذف برچسب «${t.name}»؟`, destructive: true, confirmLabel: 'تایید و حذف' }) === null) return;
    try { await api(`/api/post-tags/${t._id}`, { method: 'DELETE' }); await load(); }
    catch (e: any) { toast.error(e.message); }
  }

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4">برچسب‌ها</h2>
      <div className="sheet sheet-pad mb-4">
        <div className="flex gap-3 items-end flex-wrap">
          <label className="field flex-1 min-w-[200px]"><span className="field-label">نام برچسب</span>
            <input className="field-input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          <label className="field flex-1 min-w-[200px]"><span className="field-label">نامک (اختیاری)</span>
            <input className="field-input" dir="ltr" value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} placeholder="auto from name" />
          </label>
          <button className="btn btn-primary btn-sm" onClick={add} disabled={saving}>{saving ? '…' : 'افزودن'}</button>
        </div>
        {err && <div className="alert mt-3">{err}</div>}
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-[var(--ink-3)]">هیچ برچسبی ثبت نشده.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {items.map((t) => (
            <div key={t._id} className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-sm">
              <span>{t.name}</span>
              <span className="text-[var(--ink-3)] text-xs" dir="ltr">/{t.slug}</span>
              <button className="text-[var(--danger)] hover:text-[var(--ink)]" onClick={() => remove(t)} title="حذف">×</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
