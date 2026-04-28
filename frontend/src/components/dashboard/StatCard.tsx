'use client';

export function StatCard({
  label,
  value,
  color,
  onClick,
}: {
  label: string;
  value: number;
  color: string;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="sheet sheet-pad text-center hover:border-[var(--line-bright)] transition"
      style={{ padding: '12px 8px', cursor: onClick ? 'pointer' : 'default' }}
    >
      <div className="text-2xl font-semibold" style={{ color }}>{value}</div>
      <div className="eyebrow mt-1">{label}</div>
    </button>
  );
}
