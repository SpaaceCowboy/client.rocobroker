/** @type {import('next').NextConfig} */
const API_ORIGIN = (() => {
  try { return new URL(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').origin; }
  catch { return ''; }
})();

// CSP applied to every HTML response. Tight defaults, with explicit
// allowances for: the API origin (XHR + uploaded images + websockets),
// YouTube/Aparat iframes (academy video embeds), inline styles (Tailwind +
// styled-jsx) and inline scripts (Next.js hydration uses inline bootstrap).
// `'unsafe-inline'` on script-src is required by Next.js without a nonce;
// removing it requires a per-request nonce via middleware — out of scope.
// `unsafe-eval` is enabled only in dev (HMR).
const isProd = process.env.NODE_ENV === 'production';
const wsApi = API_ORIGIN.replace(/^http/, 'ws');
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https:${API_ORIGIN ? ' ' + API_ORIGIN : ''}`,
  `connect-src 'self'${API_ORIGIN ? ' ' + API_ORIGIN + ' ' + wsApi : ''}`,
  "font-src 'self' data:",
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://www.aparat.com",
  "media-src 'self' https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const embedCsp = csp.replace("frame-ancestors 'none'", "frame-ancestors 'self' https://rocobroker.ir https://www.rocobroker.ir");

module.exports = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000',
  },
  async headers() {
    return [{
      source: '/embed/chat',
      headers: [
        { key: 'Content-Security-Policy', value: embedCsp },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }, {
      source: '/:path((?!embed/chat).*)',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }];
  },
};
