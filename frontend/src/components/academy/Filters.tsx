import Link from 'next/link';
import { POST_TYPE_LABELS, type ApiCategory, type ApiPost } from '@/lib/academy';

type Props = {
  basePath: string;                          // '/academy' or '/academy/category/<slug>' etc.
  categories: ApiCategory[];
  activeType?: ApiPost['type'] | null;
  activeCategory?: string | null;
  hideCategoryRow?: boolean;
};

function buildHref(basePath: string, params: Record<string, string | null>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) sp.set(k, v);
  }
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

function Chip({
  href, active, children,
}: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={
        'px-3 py-1.5 rounded-full text-sm border transition-colors ' +
        (active
          ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
          : 'bg-[var(--surface-2)] border-[var(--line)] text-[var(--ink-2)] hover:border-[var(--accent)]')
      }
    >
      {children}
    </Link>
  );
}

export function Filters({ basePath, categories, activeType, activeCategory, hideCategoryRow }: Props) {
  const types: ApiPost['type'][] = ['article', 'guide', 'video', 'glossary'];

  return (
    <div className="space-y-3 mb-6">
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs text-[var(--ink-3)] ml-1">نوع:</span>
        <Chip
          href={buildHref(basePath, { category: activeCategory ?? null })}
          active={!activeType}
        >همه</Chip>
        {types.map((t) => (
          <Chip
            key={t}
            href={buildHref(basePath, { type: t, category: activeCategory ?? null })}
            active={activeType === t}
          >{POST_TYPE_LABELS[t]}</Chip>
        ))}
      </div>

      {!hideCategoryRow && categories.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs text-[var(--ink-3)] ml-1">دسته:</span>
          <Chip
            href={buildHref(basePath, { type: activeType ?? null })}
            active={!activeCategory}
          >همه</Chip>
          {categories.map((c) => (
            <Chip
              key={c._id}
              href={buildHref(basePath, { type: activeType ?? null, category: c.slug })}
              active={activeCategory === c.slug}
            >{c.name}</Chip>
          ))}
        </div>
      )}
    </div>
  );
}
