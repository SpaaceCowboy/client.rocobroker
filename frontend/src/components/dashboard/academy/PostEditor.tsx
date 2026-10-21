'use client';
import { toast } from '@/lib/toast';
import { useCallback, useEffect, useState } from 'react';
import { api, API } from '@/lib/api';
import RichTextEditor from '@/components/academy/RichTextEditor';
import type { Category, Post, PostStatus, PostType, Tag } from './types';
import { POST_STATUS_LABELS, POST_TYPE_LABELS } from './types';

type Props = {
  postId: string | null;       // null = create mode
  onClose: () => void;
  onSaved: () => void;
};

const EMPTY_DRAFT = {
  title: '', slug: '', excerpt: '', body: '',
  type: 'article' as PostType, status: 'draft' as PostStatus,
  featuredImage: '', videoUrl: '', glossaryTerm: '',
  seoTitle: '', seoDescription: '', ogImage: '',
  categoryId: '' as string,
  tagIds: [] as string[],
  featured: false,
  publishedAt: '' as string,
};

function abs(url: string | null | undefined) {
  if (!url) return '';
  return url.startsWith('http') ? url : `${API}${url}`;
}

export function PostEditor({ postId, onClose, onSaved }: Props) {
  const [draft, setDraft] = useState({ ...EMPTY_DRAFT });
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [showSeo, setShowSeo] = useState(false);
  const [uploadingFeatured, setUploadingFeatured] = useState(false);

  const loadMeta = useCallback(async () => {
    const [c, t] = await Promise.all([
      api('/api/post-categories').catch(() => ({ categories: [] })),
      api('/api/post-tags').catch(() => ({ tags: [] })),
    ]);
    setCategories(c.categories || []);
    setTags(t.tags || []);
  }, []);

  useEffect(() => {
    setErr('');
    loadMeta();
    if (!postId) { setDraft({ ...EMPTY_DRAFT }); return; }
    setLoading(true);
    api(`/api/posts/${postId}`)
      .then((r) => {
        const p: Post = r.post;
        setDraft({
          title:           p.title || '',
          slug:            p.slug || '',
          excerpt:         p.excerpt || '',
          body:            p.body || '',
          type:            p.type,
          status:          p.status,
          featuredImage:   p.featuredImage || '',
          videoUrl:        p.videoUrl || '',
          glossaryTerm:    p.glossaryTerm || '',
          seoTitle:        p.seoTitle || '',
          seoDescription:  p.seoDescription || '',
          ogImage:         p.ogImage || '',
          categoryId:      p.category?._id || '',
          tagIds:          (p.tags || []).map((t) => t._id),
          featured:        !!p.featured,
          publishedAt:     p.publishedAt ? p.publishedAt.slice(0, 16) : '',
        });
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [postId, loadMeta]);

  async function uploadFeatured(file: File) {
    setUploadingFeatured(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const r = await api('/api/posts/uploads/image', { method: 'POST', form: fd });
      setDraft((d) => ({ ...d, featuredImage: r.url || '' }));
    } catch (e: any) {
      toast.error(e.message || 'آپلود ناموفق بود');
    } finally {
      setUploadingFeatured(false);
    }
  }

  async function save(publishOverride?: boolean) {
    setErr('');
    if (!draft.title.trim()) { setErr('عنوان الزامی است'); return; }
    setSaving(true);
    const payload: any = {
      title: draft.title,
      slug:  draft.slug || undefined,
      excerpt: draft.excerpt || null,
      body: draft.body || null,
      type: draft.type,
      status: publishOverride === true ? 'published'
            : publishOverride === false ? 'draft'
            : draft.status,
      featuredImage: draft.featuredImage || null,
      videoUrl: draft.type === 'video' ? (draft.videoUrl || null) : null,
      glossaryTerm: draft.type === 'glossary' ? (draft.glossaryTerm || null) : null,
      seoTitle: draft.seoTitle || null,
      seoDescription: draft.seoDescription || null,
      ogImage: draft.ogImage || null,
      categoryId: draft.categoryId || null,
      tagIds: draft.tagIds,
      featured: draft.featured,
      publishedAt: draft.publishedAt || undefined,
    };
    try {
      if (postId) await api(`/api/posts/${postId}`, { method: 'PATCH', json: payload });
      else        await api('/api/posts', { method: 'POST', json: payload });
      onSaved();
      onClose();
    } catch (e: any) { setErr(e.message); } finally { setSaving(false); }
  }

  if (loading) return <p className="text-sm text-[var(--ink-3)]">در حال بارگذاری…</p>;

  const isPublished = draft.status === 'published';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">{postId ? 'ویرایش پست' : 'پست جدید'}</h2>
        <div className="flex gap-2">
          <button className="btn btn-ghost btn-sm" onClick={onClose} disabled={saving}>بازگشت</button>
          <button className="btn btn-outline btn-sm" onClick={() => save(false)} disabled={saving}>ذخیره پیش‌نویس</button>
          <button className="btn btn-primary btn-sm" onClick={() => save(true)} disabled={saving}>
            {saving ? '…' : isPublished ? 'بروزرسانی' : 'انتشار'}
          </button>
        </div>
      </div>

      {err && <div className="alert">{err}</div>}

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <label className="field block">
            <span className="field-label">عنوان</span>
            <input className="field-input text-lg" value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </label>

          <label className="field block">
            <span className="field-label">نامک (اختیاری — از عنوان ساخته می‌شود)</span>
            <input className="field-input" dir="ltr" value={draft.slug}
              onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
              placeholder="auto from title" />
          </label>

          <label className="field block">
            <span className="field-label">خلاصه</span>
            <textarea className="field-input" rows={2} value={draft.excerpt}
              onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })}
              placeholder="یک یا دو جمله که در صفحه فهرست نمایش داده می‌شود" />
          </label>

          <div>
            <div className="field-label mb-1">متن کامل</div>
            <RichTextEditor value={draft.body}
              onChange={(html) => setDraft((d) => ({ ...d, body: html }))} />
          </div>

          <div className="sheet sheet-pad">
            <button type="button" className="text-sm font-medium" onClick={() => setShowSeo(!showSeo)}>
              {showSeo ? '▼' : '◀'} تنظیمات سئو
            </button>
            {showSeo && (
              <div className="grid sm:grid-cols-2 gap-3 mt-3">
                <label className="field"><span className="field-label">SEO Title</span>
                  <input className="field-input" value={draft.seoTitle}
                    onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })} />
                </label>
                <label className="field"><span className="field-label">OG Image URL</span>
                  <input className="field-input" dir="ltr" value={draft.ogImage}
                    onChange={(e) => setDraft({ ...draft, ogImage: e.target.value })} />
                </label>
                <label className="field sm:col-span-2"><span className="field-label">SEO Description</span>
                  <textarea className="field-input" rows={2} value={draft.seoDescription}
                    onChange={(e) => setDraft({ ...draft, seoDescription: e.target.value })} />
                </label>
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="sheet sheet-pad">
            <div className="field-label mb-2">نوع</div>
            <select className="field-input mb-3" value={draft.type}
              onChange={(e) => setDraft({ ...draft, type: e.target.value as PostType })}>
              {(Object.keys(POST_TYPE_LABELS) as PostType[]).map((t) => (
                <option key={t} value={t}>{POST_TYPE_LABELS[t]}</option>
              ))}
            </select>

            <div className="field-label mb-2">وضعیت</div>
            <select className="field-input mb-3" value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as PostStatus })}>
              {(Object.keys(POST_STATUS_LABELS) as PostStatus[]).map((s) => (
                <option key={s} value={s}>{POST_STATUS_LABELS[s]}</option>
              ))}
            </select>

            <label className="flex items-center gap-2 mb-3 text-sm cursor-pointer select-none">
              <input
                type="checkbox"
                checked={draft.featured}
                onChange={(e) => setDraft({ ...draft, featured: e.target.checked })}
              />
              <span>پست ویژه (در ابتدای لیست نمایش داده می‌شود)</span>
            </label>

            <div className="field-label mb-2">دسته</div>
            <select className="field-input mb-3" value={draft.categoryId}
              onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })}>
              <option value="">— بدون دسته —</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>

            <div className="field-label mb-2">برچسب‌ها</div>
            <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
              {tags.length === 0 && <span className="text-xs text-[var(--ink-3)]">هیچ برچسبی تعریف نشده.</span>}
              {tags.map((t) => {
                const on = draft.tagIds.includes(t._id);
                return (
                  <button key={t._id} type="button"
                    className={'px-2 py-1 rounded-full text-xs border ' +
                      (on ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                          : 'bg-[var(--surface-2)] border-[var(--line)] text-[var(--ink-2)]')}
                    onClick={() => setDraft({
                      ...draft,
                      tagIds: on ? draft.tagIds.filter((x) => x !== t._id) : [...draft.tagIds, t._id],
                    })}>
                    {t.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sheet sheet-pad">
            <div className="field-label mb-2">تصویر شاخص</div>
            {draft.featuredImage && (
              <div className="mb-2 relative">
                <img src={abs(draft.featuredImage)} alt="" className="w-full rounded border border-[var(--line)]" />
                <button type="button" className="btn btn-ghost btn-sm mt-2"
                  onClick={() => setDraft({ ...draft, featuredImage: '' })}>حذف تصویر</button>
              </div>
            )}
            <input type="file" accept="image/png,image/jpeg,image/webp"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) uploadFeatured(f); }} />
            {uploadingFeatured && <div className="text-xs text-[var(--ink-3)] mt-1">در حال آپلود…</div>}
          </div>

          {draft.type === 'video' && (
            <div className="sheet sheet-pad">
              <label className="field block"><span className="field-label">آدرس ویدیو (یوتیوب/آپارات)</span>
                <input className="field-input" dir="ltr" value={draft.videoUrl}
                  onChange={(e) => setDraft({ ...draft, videoUrl: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=..." />
              </label>
            </div>
          )}

          {draft.type === 'glossary' && (
            <div className="sheet sheet-pad">
              <label className="field block"><span className="field-label">واژه</span>
                <input className="field-input" value={draft.glossaryTerm}
                  onChange={(e) => setDraft({ ...draft, glossaryTerm: e.target.value })} />
              </label>
            </div>
          )}

          {draft.status === 'published' && (
            <div className="sheet sheet-pad">
              <label className="field block"><span className="field-label">تاریخ انتشار</span>
                <input className="field-input" type="datetime-local" value={draft.publishedAt}
                  onChange={(e) => setDraft({ ...draft, publishedAt: e.target.value })} />
              </label>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
