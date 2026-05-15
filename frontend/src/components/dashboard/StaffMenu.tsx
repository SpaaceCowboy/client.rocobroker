'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, clearToken } from '@/lib/api';
import { Avatar } from '@/components/Avatar';
import { displayName } from '@/lib/staff';

export function StaffMenu({ me, onMeChange }: { me: any; onMeChange: (u: any) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(me.username || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  // Keep the draft input in sync with the latest `me` whenever it changes
  // (e.g. after a successful save, or if /api/auth/me re-fetches).
  useEffect(() => { setDraft(me.username || ''); }, [me.username]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) { setOpen(false); setEditing(false); }
    }
    if (open) document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  async function save() {
    setBusy(true); setErr('');
    try {
      const r = await api('/api/users/me/username', { method: 'PATCH', json: { username: draft.trim() } });
      // Merge so any missing field on the response can't blank out parent state.
      onMeChange({ ...me, ...r.user });
      setEditing(false);
    } catch (e: any) { setErr(e.message || 'خطا'); }
    finally { setBusy(false); }
  }

  function logout() { clearToken(); router.push('/'); }

  const label = displayName(me);

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="btn-ghost flex items-center gap-2">
        <Avatar name={label} size={26} />
        <span className="text-sm hidden md:inline">{label}</span>
      </button>
      {open && (
        <div className="absolute end-0 mt-2 w-72 sheet sheet-pad z-50" style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.18)' }}>
          <div className="flex items-center gap-2 mb-3">
            <Avatar name={label} size={36} />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{label}</div>
              <div className="eyebrow text-[var(--ink-3)] truncate">{me.email}</div>
            </div>
          </div>
          <div className="border-t border-[var(--line)] pt-3 z-50">
            {editing ? (
              <div className="space-y-2">
                <label className="field"><span className="field-label">نام کاربری</span>
                  <input className="field-input" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus
                    placeholder="مثلاً sina.k" />
                </label>
                <p className="eyebrow text-[var(--ink-3)]">۳ تا ۳۰ کاراکتر · حروف فارسی یا انگلیسی، عدد، . _ -</p>
                {err && <p className="text-sm text-[var(--danger)]">{err}</p>}
                <div className="flex gap-2 justify-end">
                  <button className="btn btn-ghost btn-sm" onClick={() => { setEditing(false); setDraft(me.username || ''); setErr(''); }}>انصراف</button>
                  <button className="btn btn-primary btn-sm" onClick={save} disabled={busy}>ذخیره</button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 z-10">
                <div className="text-xs text-[var(--ink-2)]">
                  نام کاربری: <b>{me.username || <span className="text-[var(--ink-3)]">تنظیم نشده</span>}</b>
                </div>
                <button className="btn btn-outline btn-sm w-full" onClick={() => setEditing(true)}>
                  ویرایش نام کاربری
                </button>
              </div>
            )}
          </div>
          <div className="border-t border-[var(--line)] mt-3 pt-3">
            <button className="btn btn-ghost btn-sm w-full" onClick={logout}>خروج</button>
          </div>
        </div>
      )}
    </div>
  );
}
