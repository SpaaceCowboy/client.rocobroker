import Link from 'next/link';

type Props = {
  basePath: string;
  query: Record<string, string | undefined>;
  page: number;       // 1-indexed
  totalPages: number;
};

function buildHref(basePath: string, query: Record<string, string | undefined>, page: number) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v && k !== 'page') sp.set(k, v);
  }
  if (page > 1) sp.set('page', String(page));
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function Pagination({ basePath, query, page, totalPages }: Props) {
  if (totalPages <= 1) return null;
  const prev = page > 1 ? buildHref(basePath, query, page - 1) : null;
  const next = page < totalPages ? buildHref(basePath, query, page + 1) : null;

  return (
    <nav className="flex items-center justify-center gap-3 mt-8" dir="rtl">
      {prev ? (
        <Link href={prev} className="btn btn-outline btn-sm">→ صفحه قبل</Link>
      ) : <span className="btn btn-outline btn-sm opacity-40 pointer-events-none">→ صفحه قبل</span>}
      <span className="text-sm text-[var(--ink-3)]">{page} از {totalPages}</span>
      {next ? (
        <Link href={next} className="btn btn-outline btn-sm">صفحه بعد ←</Link>
      ) : <span className="btn btn-outline btn-sm opacity-40 pointer-events-none">صفحه بعد ←</span>}
    </nav>
  );
}
