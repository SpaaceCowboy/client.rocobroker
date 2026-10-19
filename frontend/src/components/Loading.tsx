// #14: Centered loading spinner
export function Loading({ text }: { text?: string }) {
  return (
    <div role="status" aria-label={text || 'در حال بارگذاری…'} className="flex flex-col items-center justify-center py-20 gap-4">
      <div className="loading-spinner" aria-hidden="true" />
      {text && <p className="text-sm text-[var(--ink-3)]">{text}</p>}
    </div>
  );
}
