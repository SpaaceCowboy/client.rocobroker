import Link from 'next/link';
import { absImage, POST_TYPE_LABELS, type ApiPost } from '@/lib/academy';

export function PostCard({ post }: { post: ApiPost }) {
  const date = post.publishedAt
    ? new Date(post.publishedAt).toLocaleDateString('fa-IR')
    : '';

  return (
    <Link
      href={`/academy/${encodeURIComponent(post.slug)}`}
      className="sheet portal-post-card block hover:border-[var(--accent)] transition-colors overflow-hidden"
    >
      {post.featuredImage ? (
        <div className="aspect-video bg-[var(--surface-2)] overflow-hidden">
          <img
            src={absImage(post.featuredImage)}
            alt={post.title}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        </div>
      ) : (
        <div className="portal-post-placeholder aspect-video bg-[var(--surface-2)] flex items-center justify-center text-4xl text-[var(--ink-3)]">
          {post.type === 'video' ? '▶' : post.type === 'glossary' ? 'A' : '✎'}
        </div>
      )}
      <div className="p-6">
        <div className="flex items-center gap-2 mb-2 text-xs">
          <span className="px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)]">
            {POST_TYPE_LABELS[post.type]}
          </span>
          {post.category && (
            <span className="text-[var(--ink-3)]">دسته «{post.category.name}»</span>
          )}
        </div>
        <h2 className="font-semibold text-base mb-2 line-clamp-2">{post.title}</h2>
        {post.excerpt && (
          <p className="text-sm text-[var(--ink-2)] line-clamp-3">{post.excerpt}</p>
        )}
        {date && (
          <div className="text-xs text-[var(--ink-3)] mt-3">{date}</div>
        )}
      </div>
    </Link>
  );
}
