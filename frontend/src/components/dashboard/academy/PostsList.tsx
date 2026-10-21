'use client';
import { toast } from '@/lib/toast';
import { confirmAction } from '@/components/dashboard/ConfirmActionHost';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { reportError } from '@/lib/toast';
import { PanelError } from '../EmptyState';
import type { Category, Post, PostStatus, PostType } from './types';
import { POST_STATUS_LABELS, POST_TYPE_LABELS } from './types';

type Props = {
  onCreate: () => void;
  onEdit: (id: string) => void;
};

const STATUS_BG: Record<PostStatus, string> = {
  draft:     'bg-[var(--surface-2)] text-[var(--warning)]',
  published: 'bg-[var(--surface-2)] text-[var(--success)]',
};

export function PostsList({ onCreate, onEdit }: Props) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [filterStatus, setFilterStatus] = useState<'' | PostStatus>('');
  const [filterType, setFilterType] = useState<'' | PostType>('');
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(() => {
    setLoading(true); setLoadError(false);
    const params = new URLSearchParams();
    if (filterStatus) params.set('status', filterStatus);
    if (filterType) params.set('type', filterType);
    if (filterCategory) params.set('categoryId', filterCategory);
    if (q.trim()) params.set('q', q.trim());
    api(`/api/posts?${params.toString()}`)
      .then((r) => setPosts(r.posts || []))
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, [filterStatus, filterType, filterCategory, q]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    api('/api/post-categories').then((r) => setCategories(r.categories || [])).catch((e) => reportError('بارگذاری دسته‌بندی‌ها ناموفق بود', e));
  }, []);

  async function remove(p: Post) {
    if (await confirmAction({ description: `حذف پست «${p.title}»؟ این عمل قابل بازگشت نیست.`, destructive: true, confirmLabel: 'تایید و حذف' }) === null) return;
    try { await api(`/api/posts/${p._id}`, { method: 'DELETE' }); await load(); }
    catch (e: any) { toast.error(e.message); }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">پست‌ها</h2>
        <button className="btn btn-primary btn-sm" onClick={onCreate}>+ پست جدید</button>
      </div>

      <div className="sheet sheet-pad mb-4">
        <div className="grid sm:grid-cols-4 gap-3">
          <label className="field"><span className="field-label">جستجو</span>
            <input className="field-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="در عنوان…" />
          </label>
          <label className="field"><span className="field-label">وضعیت</span>
            <select className="field-input" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as any)}>
              <option value="">همه</option>
              {(Object.keys(POST_STATUS_LABELS) as PostStatus[]).map((s) => (
                <option key={s} value={s}>{POST_STATUS_LABELS[s]}</option>
              ))}
            </select>
          </label>
          <label className="field"><span className="field-label">نوع</span>
            <select className="field-input" value={filterType} onChange={(e) => setFilterType(e.target.value as any)}>
              <option value="">همه</option>
              {(Object.keys(POST_TYPE_LABELS) as PostType[]).map((t) => (
                <option key={t} value={t}>{POST_TYPE_LABELS[t]}</option>
              ))}
            </select>
          </label>
          <label className="field"><span className="field-label">دسته</span>
            <select className="field-input" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
              <option value="">همه</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </label>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[var(--ink-3)]">در حال بارگذاری…</p>
      ) : loadError ? (
        <PanelError message="بارگذاری پست‌ها ناموفق بود." onRetry={load} />
      ) : posts.length === 0 ? (
        <p className="text-sm text-[var(--ink-3)]">پستی پیدا نشد.</p>
      ) : (
        <div className="sheet">
          {posts.map((p) => (
            <div key={p._id} className="flex items-start justify-between gap-3 p-3 border-b border-[var(--line)] last:border-b-0">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <button className="font-medium hover:underline truncate text-right" onClick={() => onEdit(p._id)}>{p.title}</button>
                  <span className={'text-[10px] px-2 py-0.5 rounded-full ' + STATUS_BG[p.status]}>
                    {POST_STATUS_LABELS[p.status]}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)]">
                    {POST_TYPE_LABELS[p.type]}
                  </span>
                  {p.category && (
                    <span className="text-[10px] text-[var(--ink-3)]">دستهٔ «{p.category.name}»</span>
                  )}
                </div>
                <div className="text-xs text-[var(--ink-3)] mt-1" dir="ltr">/{p.slug}</div>
                {p.excerpt && <div className="text-sm text-[var(--ink-2)] mt-1 line-clamp-2">{p.excerpt}</div>}
              </div>
              <div className="flex flex-col gap-1 shrink-0">
                <button className="btn btn-outline btn-sm" onClick={() => onEdit(p._id)}>ویرایش</button>
                <button className="btn btn-ghost btn-sm" onClick={() => remove(p)}>حذف</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
