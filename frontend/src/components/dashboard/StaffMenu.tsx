'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, clearToken } from '@/lib/api';
import { Avatar } from '@/components/Avatar';
import { ThemeToggle } from '@/components/ThemeToggle';
import { MuteToggle } from '@/components/MuteToggle';
import { DensityToggle } from '@/components/DensityToggle';
import { displayName } from '@/lib/staff';

// Dashboard avatar dropdown. Visually matches the public-site
// `AccountMenu` (chip trigger → menu with header + actions + inline
// theme/mute toggles + logout), but keeps the staff-only username
// editor.
export function StaffMenu({ me, onMeChange }: { me: any; onMeChange: (u: any) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(me.username || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => { setDraft(me.username || ''); }, [me.username]);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) { setOpen(false); setEditing(false); }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { setOpen(false); setEditing(false); ref.current?.querySelector('button')?.focus(); }
    }
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function save() {
    setBusy(true); setErr('');
    try {
      const r = await api('/api/users/me/username', { method: 'PATCH', json: { username: draft.trim() } });
      onMeChange({ ...me, ...r.user });
      setEditing(false);
    } catch (e: any) { setErr(e.message || 'خطا'); }
    finally { setBusy(false); }
  }

  function logout() { clearToken(); router.push('/'); }

  const label = displayName(me);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="portal-staff-account-trigger flex items-center gap-2 rounded-lg pl-2 pr-1 py-1 border border-[var(--line)] hover:border-[var(--line-bright)] transition-colors"
      >
        <span className="text-sm text-[var(--ink-2)] hidden lg:inline max-w-[10rem] truncate">{label}</span>
        <Avatar name={label} size={28} />
      </button>

      {open && (
        <div
          role="menu"
          className="portal-staff-account-dropdown absolute end-0 mt-2 w-72 rounded-lg border border-[var(--line)] bg-[var(--surface)] shadow-lg overflow-hidden text-sm z-50"
        >
          <div className="px-3 py-3 border-b border-[var(--line)] flex items-center gap-3">
            <Avatar name={label} size={36} />
            <div className="min-w-0">
              <div className="font-medium truncate">{label}</div>
              {me.email && (
                <div className="text-xs text-[var(--ink-3)] truncate" dir="ltr">{me.email}</div>
              )}
            </div>
          </div>

          <div className="px-3 py-3 border-b border-[var(--line)]">
            {editing ? (
              <div className="space-y-2">
                <label className="field block">
                  <span className="field-label">نام کاربری</span>
                  <input
                    className="field-input"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    autoFocus
                    placeholder="مثلاً sina.k"
                  />
                </label>
                <p className="eyebrow text-[var(--ink-3)]">۳ تا ۳۰ کاراکتر · حروف فارسی یا انگلیسی، عدد، . _ -</p>
                {err && <p className="text-sm text-[var(--danger)]">{err}</p>}
                <div className="flex gap-2 justify-end">
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => { setEditing(false); setDraft(me.username || ''); setErr(''); }}
                  >انصراف</button>
                  <button className="btn btn-primary btn-sm" onClick={save} disabled={busy}>ذخیره</button>
                </div>
              </div>
            ) : (
              <>
                <div className="text-xs text-[var(--ink-2)] mb-2">
                  نام کاربری: <b className="text-[var(--ink)]">
                    {me.username || <span className="text-[var(--ink-3)] font-normal">تنظیم نشده</span>}
                  </b>
                </div>
                <button
                  className="btn btn-outline btn-sm w-full"
                  onClick={() => setEditing(true)}
                >ویرایش نام کاربری</button>
              </>
            )}
          </div>

          <div className="border-b border-[var(--line)] flex items-center justify-between px-3 py-2">
            <span className="text-[var(--ink-2)] text-xs">تنظیمات</span>
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <MuteToggle />
              <DensityToggle />
            </div>
          </div>

          <button
            type="button"
            className="block w-full text-right px-3 py-2 hover:bg-[var(--surface-2)] text-[var(--danger)]"
            role="menuitem"
            onClick={logout}
          >خروج</button>
        </div>
      )}
    </div>
  );
}
