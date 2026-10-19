'use client';
import Link from 'next/link';
import { MessageCircle, Ticket, Clock3, ChevronLeft } from 'lucide-react';
import { SiteHeader } from '@/components/Header';
import { BackButton } from '@/components/BackButton';

export default function SupportPage() {
  return (
    <>
      <SiteHeader />
      <main id="portal-content" tabIndex={-1} className="max-w-4xl mx-auto px-6 md:px-10 py-12 md:py-16">
        <BackButton to="/" />
        <div className="eyebrow mb-4">مرکز پشتیبانی</div>
        <h1 className="portal-page-title mb-3">چطور می‌توانیم <span className="display-i">کمک کنیم؟</span></h1>
        <p className="text-sm md:text-base text-[var(--ink-2)] leading-8 max-w-2xl">برای پرسش‌های فوری از چت زنده و برای درخواست‌هایی که نیاز به پیگیری، مدرک یا سابقه دارند از تیکت استفاده کنید.</p>

        <div className="grid md:grid-cols-2 gap-5 mt-10">
          <Link href="/chat" className="sheet sheet-pad group hover:border-[var(--accent)] transition min-h-64 flex flex-col">
            <div className="w-12 h-12 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center mb-6"><MessageCircle size={23} /></div>
            <h2 className="text-xl font-semibold mb-2 group-hover:text-[var(--accent-ink)]">چت زنده</h2>
            <p className="text-sm text-[var(--ink-2)] leading-7 mb-6">مناسب راهنمایی فوری، مشکلات ورود و پرسش‌های کوتاه.</p>
            <div className="mt-auto flex items-center justify-between text-xs text-[var(--ink-3)]"><span className="flex items-center gap-2"><Clock3 size={14} /> پاسخ بر اساس صف آنلاین</span><ChevronLeft size={18} /></div>
          </Link>
          <Link href="/ticket" className="sheet sheet-pad group hover:border-[var(--accent)] transition min-h-64 flex flex-col">
            <div className="w-12 h-12 rounded-xl bg-[var(--surface-2)] text-[var(--accent-ink)] flex items-center justify-center mb-6"><Ticket size={23} /></div>
            <h2 className="text-xl font-semibold mb-2 group-hover:text-[var(--accent-ink)]">تیکت پشتیبانی</h2>
            <p className="text-sm text-[var(--ink-2)] leading-7 mb-6">مناسب درخواست‌های مالی، احراز هویت، پیوست مدارک و پیگیری مرحله‌به‌مرحله.</p>
            <div className="mt-auto flex items-center justify-between text-xs text-[var(--ink-3)]"><span>سابقه و وضعیت درخواست ذخیره می‌شود</span><ChevronLeft size={18} /></div>
          </Link>
        </div>

        <div className="alert alert-info mt-6 leading-7">برای حفظ امنیت حساب، رمز عبور یا کد تایید پیامکی خود را در چت یا تیکت ارسال نکنید.</div>
      </main>
    </>
  );
}
