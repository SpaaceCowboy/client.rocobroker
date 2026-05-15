'use client';
import { useState } from 'react';
import { PostsList } from './academy/PostsList';
import { PostEditor } from './academy/PostEditor';
import { CategoriesPanel } from './academy/CategoriesPanel';
import { TagsPanel } from './academy/TagsPanel';

type SubTab = 'posts' | 'categories' | 'tags';
type Mode = { kind: 'list' } | { kind: 'editor'; postId: string | null };

export function AcademyPanel() {
  const [sub, setSub] = useState<SubTab>('posts');
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [refreshKey, setRefreshKey] = useState(0);

  const subs: [SubTab, string][] = [
    ['posts', 'پست‌ها'],
    ['categories', 'دسته‌بندی‌ها'],
    ['tags', 'برچسب‌ها'],
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
        <h1 className="text-2xl font-medium">آکادمی</h1>
        {mode.kind === 'list' && (
          <div className="flex gap-2">
            {subs.map(([s, l]) => (
              <button key={s} className="tab" data-active={sub === s} onClick={() => setSub(s)}>{l}</button>
            ))}
          </div>
        )}
      </div>

      {mode.kind === 'editor' ? (
        <PostEditor
          postId={mode.postId}
          onClose={() => setMode({ kind: 'list' })}
          onSaved={() => setRefreshKey((k) => k + 1)}
        />
      ) : sub === 'posts' ? (
        <PostsList
          key={refreshKey}
          onCreate={() => setMode({ kind: 'editor', postId: null })}
          onEdit={(id) => setMode({ kind: 'editor', postId: id })}
        />
      ) : sub === 'categories' ? (
        <CategoriesPanel />
      ) : (
        <TagsPanel />
      )}
    </div>
  );
}
