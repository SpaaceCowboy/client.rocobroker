// UI1 — top-of-viewport progress strip. Visible whenever any `api()` call
// is in-flight (counter in `lib/apiProgress.ts`). 2px tall, accent color,
// fades out when the counter returns to 0.
'use client';
import { useEffect, useState } from 'react';
import { subscribe, getInflight } from '@/lib/apiProgress';

export function ApiProgress() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    // Sync once after mount in case requests started before subscription.
    setActive(getInflight() > 0);
    return subscribe((n) => setActive(n > 0));
  }, []);

  return (
    <div
      aria-hidden
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: 2,
        zIndex: 100,
        pointerEvents: 'none',
        opacity: active ? 1 : 0,
        transition: 'opacity 200ms ease-out',
      }}
    >
      <div className="api-progress-bar" />
      <style jsx>{`
        .api-progress-bar {
          width: 100%;
          height: 100%;
          background:
            linear-gradient(
              90deg,
              transparent 0%,
              var(--accent) 40%,
              var(--accent-bright, var(--accent)) 60%,
              transparent 100%
            );
          background-size: 200% 100%;
          animation: api-progress-slide 1.1s linear infinite;
        }
        @keyframes api-progress-slide {
          0%   { background-position: 100% 0; }
          100% { background-position: -100% 0; }
        }
      `}</style>
    </div>
  );
}
