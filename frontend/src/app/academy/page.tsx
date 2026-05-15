import type { Metadata } from 'next';
import { fetchPostList, fetchCategories, type ApiPost } from '@/lib/academy';
import { PostCard } from '@/components/academy/PostCard';
import { Filters } from '@/components/academy/Filters';
import { Pagination } from '@/components/academy/Pagination';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'آکادمی روکو',
  description: 'مقالات، راهنماها و واژه‌نامهٔ بازارهای مالی برای کاربران روکو بروکر.',
  alternates: { canonical: '/academy' },
  openGraph: {
    title: 'آکادمی روکو',
    description: 'مقالات، راهنماها و واژه‌نامهٔ بازارهای مالی.',
    type: 'website',
  },
};

const PAGE_SIZE = 12;
const VALID_TYPES = new Set<ApiPost['type']>(['article', 'guide', 'video', 'glossary']);

type SearchParams = { type?: string; category?: string; page?: string };

export default async function AcademyPage({
  searchParams,
}: { searchParams: SearchParams }) {
  const type = searchParams.type && VALID_TYPES.has(searchParams.type as ApiPost['type'])
    ? (searchParams.type as ApiPost['type'])
    : undefined;
  const category = searchParams.category || undefined;
  const page = Math.max(1, parseInt(searchParams.page || '1', 10) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const [{ posts, total }, categories] = await Promise.all([
    fetchPostList({ type, category, limit: PAGE_SIZE, offset }),
    fetchCategories(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main className="max-w-6xl mx-auto px-6 md:px-10 py-10">
      <header className="mb-8">
        <h1 className="text-3xl font-bold mb-2">آکادمی روکو</h1>
        <p className="text-[var(--ink-2)]">مقالات، راهنماها و واژه‌نامهٔ بازارهای مالی.</p>
      </header>

      <Filters
        basePath="/academy"
        categories={categories}
        activeType={type ?? null}
        activeCategory={category ?? null}
      />

      {posts.length === 0 ? (
        <p className="text-[var(--ink-3)] py-10 text-center">پستی برای نمایش پیدا نشد.</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {posts.map((p) => <PostCard key={p._id} post={p} />)}
        </div>
      )}

      <Pagination
        basePath="/academy"
        query={{ type, category }}
        page={page}
        totalPages={totalPages}
      />
    </main>
  );
}
