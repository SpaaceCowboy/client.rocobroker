import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  fetchPostBySlug, fetchPostList, absImage,
  POST_TYPE_LABELS, type ApiPost,
} from '@/lib/academy';
import { resolveVideoEmbedUrl } from '@/components/academy/videoEmbed';
import { PostCard } from '@/components/academy/PostCard';
import { JsonLd } from '@/components/academy/JsonLd';
import { PostSidebar } from '@/components/academy/PostSidebar';
import { extractToc } from '@/components/academy/toc';
import { abs as absUrl, SITE_URL } from '@/lib/siteUrl';

export const revalidate = 60;

type Props = { params: { slug: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = decodeURIComponent(params.slug);
  const post = await fetchPostBySlug(slug);
  if (!post) return { title: 'یافت نشد' };
  const title = post.seoTitle || post.title;
  const description = post.seoDescription || post.excerpt || undefined;
  const ogImage = absImage(post.ogImage || post.featuredImage);
  return {
    title,
    description,
    alternates: { canonical: `/academy/${encodeURIComponent(slug)}` },
    openGraph: {
      title,
      description,
      type: 'article',
      images: ogImage ? [{ url: ogImage }] : undefined,
      publishedTime: post.publishedAt || undefined,
    },
    twitter: {
      card: ogImage ? 'summary_large_image' : 'summary',
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

async function getRelated(post: ApiPost): Promise<ApiPost[]> {
  if (!post.category) return [];
  const { posts } = await fetchPostList({ category: post.category.slug, limit: 4 });
  return posts.filter((p) => p._id !== post._id).slice(0, 3);
}

function VideoEmbed({ url }: { url: string }) {
  const src = resolveVideoEmbedUrl(url);
  if (!src) return null;
  return (
    <div className="tiptap-iframe-wrapper mb-6">
      <iframe
        className="tiptap-iframe"
        src={src}
        allowFullScreen
        title="ویدیو"
      />
    </div>
  );
}

export default async function PostPage({ params }: Props) {
  const slug = decodeURIComponent(params.slug);
  const post = await fetchPostBySlug(slug);
  if (!post) notFound();

  const related = await getRelated(post);
  const date = post.publishedAt
    ? new Date(post.publishedAt).toLocaleDateString('fa-IR')
    : '';

  const isGlossary = post.type === 'glossary';
  const isVideo    = post.type === 'video';

  // Sidebar data — ToC parsed from the (already sanitized) body,
  // and the latest 6 posts (we drop the current one if it appears,
  // then cap at 5).
  const { html: bodyWithIds, headings } = extractToc(post.body);
  const showToc = !isGlossary && headings.length >= 2;
  const { posts: recentRaw } = await fetchPostList({ limit: 6 });
  const recent = recentRaw.filter((p) => p._id !== post._id).slice(0, 5);

  const canonical = absUrl(`/academy/${encodeURIComponent(post.slug)}`);
  const ogImage = post.ogImage || post.featuredImage;
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'آکادمی', item: absUrl('/academy') },
      ...(post.category ? [{
        '@type': 'ListItem', position: 2, name: post.category.name,
        item: absUrl(`/academy/category/${encodeURIComponent(post.category.slug)}`),
      }] : []),
      { '@type': 'ListItem', position: post.category ? 3 : 2, name: post.title, item: canonical },
    ],
  };
  const articleLd: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': isGlossary ? 'DefinedTerm' : 'Article',
    name: isGlossary ? (post.glossaryTerm || post.title) : post.title,
    headline: post.title,
    inLanguage: 'fa',
    description: post.seoDescription || post.excerpt || undefined,
    url: canonical,
    mainEntityOfPage: canonical,
    datePublished: post.publishedAt || undefined,
    dateModified: post.publishedAt || undefined,
    image: ogImage ? [absImage(ogImage)] : undefined,
    publisher: { '@type': 'Organization', name: 'روکو بروکر', url: SITE_URL },
  };
  if (isGlossary) {
    articleLd.inDefinedTermSet = absUrl('/academy/glossary');
    if (post.body) articleLd.description = post.excerpt || post.title;
  }

  return (
    <main id="portal-content" tabIndex={-1} className="portal-container py-10">
      <JsonLd data={breadcrumb} />
      <JsonLd data={articleLd} />
      <nav className="text-sm text-[var(--ink-3)] mb-4">
        <Link href="/academy" className="hover:underline">آکادمی</Link>
        {post.category && (
          <>
            {' / '}
            <Link
              href={`/academy/category/${encodeURIComponent(post.category.slug)}`}
              className="hover:underline"
            >{post.category.name}</Link>
          </>
        )}
      </nav>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_280px] gap-8 lg:gap-10">
        <article className="min-w-0">
        <header className="mb-6">
          <div className="flex items-center gap-2 text-xs mb-3">
            <span className="px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)]">
              {POST_TYPE_LABELS[post.type]}
            </span>
            {date && <span className="text-[var(--ink-3)]">{date}</span>}
          </div>

          {isGlossary ? (
            <>
              <div className="text-sm text-[var(--ink-3)] mb-1">واژه</div>
              <h1 className="text-3xl font-bold">{post.glossaryTerm || post.title}</h1>
            </>
          ) : (
            <h1 className="text-3xl md:text-4xl font-bold leading-tight">{post.title}</h1>
          )}

          {post.excerpt && !isGlossary && (
            <p className="text-lg text-[var(--ink-2)] mt-3">{post.excerpt}</p>
          )}
        </header>

        {isVideo && post.videoUrl && <VideoEmbed url={post.videoUrl} />}

        {!isVideo && !isGlossary && post.featuredImage && (
          <div className="mb-6 rounded-lg overflow-hidden border border-[var(--line)] aspect-[21/9] bg-[var(--surface-2)]">
            <img
              src={absImage(post.featuredImage)}
              alt={post.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {post.body && (
          <div
            className="prose prose-sm md:prose-base portal-prose max-w-none scroll-mt-20"
            dir="rtl"
            // Body is sanitized server-side at write (BL12 — sanitizeBody
            // allowlist). Inline <iframe>s for YouTube/Aparat survive that
            // pass; everything else is dropped. `bodyWithIds` is the same
            // HTML with h2/h3 anchor ids injected for the sidebar ToC.
            dangerouslySetInnerHTML={{ __html: bodyWithIds }}
          />
        )}

        {post.tags && post.tags.length > 0 && (
          <div className="mt-8 pt-6 border-t border-[var(--line)]">
            <div className="text-xs text-[var(--ink-3)] mb-2">برچسب‌ها</div>
            <div className="flex flex-wrap gap-2">
              {post.tags.map((t) => (
                <Link
                  key={t._id}
                  href={`/academy/tag/${encodeURIComponent(t.slug)}`}
                  className="text-sm px-3 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)] hover:border-[var(--accent)]"
                >
                  #{t.name}
                </Link>
              ))}
            </div>
          </div>
        )}
        </article>

        <PostSidebar
          headings={showToc ? headings : []}
          recent={recent}
        />
      </div>

      {related.length > 0 && (
        <section className="mt-12 pt-8 border-t border-[var(--line)]">
          <h2 className="text-xl font-semibold mb-4">پست‌های مرتبط</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {related.map((p) => <PostCard key={p._id} post={p} />)}
          </div>
        </section>
      )}
    </main>
  );
}
