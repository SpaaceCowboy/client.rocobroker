// UI2 — toast event bus. Components call `toast.success(msg)` etc.;
// `<Toaster />` subscribes and renders. Tiny pubsub keeps the API
// framework-free.

export type ToastKind = 'success' | 'error' | 'info';

export type Toast = {
  id: number;
  kind: ToastKind;
  message: string;
  durationMs: number;
};

type Sub = (t: Toast) => void;

let nextId = 1;
let subs: Sub[] = [];

function emit(kind: ToastKind, message: string, durationMs = 4000) {
  const t: Toast = { id: nextId++, kind, message, durationMs };
  for (const s of subs) s(t);
}

export const toast = {
  success: (message: string, ms?: number) => emit('success', message, ms),
  error:   (message: string, ms?: number) => emit('error',   message, ms ?? 5000),
  info:    (message: string, ms?: number) => emit('info',    message, ms),
};

// For failures nobody is waiting on (background refreshes, secondary fetches): log the
// status (never a body) and tell the user once per 8s per label, instead of swallowing it.
const recentReports = new Map<string, number>();
export function reportError(label: string, e: unknown) {
  console.warn(label, (e as any)?.status ?? (e as any)?.name);
  const now = Date.now();
  if ((recentReports.get(label) ?? 0) + 8000 > now) return;
  recentReports.set(label, now);
  toast.error(label);
}

export function subscribe(cb: Sub): () => void {
  subs.push(cb);
  return () => { subs = subs.filter((s) => s !== cb); };
}
