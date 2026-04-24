// #4 — Mute toggle for notification sound
'use client';
import { useEffect, useState } from 'react';
import { isMuted, setMuted } from '@/lib/notify';

export function MuteToggle() {
  const [muted, setM] = useState(false);
  useEffect(() => { setM(isMuted()); }, []);
  function toggle() {
    const next = !muted;
    setM(next);
    setMuted(next);
  }
  return (
    <button
      className="btn btn-ghost btn-icon"
      onClick={toggle}
      aria-label={muted ? 'فعال‌سازی صدا' : 'قطع صدا'}
      title={muted ? 'صدا قطع' : 'صدا فعال'}
    >
      {muted ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
          <line x1="23" y1="9" x2="17" y2="15"/>
          <line x1="17" y1="9" x2="23" y2="15"/>
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
        </svg>
      )}
    </button>
  );
}
