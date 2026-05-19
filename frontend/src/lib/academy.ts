// Server-side helpers for the public academy pages. Talk to the backend
// over HTTP (same `NEXT_PUBLIC_API_URL` used by the client wrapper). All
// reads are tagged with `revalidate: 60` so SSG produces static HTML and
// ISR keeps it within a minute of the DB.

// Server-side requests run inside the frontend container, where
// `localhost` is the frontend itself — not the backend. Use
// `INTERNAL_API_URL` (the docker service hostname, e.g. `http://backend:4000`)
// when present, and fall back to the browser-facing URL otherwise.
const API = (typeof window === 'undefined' && process.env.INTERNAL_API_URL)
  || process.env.NEXT_PUBLIC_API_URL
  || 'http://localhost:4000';

export type ApiPost = {
  _id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  body?: string | null;
  type: 'article' | 'guide' | 'video' | 'glossary';
  status: 'draft' | 'published';
  featuredImage?: string | null;
  videoUrl?: string | null;
  glossaryTerm?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  ogImage?: string | null;
  featured?: boolean;
  publishedAt?: string | null;
  category?: { _id: string; name: string; slug: string } | null;
  tags?: { _id: string; name: string; slug: string }[];
};

export type ApiCategory = { _id: string; name: string; slug: string; description?: string | null };
export type ApiTag      = { _id: string; name: string; slug: string };

export const POST_TYPE_LABELS: Record<ApiPost['type'], string> = {
  article: 'مقاله', guide: 'راهنما', video: 'ویدیو', glossary: 'واژه‌نامه',
};

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export type ListParams = {
  type?: string; category?: string; tag?: string; q?: string;
  limit?: number; offset?: number;
};

export async function fetchPostList(params: ListParams = {}) {
  const sp = new URLSearchParams();
  if (params.type)     sp.set('type', params.type);
  if (params.category) sp.set('category', params.category);
  if (params.tag)      sp.set('tag', params.tag);
  if (params.q)        sp.set('q', params.q);
  sp.set('limit',  String(params.limit ?? 12));
  sp.set('offset', String(params.offset ?? 0));
  try {
    const data = await getJson<{ ok: boolean; posts: ApiPost[]; total: number }>(`/api/posts/public?${sp.toString()}`);
    return { posts: data.posts || [], total: data.total || 0 };
  } catch {
    return { posts: [], total: 0 };
  }
}

export async function fetchPostBySlug(slug: string): Promise<ApiPost | null> {
  try {
    const data = await getJson<{ ok: boolean; post: ApiPost }>(`/api/posts/public/${encodeURIComponent(slug)}`);
    return data.post || null;
  } catch {
    return null;
  }
}

export async function fetchCategories(): Promise<ApiCategory[]> {
  try {
    const data = await getJson<{ ok: boolean; categories: ApiCategory[] }>(`/api/post-categories/public`);
    return data.categories || [];
  } catch { return []; }
}

export async function fetchTags(): Promise<ApiTag[]> {
  try {
    const data = await getJson<{ ok: boolean; tags: ApiTag[] }>(`/api/post-tags/public`);
    return data.tags || [];
  } catch { return []; }
}

// Resolve a possibly-relative image URL (legacy `/uploads/...`) to absolute.
export function absImage(url: string | null | undefined): string {
  if (!url) return '';
  return url.startsWith('http') ? url : `${API}${url}`;
}
