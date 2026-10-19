import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { fetchPostList, fetchCategories, type ApiPost } from '@/lib/academy';
import { PostCard } from '@/components/academy/PostCard';
import { Filters } from '@/components/academy/Filters';
import { Pagination } from '@/components/academy/Pagination';

export const revalidate = 60;

const PAGE_SIZE = 12;
const VALID_TYPES = new Set<ApiPost['type']>(['article', 'guide', 'video', 'glossary']);

type Props = { params: { slug: string }; searchParams: { type?: string; page?: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = decodeURIComponent(params.slug);
  const categories = await fetchCategories();
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) return { title: 'یافت نشد' };
  return {
    title: `دستهٔ ${cat.name} — آکادمی روکو`,
    description: cat.description || `پست‌های دستهٔ «${cat.name}» در آکادمی روکو.`,
    alternates: { canonical: `/academy/category/${encodeURIComponent(slug)}` },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const slug = decodeURIComponent(params.slug);
  const categories = await fetchCategories();
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) notFound();

  const type = searchParams.type && VALID_TYPES.has(searchParams.type as ApiPost['type'])
    ? (searchParams.type as ApiPost['type'])
    : undefined;
  const page = Math.max(1, parseInt(searchParams.page || '1', 10) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const { posts, total } = await fetchPostList({
    category: slug, type, limit: PAGE_SIZE, offset,
  });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const basePath = `/academy/category/${encodeURIComponent(slug)}`;

  return (
    <main id="portal-content" tabIndex={-1} className="portal-container py-10">
      <nav className="text-sm text-[var(--ink-3)] mb-3">
        <Link href="/academy" className="hover:underline">آکادمی</Link>
        {' / '}
        <span>{cat.name}</span>
      </nav>

      <header className="mb-6">
        <h1 className="text-3xl font-bold mb-2">دستهٔ {cat.name}</h1>
        {cat.description && <p className="text-[var(--ink-2)]">{cat.description}</p>}
      </header>

      <Filters
        basePath={basePath}
        categories={categories}
        activeType={type ?? null}
        activeCategory={cat.slug}
        hideCategoryRow
      />

      {posts.length === 0 ? (
        <p className="text-[var(--ink-3)] py-10 text-center">پستی در این دسته پیدا نشد.</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {posts.map((p) => <PostCard key={p._id} post={p} />)}
        </div>
      )}

      <Pagination basePath={basePath} query={{ type }} page={page} totalPages={totalPages} />
    </main>
  );
}
