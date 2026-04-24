// #2 — Avatar: <img> when url, else initials circle
'use client';

function initialsFor(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '؟';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function colorFor(name: string): string {
  // Stable hash → hue
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue} 45% 42%)`;
}

export function Avatar({
  src,
  name = '',
  size = 32,
}: {
  src?: string | null;
  name?: string;
  size?: number;
}) {
  const style: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: '50%',
    flexShrink: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: Math.round(size * 0.38),
    fontWeight: 600,
    color: '#fff',
    background: colorFor(name || 'U'),
    overflow: 'hidden',
    border: '1px solid var(--line-strong)',
  };
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        style={style}
        onError={(e) => {
          // Fallback to initials if image fails
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
    );
  }
  return <span style={style} aria-label={name}>{initialsFor(name)}</span>;
}
