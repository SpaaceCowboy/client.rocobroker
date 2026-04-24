// #14: Centered loading spinner
export function Loading({ text }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <div className="loading-spinner" />
      {text && <p className="text-sm text-[var(--ink-3)]">{text}</p>}
    </div>
  );
}
