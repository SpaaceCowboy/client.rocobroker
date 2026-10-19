import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { fetchPostList, fetchCategories, fetchTags, type ApiPost } from '@/lib/academy';
import { PostCard } from '@/components/academy/PostCard';
import { Filters } from '@/components/academy/Filters';
import { Pagination } from '@/components/academy/Pagination';

export const revalidate = 60;

const PAGE_SIZE = 12;
const VALID_TYPES = new Set<ApiPost['type']>(['article', 'guide', 'video', 'glossary']);

type Props = { params: { slug: string }; searchParams: { type?: string; page?: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = decodeURIComponent(params.slug);
  const tags = await fetchTags();
  const tag = tags.find((t) => t.slug === slug);
  if (!tag) return { title: 'یافت نشد' };
  return {
    title: `برچسب #${tag.name} — آکادمی روکو`,
    description: `پست‌های با برچسب «${tag.name}» در آکادمی روکو.`,
    alternates: { canonical: `/academy/tag/${encodeURIComponent(slug)}` },
  };
}

export default async function TagPage({ params, searchParams }: Props) {
  const slug = decodeURIComponent(params.slug);
  const [tags, categories] = await Promise.all([fetchTags(), fetchCategories()]);
  const tag = tags.find((t) => t.slug === slug);
  if (!tag) notFound();

  const type = searchParams.type && VALID_TYPES.has(searchParams.type as ApiPost['type'])
    ? (searchParams.type as ApiPost['type'])
    : undefined;
  const page = Math.max(1, parseInt(searchParams.page || '1', 10) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const { posts, total } = await fetchPostList({
    tag: slug, type, limit: PAGE_SIZE, offset,
  });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const basePath = `/academy/tag/${encodeURIComponent(slug)}`;

  return (
    <main id="portal-content" tabIndex={-1} className="portal-container py-10">
      <nav className="text-sm text-[var(--ink-3)] mb-3">
        <Link href="/academy" className="hover:underline">آکادمی</Link>
        {' / '}
        <span>برچسب #{tag.name}</span>
      </nav>

      <header className="mb-6">
        <h1 className="text-3xl font-bold">برچسب #{tag.name}</h1>
      </header>

      <Filters
        basePath={basePath}
        categories={categories}
        activeType={type ?? null}
        activeCategory={null}
        hideCategoryRow
      />

      {posts.length === 0 ? (
        <p className="text-[var(--ink-3)] py-10 text-center">پستی با این برچسب پیدا نشد.</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {posts.map((p) => <PostCard key={p._id} post={p} />)}
        </div>
      )}

      <Pagination basePath={basePath} query={{ type }} page={page} totalPages={totalPages} />
    </main>
  );
}
