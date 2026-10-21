import { ConfirmActionHost } from '@/components/dashboard/ConfirmActionHost';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { SITE_URL } from '@/lib/siteUrl';
import { ApiProgress } from '@/components/ApiProgress';
import { Toaster } from '@/components/Toaster';

// Local assets keep the emergency portal usable without external font services.
const vazirmatn = localFont({
  src: '../../public/fonts/vazirmatn/Vazirmatn.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--font-main',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'روکو بروکر — پرتال کاربری',
    template: '%s | روکو بروکر',
  },
  description: 'صفحه جایگزین پرتال کاربری در شرایط قطع اینترنت بین‌الملل',
  applicationName: 'روکو بروکر',
  openGraph: {
    type: 'website',
    locale: 'fa_IR',
    siteName: 'روکو بروکر',
    title: 'روکو بروکر — پرتال کاربری',
    description: 'صفحه جایگزین پرتال کاربری در شرایط قطع اینترنت بین‌الملل',
    images: ['/logo.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'روکو بروکر — پرتال کاربری',
    description: 'صفحه جایگزین پرتال کاربری در شرایط قطع اینترنت بین‌الملل',
    images: ['/logo.png'],
  },
  // Next.js auto-discovers app/icon.svg and app/apple-icon.png and serves
  // them at hashed routes (e.g. /icon?abc123). Declaring them manually
  // here would point the browser at the literal /icon.svg path, which
  // 404s — so we let auto-discovery do its job.
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)',  color: '#15191c' },
  ],
};

const themeScript = `try{var d=document.documentElement,t=localStorage.getItem('theme')||'dark';d.setAttribute('data-theme',t);if(localStorage.getItem('token')||sessionStorage.getItem('token'))d.setAttribute('data-session','1')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable} data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <a className="skip-link" href="#portal-content">پرش به محتوا</a>
        <ApiProgress />
        {children}
        <Toaster />
        <ConfirmActionHost />
      </body>
    </html>
  );
}
