// #4 — notifications: sound via Web Audio API + title bar badge + mute persistence

let audioCtx: AudioContext | null = null;
let unlocked = false;

function unlock() {
  if (unlocked) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || (window as any).webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    unlocked = true;
  } catch {}
}

if (typeof window !== 'undefined') {
  ['click', 'keydown', 'touchstart'].forEach((ev) =>
    window.addEventListener(ev, unlock, { once: true, capture: true })
  );
}

export function playDing() {
  if (typeof window === 'undefined') return;
  if (localStorage.getItem('muted') === '1') return;
  unlock();
  if (!audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.12, audioCtx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.2);
  } catch {}
}

let originalTitle = typeof document !== 'undefined' ? document.title : '';
export function updateTitleBadge(count: number) {
  if (typeof document === 'undefined') return;
  if (!originalTitle || !document.title.match(/^\(\d+\)/)) {
    originalTitle = document.title.replace(/^\(\d+\)\s*/, '');
  }
  document.title = count > 0 ? '(' + count + ') ' + originalTitle : originalTitle;
}

export function isMuted(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem('muted') === '1';
}

export function setMuted(m: boolean) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('muted', m ? '1' : '0');
}

export function notify(): void {
  playDing();
  if (document.hidden) {
    // Note: tab badge count is managed by caller
  }
}
