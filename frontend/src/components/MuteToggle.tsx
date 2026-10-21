'use client';
import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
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
      {muted
        ? <VolumeX size={16} strokeWidth={1.8} aria-hidden />
        : <Volume2 size={16} strokeWidth={1.8} aria-hidden />}
    </button>
  );
}
