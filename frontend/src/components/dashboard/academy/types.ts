export type PostType = 'article' | 'guide' | 'video' | 'glossary';
export type PostStatus = 'draft' | 'published';

export type Category = { _id: string; name: string; slug: string; description?: string | null };
export type Tag      = { _id: string; name: string; slug: string };

export type Post = {
  _id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  body?: string | null;
  type: PostType;
  status: PostStatus;
  featuredImage?: string | null;
  videoUrl?: string | null;
  glossaryTerm?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  ogImage?: string | null;
  featured?: boolean;
  publishedAt?: string | null;
  updatedAt: string;
  createdAt: string;
  category?: Category | null;
  tags?: Tag[];
  author?: { _id: string; firstName?: string; lastName?: string; username?: string } | null;
};

export const POST_TYPE_LABELS: Record<PostType, string> = {
  article:  'مقاله',
  guide:    'راهنما',
  video:    'ویدیو',
  glossary: 'واژه‌نامه',
};

export const POST_STATUS_LABELS: Record<PostStatus, string> = {
  draft:     'پیش‌نویس',
  published: 'منتشر شده',
};
