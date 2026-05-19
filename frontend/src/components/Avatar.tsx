// #2 — Avatar: <img> when url, else initials circle with hash-derived gradient
'use client';

function initialsFor(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '؟';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function hashOf(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

function gradientFor(name: string): string {
  const h = hashOf(name || 'U');
  const hue1 = h % 360;
  const hue2 = (hue1 + 40 + (h % 30)) % 360;
  return `linear-gradient(135deg, hsl(${hue1} 55% 48%), hsl(${hue2} 52% 38%))`;
}

export function Avatar({
  src,
  name = '',
  size = 32,
  online,
}: {
  src?: string | null;
  name?: string;
  size?: number;
  /** Show a colored presence ring. `true` = online, `false` = offline (no ring), `undefined` = no ring (unknown). */
  online?: boolean;
}) {
  const ringWidth = online === true ? 2 : 0;
  const ringColor = 'var(--success)';

  const inner: React.CSSProperties = {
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
    background: gradientFor(name || 'U'),
    overflow: 'hidden',
    border: '1px solid var(--line-strong)',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)',
  };

  const node = src ? (
    <img
      src={src}
      alt={name}
      style={inner}
      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
    />
  ) : (
    <span style={inner} aria-label={name}>{initialsFor(name)}</span>
  );

  if (!ringWidth) return node;

  // Presence ring: small padding + colored background acts as the ring.
  const wrap: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: ringWidth,
    borderRadius: '50%',
    background: ringColor,
    flexShrink: 0,
  };
  return <span style={wrap} aria-label={online === true ? 'آنلاین' : undefined}>{node}</span>;
}
