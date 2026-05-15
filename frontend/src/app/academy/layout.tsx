import { SiteHeader } from '@/components/Header';

export default function AcademyLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      {children}
    </>
  );
}
