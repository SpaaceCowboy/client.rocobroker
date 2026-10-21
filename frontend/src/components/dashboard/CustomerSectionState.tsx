import { PanelError } from './EmptyState';
export function CustomerSectionState({ state, retry, children, label }: { state?: string; retry: () => void; children: React.ReactNode; label?: string }) {
  if (!state || state === 'loading') return <p role="status" className="text-sm text-[var(--ink-3)]">در حال بارگذاری…</p>;
  if (state === 'error') return <PanelError message={label ? `بارگذاری بخش «${label}» ناموفق بود.` : 'بارگذاری این بخش ناموفق بود.'} onRetry={retry} />;
  return <>{children}</>;
}
