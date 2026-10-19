'use client';
import { Avatar } from '@/components/Avatar';

export function ClientName({
  user,
  openDrawer,
}: {
  user: any;
  openDrawer: (id: string) => void;
}) {
  if (!user) return <span className="text-[var(--ink-3)]">—</span>;
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
  return (
    <button
      onClick={(e) => { e.stopPropagation(); openDrawer(user._id || user.id); }}
      className="inline-flex items-center gap-2 hover:text-[var(--accent-ink)] transition"
      title="پروفایل"
    >
      <Avatar name={name} size={22} />
      <span className="text-sm font-medium underline decoration-[var(--line-strong)] underline-offset-4 hover:decoration-[var(--accent)]">{name}</span>
    </button>
  );
}
