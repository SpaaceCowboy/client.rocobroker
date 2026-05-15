// Canonical site origin for SEO (metadataBase, JSON-LD, sitemap).
// Set NEXT_PUBLIC_SITE_URL in production; falls back to localhost in dev.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
).replace(/\/$/, '');

export function abs(path: string): string {
  if (!path) return SITE_URL;
  if (path.startsWith('http')) return path;
  return SITE_URL + (path.startsWith('/') ? path : '/' + path);
}
