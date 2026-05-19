// Module-level inflight counter for UI1's top progress bar. `lib/api.ts`
// wraps every fetch in `begin()` / `end()`; `<ApiProgress />` subscribes
// and renders a strip whenever the count is > 0. Pubsub pattern keeps
// the dependency one-way (lib doesn't import React).

let inflight = 0;
let subs: Array<(n: number) => void> = [];

function notify() {
  for (const s of subs) s(inflight);
}

export function begin() {
  inflight++;
  notify();
}

export function end() {
  if (inflight > 0) inflight--;
  notify();
}

export function getInflight() {
  return inflight;
}

export function subscribe(cb: (n: number) => void): () => void {
  subs.push(cb);
  return () => { subs = subs.filter((s) => s !== cb); };
}
