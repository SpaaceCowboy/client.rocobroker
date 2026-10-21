'use client';
import { toast } from '@/lib/toast';
import { confirmAction } from '@/components/dashboard/ConfirmActionHost';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { reportError } from '@/lib/toast';
import type { Category } from './types';

export function CategoriesPanel() {
  const [items, setItems] = useState<Category[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<{ name: string; slug: string; description: string }>({ name: '', slug: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    api('/api/post-categories').then((r) => setItems(r.categories || [])).catch((e) => reportError('بارگذاری دسته‌بندی‌ها ناموفق بود', e));
  }, []);
  useEffect(() => { load(); }, [load]);

  const startAdd = () => { setEditingId(null); setAdding(true); setDraft({ name: '', slug: '', description: '' }); setErr(''); };
  const startEdit = (c: Category) => {
    setAdding(false); setEditingId(c._id);
    setDraft({ name: c.name, slug: c.slug, description: c.description || '' }); setErr('');
  };
  const cancel = () => { setAdding(false); setEditingId(null); setErr(''); };

  async function save() {
    setErr('');
    if (!draft.name.trim()) { setErr('نام الزامی است'); return; }
    setSaving(true);
    try {
      if (adding) await api('/api/post-categories', { method: 'POST', json: draft });
      else if (editingId) await api(`/api/post-categories/${editingId}`, { method: 'PATCH', json: draft });
      await load(); cancel();
    } catch (e: any) { setErr(e.message); } finally { setSaving(false); }
  }
  async function remove(c: Category) {
    if (await confirmAction({ description: `حذف دسته «${c.name}»؟`, destructive: true, confirmLabel: 'تایید و حذف' }) === null) return;
    try { await api(`/api/post-categories/${c._id}`, { method: 'DELETE' }); await load(); }
    catch (e: any) { toast.error(e.message); }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">دسته‌بندی‌ها</h2>
        {!adding && !editingId && <button className="btn btn-primary btn-sm" onClick={startAdd}>+ افزودن دسته</button>}
      </div>
      {err && <div className="alert mb-4">{err}</div>}
      {(adding || editingId) && (
        <div className="sheet sheet-pad mb-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="field"><span className="field-label">نام</span>
              <input className="field-input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <label className="field"><span className="field-label">نامک (اختیاری)</span>
              <input className="field-input" dir="ltr" value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} placeholder="auto from name" />
            </label>
            <label className="field sm:col-span-3"><span className="field-label">توضیح</span>
              <textarea className="field-input" rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </label>
          </div>
          <div className="flex gap-2 mt-3">
            <button className="btn btn-primary btn-sm" onClick={save} disabled={saving}>{saving ? 'در حال ذخیره…' : 'ذخیره'}</button>
            <button className="btn btn-ghost btn-sm" onClick={cancel} disabled={saving}>انصراف</button>
          </div>
        </div>
      )}
      {items.length === 0 ? (
        <p className="text-sm text-[var(--ink-3)]">هیچ دسته‌ای ثبت نشده.</p>
      ) : (
        <div className="sheet">
          {items.map((c) => (
            <div key={c._id} className="flex items-center justify-between p-3 border-b border-[var(--line)] last:border-b-0">
              <div>
                <div className="font-medium">{c.name}</div>
                <div className="text-xs text-[var(--ink-3)]" dir="ltr">/{c.slug}</div>
                {c.description && <div className="text-xs text-[var(--ink-2)] mt-1">{c.description}</div>}
              </div>
              <div className="flex gap-2">
                <button className="btn btn-outline btn-sm" onClick={() => startEdit(c)}>ویرایش</button>
                <button className="btn btn-ghost btn-sm" onClick={() => remove(c)}>حذف</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
