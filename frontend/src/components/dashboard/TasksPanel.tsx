'use client';
import { confirmAction } from '@/components/dashboard/ConfirmActionHost';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { Pencil, Share2, Trash2, X } from 'lucide-react';
import { api, API, getToken, handleAuthInvalidate } from '@/lib/api';
import { formatMessageTime } from '@/lib/time';
import { ConversationComposer, ConversationMessage, ConversationTools } from './Conversation';
import { formatNumber } from '@/lib/format';
import { ClientName } from './ClientName';
import { reportError, toast } from '@/lib/toast';
import { EmptyState, ListSkeleton, PanelError } from './EmptyState';
import { displayName } from '@/lib/staff';
import { STAFF_CHAT_AVAILABLE, shareToStaffChat } from '@/lib/staffChatShare';
import { useSearchParams } from 'next/navigation';
import { useModalFocus } from '@/hooks/useModalFocus';

export const taskCategoryFa: Record<string, string> = {
  kyc: 'احراز هویت',
  ticket: 'تیکت',
  chat: 'چت',
  social_trading: 'سوشال تریدینگ',
  general: 'عمومی',
};
const STATUS_FA: Record<string, string> = { open: 'باز', closed: 'بسته' };

const userName = displayName;

export function TasksPanel({
  me,
  openDrawer,
  initialCustomerId,
  clearInitialCustomer,
}: {
  me: any;
  openDrawer: (id: string) => void;
  initialCustomerId?: string | null;
  clearInitialCustomer?: () => void;
}) {
  const searchParams = useSearchParams();
  const taskId = searchParams.get('taskId');
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'open' | 'closed' | 'all'>('open');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [selected, setSelected] = useState<any>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createPrefillCustomerId, setCreatePrefillCustomerId] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);

  // `silent` refreshes in the background (socket pushes): no skeleton flash.
  const load = useCallback((silent = false) => {
    const params = new URLSearchParams();
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (categoryFilter) params.set('category', categoryFilter);
    if (searchDebounced) params.set('q', searchDebounced);
    if (!silent) { setLoading(true); setLoadError(false); }
    api(`/api/tasks?${params}`)
      .then((r) => setTasks(r.tasks))
      .catch((e) => {
        if (silent) reportError('به‌روزرسانی یادداشت‌ها ناموفق بود', e);
        else setLoadError(true);
      })
      .finally(() => setLoading(false));
  }, [statusFilter, categoryFilter, searchDebounced]);

  useEffect(() => { const t = setTimeout(() => setSearchDebounced(search.trim()), 300); return () => clearTimeout(t); }, [search]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!taskId) return;
    let live = true;
    api(`/api/tasks/${taskId}`).then(r => { if (live) { setSelected(r.task); setStatusFilter(r.task.status); } })
      .catch(e => reportError('باز کردن یادداشت ناموفق بود', e));
    return () => { live = false; };
  }, [taskId]);

  // Open-create hook from CustomerDrawer / profile page
  useEffect(() => {
    if (initialCustomerId) {
      setCreatePrefillCustomerId(initialCustomerId);
      setShowCreate(true);
      clearInitialCustomer?.();
    }
  }, [initialCustomerId, clearInitialCustomer]);

  useEffect(() => {
    const token = getToken(); if (!token) return;
    const s = io(API, { auth: { token } }); socketRef.current = s;
    s.on('auth:invalidate', handleAuthInvalidate);
    s.on('tasks:update', ({ taskId, kind }) => {
      load(true);
      // Refresh the open task if it's the one that changed
      if (selected && taskId === selected._id) {
        if (kind === 'deleted') setSelected(null);
        else api(`/api/tasks/${taskId}`).then((r) => setSelected(r.task)).catch((e) => reportError('به‌روزرسانی یادداشت باز ناموفق بود', e));
      }
      // Bump tab badge
      window.dispatchEvent(new Event('tasks:badge-refresh'));
    });
    return () => { s.disconnect(); };
  }, [selected?._id, load]);

  function openTask(t: any) {
    api(`/api/tasks/${t._id}`).then((r) => {
      setSelected(r.task);
      // Optimistically clear the unread badge locally
      setTasks((prev) => prev.map((x) => x._id === t._id ? { ...x, unread: false } : x));
      window.dispatchEvent(new Event('tasks:badge-refresh'));
    }).catch((e) => toast.error(e?.message || 'باز کردن یادداشت ناموفق بود'));
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-medium"><span className="display-i">یادداشت‌های</span> داخلی</h1>
        <button className="btn btn-primary btn-sm" onClick={() => { setCreatePrefillCustomerId(null); setShowCreate(true); }}>
          + یادداشت جدید
        </button>
      </div>

      <div className="flex gap-2 mb-3 flex-wrap">
        {([['open', 'باز'], ['closed', 'بسته'], ['all', 'همه']] as const).map(([v, l]) => (
          <button key={v} onClick={() => setStatusFilter(v)} aria-pressed={statusFilter === v} className={`chip ${statusFilter === v ? 'status-active' : ''}`}>{l}</button>
        ))}
      </div>
      <div className="flex gap-2 mb-3 flex-wrap">
        <button onClick={() => setCategoryFilter('')} aria-pressed={!categoryFilter} className={`chip ${!categoryFilter ? 'status-active' : ''}`}>همه دسته‌ها</button>
        {Object.entries(taskCategoryFa).map(([k, l]) => (
          <button key={k} onClick={() => setCategoryFilter(k)} aria-pressed={categoryFilter === k} className={`chip ${categoryFilter === k ? 'status-active' : ''}`}>{l}</button>
        ))}
      </div>
      <div className="mb-6">
        <input
          type="search"
          className="field-input w-full md:max-w-sm"
          placeholder="جستجو در عنوان یا متن…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid md:grid-cols-12 gap-6">
        <div className="md:col-span-5 space-y-2">
          {loading && <ListSkeleton />}
          {!loading && loadError && <PanelError message="بارگذاری یادداشت‌ها ناموفق بود." onRetry={() => load()} />}
          {!loading && !loadError && tasks.length === 0 && <EmptyState message="یادداشتی نیست." />}
          {!loading && tasks.map((t) => (
            <button key={t._id} onClick={() => openTask(t)} data-active={selected?._id === t._id}
              className="list-item w-full text-right">
              <div className="flex items-center justify-between gap-2">
                <div className={`text-sm ${t.unread ? 'font-bold' : 'font-semibold'}`}>{t.title}</div>
                {t.unread && <span title="بروزرسانی جدید" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--status-pending)', display: 'inline-block', flexShrink: 0 }} />}
              </div>
              <div className="mt-1 text-xs text-[var(--ink-2)]">
                {userName(t.customer)} · {taskCategoryFa[t.category] || t.category} · <span style={{ color: t.status === 'closed' ? 'var(--ink-3)' : 'var(--status-active)' }}>{STATUS_FA[t.status]}</span>
                {t.assignedTo && <> · <span className="text-[var(--accent-ink)]">→ {userName(t.assignedTo)}</span></>}
              </div>
              <div className="eyebrow mt-1 text-[var(--ink-3)]">{formatMessageTime(t.updatedAt)}</div>
            </button>
          ))}
        </div>
        <div className="md:col-span-7">
          <div className="sheet conversation-pane" aria-label="گفتگوی یادداشت داخلی">
            {!selected ? <p className="conversation-empty">یک یادداشت را برای مشاهدهٔ جزئیات انتخاب کنید.</p> : (
              <TaskDetail
                me={me}
                task={selected}
                onClose={() => setSelected(null)}
                onChange={(t) => { setSelected(t); load(); }}
                onDeleted={() => { setSelected(null); load(); }}
                openDrawer={openDrawer}
              />
            )}
          </div>
        </div>
      </div>

      {showCreate && (
        <CreateTaskModal
          prefillCustomerId={createPrefillCustomerId}
          onClose={() => setShowCreate(false)}
          onCreated={(t) => { setShowCreate(false); setSelected(t); load(); }}
        />
      )}
    </div>
  );
}

function TaskDetail({
  me,
  task,
  onClose,
  onChange,
  onDeleted,
  openDrawer,
}: {
  me: any;
  task: any;
  onClose: () => void;
  onChange: (t: any) => void;
  onDeleted: () => void;
  openDrawer: (id: string) => void;
}) {
  const [bodyDraft, setBodyDraft] = useState(task.body || '');
  const [editingBody, setEditingBody] = useState(false);
  const [titleDraft, setTitleDraft] = useState(task.title);
  const [editingTitle, setEditingTitle] = useState(false);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [agents, setAgents] = useState<any[]>([]);
  const [revisions, setRevisions] = useState<any[] | null>(null);
  const [showRevisions, setShowRevisions] = useState(false);

  useEffect(() => {
    api('/api/chat/agents').then((r) => setAgents(r.agents || [])).catch((e) => reportError('بارگذاری فهرست کارشناسان ناموفق بود', e));
  }, []);

  // Reset drafts whenever a different task is loaded
  useEffect(() => {
    setBodyDraft(task.body || '');
    setEditingBody(false);
    setTitleDraft(task.title);
    setEditingTitle(false);
    setRevisions(null);
    setShowRevisions(false);
  }, [task._id, task.title, task.body]);

  async function toggleRevisions() {
    if (showRevisions) { setShowRevisions(false); return; }
    if (!revisions) {
      try { const r = await api(`/api/tasks/${task._id}/revisions`); setRevisions(r.revisions || []); }
      catch (e: any) { toast.error(e.message || 'بارگذاری تاریخچه ناموفق بود'); return; }
    }
    setShowRevisions(true);
  }

  async function patch(payload: any) {
    setBusy(true);
    try {
      const r = await api(`/api/tasks/${task._id}`, { method: 'PATCH', json: payload });
      onChange(r.task);
      return true;
    } catch (e: any) { toast.error(e.message || 'ذخیره یادداشت ناموفق بود'); return false; } finally { setBusy(false); }
  }
  async function saveBody() { if (await patch({ body: bodyDraft })) setEditingBody(false); }
  async function saveTitle() {
    if (!titleDraft.trim() || titleDraft === task.title) { setEditingTitle(false); return; }
    if (await patch({ title: titleDraft })) setEditingTitle(false);
  }
  async function setStatus(status: string) { await patch({ status }); }
  async function setCategory(category: string) { await patch({ category }); }
  async function setAssignee(assignedToId: string) { await patch({ assignedToId: assignedToId || null }); }
  async function sendComment() {
    if (!comment.trim()) return;
    setBusy(true);
    try {
      await api(`/api/tasks/${task._id}/comments`, { method: 'POST', json: { body: comment } });
      const r = await api(`/api/tasks/${task._id}`);
      onChange(r.task);
      setComment('');
    } catch (e: any) { toast.error(e.message || 'ثبت نظر ناموفق بود'); } finally { setBusy(false); }
  }
  async function remove() {
    if (await confirmAction({ description: 'این یادداشت حذف شود؟', destructive: true, confirmLabel: 'تایید و حذف' }) === null) return;
    try { await api(`/api/tasks/${task._id}`, { method: 'DELETE' }); onDeleted(); toast.success('یادداشت حذف شد'); }
    catch (e: any) { toast.error(e.message || 'حذف یادداشت ناموفق بود'); }
  }

  return <>
    <header className="conversation-header">
      <div className="conversation-identity">
        {editingTitle ? <div className="flex gap-2">
          <input className="field-input min-w-0 flex-1" aria-label="عنوان یادداشت" value={titleDraft} onChange={e => setTitleDraft(e.target.value)} autoFocus
            onKeyDown={e => { if (e.key === 'Enter') saveTitle(); if (e.key === 'Escape') { setTitleDraft(task.title); setEditingTitle(false); } }} />
          <button className="btn btn-primary btn-sm" onClick={saveTitle} disabled={busy}>ذخیره</button>
          <button className="btn btn-ghost btn-sm" onClick={() => { setTitleDraft(task.title); setEditingTitle(false); }}>انصراف</button>
        </div> : <h2 className="conversation-title"><button className="conversation-title-button" onClick={() => setEditingTitle(true)} aria-label={`${task.title}؛ ویرایش عنوان`}>{task.title}</button></h2>}
        <div className="conversation-meta">
          <ClientName user={task.customer} openDrawer={openDrawer} />
          <span className="conversation-state" style={{ color: task.status === 'closed' ? 'var(--ink-3)' : 'var(--status-active)' }}>{STATUS_FA[task.status]}</span>
          <span>{taskCategoryFa[task.category] || task.category}</span>
          {task.assignedTo && <span>کارشناس: {userName(task.assignedTo)}</span>}
        </div>
      </div>
      <div className="conversation-actions">
        {STAFF_CHAT_AVAILABLE && <button type="button" className="btn btn-ghost btn-sm" onClick={() => shareToStaffChat({ type: 'task', id: task._id, label: `یادداشت: ${task.title}` })}><Share2 size={15} />اشتراک</button>}
        <button className="btn btn-ghost btn-sm btn-icon" onClick={onClose} disabled={busy} aria-label="بستن یادداشت"><X size={17} strokeWidth={1.8} /></button>
      </div>
    </header>
    <ConversationTools label="جزئیات و مدیریت یادداشت">
      <label className="field"><span className="field-label">دستهٔ یادداشت</span>
        <select className="field-input" value={task.category} onChange={e => setCategory(e.target.value)} disabled={busy}>
          {Object.entries(taskCategoryFa).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label className="field"><span className="field-label">وضعیت</span>
        <select className="field-input" value={task.status} onChange={e => setStatus(e.target.value)} disabled={busy}><option value="open">باز</option><option value="closed">بسته</option></select>
      </label>
      <label className="field"><span className="field-label">کارشناس مسئول</span>
        <select className="field-input" value={task.assignedTo?._id || ''} onChange={e => setAssignee(e.target.value)} disabled={busy}>
          <option value="">بدون واگذاری</option>{agents.map(a => <option key={a._id} value={a._id}>{userName(a)}</option>)}
        </select>
      </label>
      {me.role === 'admin' && <button className="btn btn-ghost btn-sm text-[var(--danger)]" onClick={remove} disabled={busy}><Trash2 size={15} strokeWidth={1.8} />حذف یادداشت</button>}
    </ConversationTools>
    <div className="conversation-scroll">
      <section className="conversation-description" aria-label="شرح یادداشت">
        <div className="conversation-section-heading">
          <h3>شرح یادداشت</h3>
          {!editingBody && <button className="btn btn-ghost btn-sm" onClick={() => setEditingBody(true)}><Pencil size={14} strokeWidth={1.8} />ویرایش شرح</button>}
        </div>
        {editingBody ? <div className="space-y-2">
          <textarea className="field-input w-full" aria-label="شرح یادداشت" rows={5} value={bodyDraft} onChange={e => setBodyDraft(e.target.value)} />
          <div className="flex gap-2"><button className="btn btn-primary btn-sm" onClick={saveBody} disabled={busy}>ذخیره</button><button className="btn btn-ghost btn-sm" onClick={() => { setBodyDraft(task.body || ''); setEditingBody(false); }}>انصراف</button></div>
        </div> : <p className="conversation-prose" dir="auto">{task.body || 'شرحی برای این یادداشت ثبت نشده است.'}</p>}
        <div className="flex flex-wrap items-center justify-between gap-x-4 mt-2">
          <p className="conversation-footnote">{task.bodyEditedBy && task.bodyEditedAt ? <>ویرایش توسط {userName(task.bodyEditedBy)} · {formatMessageTime(task.bodyEditedAt)}</> : <>ایجاد توسط {userName(task.createdBy)} · {formatMessageTime(task.createdAt)}</>}</p>
          <button className="btn btn-ghost btn-sm" onClick={toggleRevisions} aria-expanded={showRevisions}>{showRevisions ? 'بستن تاریخچه' : 'تاریخچهٔ ویرایش'}</button>
        </div>
        {showRevisions && revisions && <div className="space-y-4 mt-4 border-t border-[var(--line)] pt-4">
          {revisions.length === 0 ? <p className="text-xs text-[var(--ink-3)]">نسخهٔ قبلی‌ای ثبت نشده است.</p> : revisions.map(r => <article key={r._id}><p className="conversation-footnote">{r.editedBy ? userName(r.editedBy) : '—'}{r.editedAt && <> · {formatMessageTime(r.editedAt)}</>}</p><p className="conversation-prose" dir="auto">{r.body || '—'}</p></article>)}
        </div>}
      </section>
      <section aria-label="گفتگوی داخلی">
        <div className="conversation-section-heading"><h3>گفتگو <span className="text-[var(--ink-3)]">({formatNumber(task.comments?.length || 0)})</span></h3></div>
        <div className="conversation-thread" role="log" aria-label="نظرهای یادداشت" aria-live="polite" aria-relevant="additions text">
          {!task.comments?.length && <p className="text-sm text-[var(--ink-3)] py-3">گفتگو را با نوشتن نخستین نظر آغاز کنید.</p>}
          {(task.comments || []).map((c: any) => <ConversationMessage key={c._id} sender={userName(c.author)} time={c.createdAt} outgoing={(c.author?._id || c.author?.id) === (me._id || me.id)}>{c.body}</ConversationMessage>)}
        </div>
      </section>
    </div>
    <ConversationComposer value={comment} onChange={setComment} onSend={sendComment} busy={busy} label="متن نظر داخلی" placeholder="نظر خود را بنویسید…" />
  </>;
}

function CreateTaskModal({
  prefillCustomerId,
  onClose,
  onCreated,
}: {
  prefillCustomerId: string | null;
  onClose: () => void;
  onCreated: (t: any) => void;
}) {
  const [title, setTitle] = useState('');
  const [customerId, setCustomerId] = useState<string>(prefillCustomerId || '');
  const [customerLabel, setCustomerLabel] = useState<string>('');
  const [category, setCategory] = useState('general');
  const [body, setBody] = useState('');
  const [assignedToId, setAssignedToId] = useState<string>('');
  const [agents, setAgents] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocus(true, dialogRef, onClose);

  useEffect(() => {
    api('/api/chat/agents').then((r) => setAgents(r.agents || [])).catch((e) => reportError('بارگذاری فهرست کارشناسان ناموفق بود', e));
  }, []);

  useEffect(() => {
    if (prefillCustomerId) {
      api(`/api/users/${prefillCustomerId}`).then((r) => {
        setCustomerLabel(userName(r.user));
      }).catch((e) => reportError('بارگذاری نام کاربر ناموفق بود', e));
    }
  }, [prefillCustomerId]);

  useEffect(() => {
    if (!search.trim() || customerId) { setResults([]); return; }
    const t = setTimeout(() => {
      api(`/api/stats/clients?search=${encodeURIComponent(search)}&limit=8`)
        .then((r) => setResults(r.clients || []))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [search, customerId]);

  async function submit() {
    setErr('');
    if (!title.trim() || !customerId) { setErr('عنوان و مشتری الزامی است'); return; }
    setBusy(true);
    try {
      const r = await api('/api/tasks', { method: 'POST', json: { title, customerId, category, body, assignedToId: assignedToId || null } });
      onCreated(r.task);
    } catch (e: any) { setErr(e.message || 'خطا'); }
    finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4" onClick={onClose}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="create-task-title" tabIndex={-1} className="sheet sheet-pad w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 id="create-task-title" className="text-lg font-semibold">یادداشت جدید</h3>
          <button className="btn btn-ghost btn-sm btn-icon" onClick={onClose} aria-label="بستن"><X size={14} strokeWidth={1.8} /></button>
        </div>
        <div className="space-y-3">
          <label className="field"><span className="field-label">عنوان</span>
            <input className="field-input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>

          <div className="field"><span className="field-label">مشتری</span>
            {customerId ? (
              <div className="flex items-center gap-2 bg-[var(--surface-2)] rounded p-2">
                <span className="text-sm flex-1">{customerLabel || customerId}</span>
                <button className="btn btn-ghost btn-sm" onClick={() => { setCustomerId(''); setCustomerLabel(''); }}>تغییر</button>
              </div>
            ) : (
              <>
                <input className="field-input" placeholder="جستجو با نام، ایمیل، موبایل…" value={search} onChange={(e) => setSearch(e.target.value)} />
                {results.length > 0 && (
                  <div className="mt-2 border border-[var(--line)] rounded max-h-48 overflow-y-auto">
                    {results.map((u) => (
                      <button key={u._id} onClick={() => { setCustomerId(u._id); setCustomerLabel(userName(u)); setSearch(''); setResults([]); }}
                        className="w-full text-right p-2 hover:bg-[var(--surface-2)] border-b border-[var(--line)] last:border-b-0">
                        <div className="text-sm font-medium">{userName(u)}</div>
                        <div className="eyebrow text-[var(--ink-3)]">{u.email || u.mobile}</div>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <label className="field"><span className="field-label">دسته</span>
            <select className="field-input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {Object.entries(taskCategoryFa).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>

          <label className="field"><span className="field-label">واگذاری به (اختیاری)</span>
            <select className="field-input" value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)}>
              <option value="">— بدون واگذاری —</option>
              {agents.map((a) => (
                <option key={a._id} value={a._id}>{userName(a)}</option>
              ))}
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
