import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/siteUrl';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/academy'],
        // Keep authenticated areas and signup/login flows out of the index.
        disallow: [
          '/dashboard',
          '/account',
          '/login',
          '/client-login',
          '/forgot-password',
          '/reset-password',
          '/kyc',
          '/ticket',
          '/chat',
          '/wallet',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
