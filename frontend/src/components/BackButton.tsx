'use client';
import { useRouter } from 'next/navigation';
import { ChevronRight } from 'lucide-react';

// In RTL "back" points right. Without an explicit parent it uses history only when there is some,
// so a direct load never sends the user off the app.
export function BackButton({ label, to }: { label?: string; to?: string }) {
  const router = useRouter();
  function back() {
    if (to) router.push(to);
    else if (window.history.length > 1) router.back();
    else router.push('/');
  }
  return (
    <button
      type="button" onClick={back}
      className="mb-4 -ms-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-[var(--ink-3)] transition hover:text-[var(--ink)]"
    >
      <ChevronRight size={16} strokeWidth={2} aria-hidden />
      {label || 'بازگشت'}
    </button>
  );
}
