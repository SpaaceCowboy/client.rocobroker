import './globals.css';
import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { SITE_URL } from '@/lib/siteUrl';
import { ApiProgress } from '@/components/ApiProgress';
import { Toaster } from '@/components/Toaster';

// #7: Estedad font — place your files in public/fonts/estedad/
// Expected files: Estedad-Light.ttf, Estedad-Regular.ttf, Estedad-Medium.ttf, Estedad-SemiBold.ttf, Estedad-Bold.ttf
// If filenames differ, update the paths below
const estedad = localFont({
  src: [
    { path: '../../public/fonts/estedad/Estedad-Light.ttf', weight: '300', style: 'normal' },
    { path: '../../public/fonts/estedad/Estedad-Regular.ttf', weight: '400', style: 'normal' },
    { path: '../../public/fonts/estedad/Estedad-Medium.ttf', weight: '500', style: 'normal' },
    { path: '../../public/fonts/estedad/Estedad-SemiBold.ttf', weight: '600', style: 'normal' },
    { path: '../../public/fonts/estedad/Estedad-Bold.ttf', weight: '700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-main',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'روکو بروکر — پرتال کاربری',
  description: 'صفحه جایگزین پرتال کاربری در شرایط قطع اینترنت بین‌الملل',
};

const themeScript = `try{var t=localStorage.getItem('theme')||'dark';document.documentElement.setAttribute('data-theme',t)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={estedad.variable} data-theme="dark">
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <ApiProgress />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
