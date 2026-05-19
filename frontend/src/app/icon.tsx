import { ImageResponse } from 'next/og';

// Square favicon. Next renders this at build/request time and serves it
// at a hashed route (the auto-injected `<link rel="icon">` points here).
// Brand lime on near-black, matching the dark theme's `--accent`/`--bg`.
export const size = { width: 32, height: 32 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: '#0a0a0b',
          color: '#d4f56a',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 22,
          fontWeight: 800,
          fontFamily: 'system-ui, sans-serif',
          letterSpacing: '-0.04em',
          borderRadius: 6,
        }}
      >
        R
      </div>
    ),
    { ...size },
  );
}
