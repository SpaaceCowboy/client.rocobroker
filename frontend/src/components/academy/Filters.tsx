import Link from 'next/link';
import { POST_TYPE_LABELS, type ApiCategory, type ApiPost } from '@/lib/academy';

type Props = {
  basePath: string;                          // '/academy' or '/academy/category/<slug>' etc.
  categories: ApiCategory[];
  activeType?: ApiPost['type'] | null;
  activeCategory?: string | null;
  activeQ?: string | null;
  hideCategoryRow?: boolean;
  showSearch?: boolean;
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

export function Filters({ basePath, categories, activeType, activeCategory, activeQ, hideCategoryRow, showSearch }: Props) {
  const types: ApiPost['type'][] = ['article', 'guide', 'video', 'glossary'];
  const q = activeQ ?? null;

  return (
    <div className="space-y-3 mb-6">
      {showSearch && (
        <form action={basePath} method="get" className="flex justify-start">
          {activeType     && <input type="hidden" name="type"     value={activeType} />}
          {activeCategory && <input type="hidden" name="category" value={activeCategory} />}
          <div className="relative w-full sm:w-72">
            <span
              aria-hidden
              className="absolute inset-y-0 right-3 flex items-center text-[var(--ink-3)] pointer-events-none text-sm"
            >⌕</span>
            <input
              type="search"
              name="q"
              defaultValue={activeQ ?? ''}
              placeholder="جست‌وجو…"
              className="w-full bg-[var(--surface-2)] border border-[var(--line)] rounded-lg pr-8 pl-3 h-9 text-sm placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:outline-none transition-colors"
            />
            {activeQ && (
              <Link
                href={buildHref(basePath, { type: activeType ?? null, category: activeCategory ?? null })}
                aria-label="پاک کردن جست‌وجو"
                className="absolute inset-y-0 left-2 flex items-center text-[var(--ink-3)] hover:text-[var(--ink)] text-base px-1"
              >×</Link>
            )}
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs text-[var(--ink-3)] ml-1">نوع:</span>
        <Chip
          href={buildHref(basePath, { category: activeCategory ?? null, q })}
          active={!activeType}
        >همه</Chip>
        {types.map((t) => (
          <Chip
            key={t}
            href={buildHref(basePath, { type: t, category: activeCategory ?? null, q })}
            active={activeType === t}
          >{POST_TYPE_LABELS[t]}</Chip>
        ))}
      </div>

      {!hideCategoryRow && categories.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs text-[var(--ink-3)] ml-1">دسته:</span>
          <Chip
            href={buildHref(basePath, { type: activeType ?? null, q })}
            active={!activeCategory}
          >همه</Chip>
          {categories.map((c) => (
            <Chip
              key={c._id}
              href={buildHref(basePath, { type: activeType ?? null, category: c.slug, q })}
              active={activeCategory === c.slug}
            >{c.name}</Chip>
          ))}
        </div>
      )}
    </div>
  );
}
