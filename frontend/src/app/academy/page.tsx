import type { Metadata } from 'next';
import Link from 'next/link';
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

type SearchParams = { type?: string; category?: string; q?: string; page?: string };

export default async function AcademyPage({
  searchParams,
}: { searchParams: SearchParams }) {
  const type = searchParams.type && VALID_TYPES.has(searchParams.type as ApiPost['type'])
    ? (searchParams.type as ApiPost['type'])
    : undefined;
  const category = searchParams.category || undefined;
  const q = (searchParams.q || '').trim() || undefined;
  const page = Math.max(1, parseInt(searchParams.page || '1', 10) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const [{ posts, total }, categories] = await Promise.all([
    fetchPostList({ type, category, q, limit: PAGE_SIZE, offset }),
    fetchCategories(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main id="portal-content" tabIndex={-1} className="portal-container py-10">
      <header className="portal-section-heading mb-8">
        <div className="eyebrow mb-3">دانش و آموزش</div>
        <h1 className="portal-page-title mb-2">آکادمی روکو</h1>
        <p className="text-[var(--ink-2)]">مقالات، راهنماها و واژه‌نامهٔ بازارهای مالی.</p>
      </header>

      <Filters
        basePath="/academy"
        categories={categories}
        activeType={type ?? null}
        activeCategory={category ?? null}
        activeQ={q ?? null}
        showSearch
      />

      {posts.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-[var(--ink-3)] mb-4">پستی برای نمایش پیدا نشد.</p>
          {(type || category || q) && (
            <Link href="/academy" className="btn btn-outline btn-sm">
              پاک کردن فیلتر‌ها
            </Link>
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {posts.map((p) => <PostCard key={p._id} post={p} />)}
        </div>
      )}

      <Pagination
        basePath="/academy"
        query={{ type, category, q }}
        page={page}
        totalPages={totalPages}
      />
    </main>
  );
}
