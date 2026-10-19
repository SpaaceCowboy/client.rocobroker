import type { ReactNode } from 'react';

type Props = {
  icon?: ReactNode;       // small glyph or svg, optional
  message: string;        // primary line, e.g. «تیکتی نیست.»
  hint?: string;          // optional secondary line
  action?: ReactNode;     // optional CTA button/link
  className?: string;
};

// Single empty-state look across the dashboard. Use only AFTER a fetch has
// settled — not while loading. Pair with `<ListSkeleton />` for the
// loading state.
export function EmptyState({ icon, message, hint, action, className = '' }: Props) {
  return (
    <div className={`flex flex-col items-center justify-center text-center py-10 px-6 ${className}`}>
      {icon && (
        <div className="text-[var(--ink-3)] mb-3 opacity-70" aria-hidden>
          {icon}
        </div>
      )}
      <p className="text-sm text-[var(--ink-2)]">{message}</p>
      {hint && <p className="text-xs text-[var(--ink-3)] mt-1">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// Skeleton rows for list panels. `rows` controls how many stub items are
// drawn. Each row matches the rough geometry of a list-item card so the
// transition from loading → loaded doesn't jump.
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3 animate-pulse"
        >
          <div className="h-3 w-1/2 bg-[var(--line)] rounded mb-2" />
          <div className="h-2 w-1/3 bg-[var(--line)] rounded" />
        </div>
      ))}
    </div>
  );
}

// Load-failure state with a retry. Use instead of EmptyState when the fetch rejected, so a
// failed load never reads as «nothing here».
export function PanelError({ message = 'بارگذاری ناموفق بود.', onRetry, className = '' }: { message?: string; onRetry: () => void; className?: string }) {
  return (
    <div role="alert">
      <EmptyState
        className={className}
        message={message}
        action={<button className="btn btn-outline btn-sm" onClick={onRetry}>تلاش دوباره</button>}
      />
    </div>
  );
}
