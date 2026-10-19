import Link from 'next/link';
import type { Heading } from './toc';
import type { ApiPost } from '@/lib/academy';
import { POST_TYPE_LABELS } from '@/lib/academy';

type Props = {
  headings: Heading[];
  recent: ApiPost[];
};

export function PostSidebar({ headings, recent }: Props) {
  if (headings.length === 0 && recent.length === 0) return null;

  return (
    <aside className="lg:sticky lg:top-20 lg:self-start space-y-6">
      {headings.length > 0 && (
        <nav
          aria-label="فهرست مطالب"
          className="sheet sheet-pad text-sm"
        >
          <div className="font-semibold mb-3">فهرست مطالب</div>
          <ul className="space-y-2">
            {headings.map((h) => (
              <li
                key={h.id}
                className={h.level === 3 ? 'pr-3' : ''}
              >
                <a
                  href={`#${h.id}`}
                  className="text-[var(--ink-2)] hover:text-[var(--accent-ink)] hover:underline line-clamp-2"
                >
                  {h.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {recent.length > 0 && (
        <section aria-label="پست‌های اخیر" className="sheet sheet-pad text-sm">
          <div className="font-semibold mb-3">پست‌های اخیر</div>
          <ul className="space-y-3">
            {recent.map((p) => (
              <li key={p._id}>
                <Link
                  href={`/academy/${encodeURIComponent(p.slug)}`}
                  className="block group"
                >
                  <div className="text-[var(--ink)] group-hover:text-[var(--accent-ink)] line-clamp-2">
                    {p.title}
                  </div>
                  <div className="text-[10px] text-[var(--ink-3)] mt-0.5">
                    {POST_TYPE_LABELS[p.type]}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
