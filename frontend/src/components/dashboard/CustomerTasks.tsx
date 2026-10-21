'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useModalFocus } from '@/hooks/useModalFocus';
import { X } from 'lucide-react';
import { api } from '@/lib/api';
import { reportError } from '@/lib/toast';
import { formatMessageTime } from '@/lib/time';
import { PanelError } from './EmptyState';
import { taskCategoryFa } from './TasksPanel';

const STATUS_FA: Record<string, string> = { open: 'باز', closed: 'بسته' };

export function CustomerTasks({ customerId }: { customerId: string }) {
  const [tasks, setTasks] = useState<any[]>([]);
  const [state, setState] = useState('loading');
  const [showCreate, setShowCreate] = useState(false);

  const load = useCallback(() => {
    setState('loading');
    api(`/api/tasks?customerId=${customerId}`).then((r) => { setTasks(r.tasks); setState('ready'); }).catch((e) => { setState('error'); reportError('بارگذاری یادداشت‌های کاربر ناموفق بود', e); });
  }, [customerId]);
  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div className="flex justify-end mb-3">
        <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>+ یادداشت جدید</button>
      </div>
      {state === 'loading' ? <p role="status">در حال بارگذاری…</p> : state === 'error' ? <PanelError onRetry={load} /> : tasks.length === 0 ? (
        <p className="text-sm text-[var(--ink-3)]">یادداشتی برای این کاربر ثبت نشده است.</p>
      ) : (
        <div className="space-y-2">
          {tasks.map((t) => (
            <a key={t._id} href={`/dashboard?tab=internal_notes&taskId=${t._id}`}
              className="list-item block w-full">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-semibold">{t.title}</div>
                <span className="chip" style={{ fontSize: 10, padding: '2px 8px', color: t.status === 'closed' ? 'var(--ink-3)' : 'var(--status-active)' }}>
                  {STATUS_FA[t.status]}
                </span>
              </div>
              <div className="eyebrow mt-1 text-[var(--ink-3)]">
                {taskCategoryFa[t.category] || t.category} · {formatMessageTime(t.updatedAt)}
              </div>
            </a>
          ))}
        </div>
      )}
      {showCreate && (
        <CreateInline
          customerId={customerId}
          onClose={() => setShowCreate(false)}
          onCreated={() => { setShowCreate(false); load(); }}
        />
      )}
    </div>
  );
}

function CreateInline({
  customerId, onClose, onCreated,
}: { customerId: string; onClose: () => void; onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('general');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocus(true, dialogRef, onClose);

  async function submit() {
    if (!title.trim()) { setErr('عنوان الزامی است'); return; }
    setBusy(true); setErr('');
    try {
      await api('/api/tasks', { method: 'POST', json: { title, customerId, category, body } });
      onCreated();
    } catch (e: any) { setErr(e.message || 'خطا'); }
    finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4" onClick={onClose}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="customer-task-title" tabIndex={-1} className="sheet sheet-pad w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 id="customer-task-title" className="text-lg font-semibold">یادداشت جدید</h3>
          <button className="btn btn-ghost btn-sm btn-icon" onClick={onClose} aria-label="بستن"><X size={14} strokeWidth={1.8} /></button>
        </div>
        <div className="space-y-3">
          <label className="field"><span className="field-label">عنوان</span>
            <input className="field-input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field"><span className="field-label">دسته</span>
            <select className="field-input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {Object.entries(taskCategoryFa).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label className="field"><span className="field-label">شرح (اختیاری)</span>
            <textarea className="field-input" rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
          {err && <p className="text-sm text-[var(--danger)]">{err}</p>}
          <div className="flex gap-2 justify-end">
            <button className="btn btn-ghost btn-sm" onClick={onClose}>انصراف</button>
            <button className="btn btn-primary btn-sm" onClick={submit} disabled={busy}>ایجاد</button>
          </div>
        </div>
      </div>
    </div>
  );
}
