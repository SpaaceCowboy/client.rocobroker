import type { MetadataRoute } from 'next';
import { fetchPostList, fetchCategories, fetchTags } from '@/lib/academy';
import { SITE_URL } from '@/lib/siteUrl';

// Refresh on the same cadence as the academy ISR.
export const revalidate = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Pull a generous slice of posts; v1 cap matches the glossary index.
  const [{ posts }, categories, tags] = await Promise.all([
    fetchPostList({ limit: 1000 }),
    fetchCategories(),
    fetchTags(),
  ]);

  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`,                lastModified: now, changeFrequency: 'weekly',  priority: 1.0 },
    { url: `${SITE_URL}/academy`,         lastModified: now, changeFrequency: 'daily',   priority: 0.9 },
    { url: `${SITE_URL}/academy/glossary`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
  ];

  const postEntries: MetadataRoute.Sitemap = posts.map((p) => ({
    url: `${SITE_URL}/academy/${encodeURIComponent(p.slug)}`,
    lastModified: p.publishedAt ? new Date(p.publishedAt) : now,
    changeFrequency: 'monthly',
    priority: p.type === 'glossary' ? 0.5 : 0.7,
  }));

  const categoryEntries: MetadataRoute.Sitemap = categories.map((c) => ({
    url: `${SITE_URL}/academy/category/${encodeURIComponent(c.slug)}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.6,
  }));

  const tagEntries: MetadataRoute.Sitemap = tags.map((t) => ({
    url: `${SITE_URL}/academy/tag/${encodeURIComponent(t.slug)}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.4,
  }));

  return [...staticEntries, ...postEntries, ...categoryEntries, ...tagEntries];
}
