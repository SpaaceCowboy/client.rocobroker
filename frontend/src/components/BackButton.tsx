'use client';
import { useRouter } from 'next/navigation';

export function BackButton({ label, to }: { label?: string; to?: string }) {
  const router = useRouter();
  return (
    <button
      onClick={() => to ? router.push(to) : router.back()}
      className="flex items-center gap-1 text-sm text-[var(--ink-3)] hover:text-[var(--ink)] transition mb-6"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="15 18 9 12 15 6"/>
      </svg>
      {label || 'بازگشت'}
    </button>
  );
}
