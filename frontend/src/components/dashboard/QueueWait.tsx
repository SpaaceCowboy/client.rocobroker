'use client';
import { useEffect, useState } from 'react';
import { formatNumber } from '@/lib/format';
export function QueueWait({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer); }, []);
  const minutes = Math.max(0, Math.floor((now - new Date(since).getTime()) / 60000));
  return <span>در انتظار: {minutes < 1 ? 'کمتر از یک دقیقه' : `${formatNumber(minutes)} دقیقه`}</span>;
}
