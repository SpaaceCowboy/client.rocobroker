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

export function subscribe(cb: Sub): () => void {
  subs.push(cb);
  return () => { subs = subs.filter((s) => s !== cb); };
}
