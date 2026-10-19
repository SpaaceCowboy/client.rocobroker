import { ImageResponse } from 'next/og';

// iOS home-screen / touch-bar icon. 180×180 is the modern apple-touch
// standard; iOS downsamples for smaller surfaces. Same brand mark as
// the favicon, scaled up.
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: '#15191c',
          color: '#ccff00',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 120,
          fontWeight: 800,
          fontFamily: 'system-ui, sans-serif',
          letterSpacing: '-0.04em',
          borderRadius: 36,
        }}
      >
        R
      </div>
    ),
    { ...size },
  );
}
