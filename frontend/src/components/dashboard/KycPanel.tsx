'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { confirmAction } from './ConfirmActionHost';
import { formatNumber } from '@/lib/format';
import { QueueWait } from './QueueWait';
import { api, fileUrl } from '@/lib/api';
import { formatMessageTime } from '@/lib/time';
import { reportError, toast } from '@/lib/toast';
import { ClientName } from './ClientName';
import { EmptyState, ListSkeleton, PanelError } from './EmptyState';
import { KycDocViewer, type KycField } from './KycDocViewer';
import { kycStatusColor } from './labels';

const DOCS = [
  { key: 'idCardFront', label: 'روی کارت ملی' },
  { key: 'idCardBack', label: 'پشت کارت ملی' },
  { key: 'selfieWithId', label: 'سلفی همراه کارت ملی' },
] as const;

// Shown to the client as the rejection reason; staff can edit after picking.
const REJECT_REASONS = ['تصویر واضح نیست', 'مشخصات با مدرک مطابقت ندارد', 'مدرک ناقص است', 'سلفی همراه کارت معتبر نیست'];

const docsOf = (k: any) => DOCS.filter((d) => k[d.key]).map((d) => ({ ...d, src: fileUrl(k[d.key]) }));

function declaredFields(k: any): KycField[] {
  const d = k.data || {};
  const u = k.user || {};
  const pick = (key: string) => d[key] ?? u[key];
  const name = [pick('firstName'), pick('lastName')].filter(Boolean).join(' ');
  const birth = pick('birthDate') ? String(pick('birthDate')).slice(0, 10) : '';
  const fields: KycField[] = [
    { label: 'نام و نام خانوادگی', value: name },
    { label: 'کد ملی', value: String(pick('nationalId') ?? ''), ltr: true },
    { label: 'تاریخ تولد', value: birth, ltr: true },
  ];
  if (k.flow === 'existing') fields.push({ label: 'اکانت', value: String(pick('rocoAccountNumber') ?? ''), ltr: true });
  else fields.push({ label: 'کشور', value: String(pick('country') ?? '') }, { label: 'آدرس', value: String(pick('address') ?? '') });
  return fields.map((f) => ({ ...f, value: f.value || '—' }));
}

export function KycPanel({
  openDrawer,
  jumpToId,
  clearJump,
}: {
  openDrawer: (id: string) => void;
  jumpToId?: string | null;
  clearJump?: () => void;
}) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState('pending');
  const [selected, setSelected] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  // `silent` refreshes in the background (socket pushes, post-review resync):
  // no skeleton, so the list doesn't vanish under the reviewer's cursor.
  const listRequest = useRef(0);
  const load = useCallback((silent = false) => {
    const request = ++listRequest.current;
    if (!silent) { setLoading(true); setLoadError(false); }
    api(`/api/kyc?status=${status}&page=${page}&limit=50`)
      .then((r) => { if (request !== listRequest.current) return; if (page > 1 && !r.items.length) { setPage(page - 1); return; } setItems(r.items); setLoadError(false); setTotal(r.total); })
      .catch((e) => {
        if (request !== listRequest.current) return;
        if (silent) reportError('به‌روزرسانی فهرست KYC ناموفق بود', e);
        else setLoadError(true);
      })
      .finally(() => { if (request === listRequest.current) setLoading(false); });
  }, [status, page]);
  useEffect(() => { load(); }, [status, load]);

  function select(k: any) { setSelected(k); setReason(''); setViewerIndex(null); }

  useEffect(() => {
    if (!jumpToId) return;
    const found = items.find((k) => k._id === jumpToId);
    if (found) { select(found); clearJump?.(); return; }
    api(`/api/kyc/${jumpToId}`).then((r) => {
      if (r.kyc) { select(r.kyc); setStatus(r.kyc.status); }
    }).catch((e) => reportError('باز کردن درخواست KYC ناموفق بود', e));
    clearJump?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpToId]);

  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (d === 'kyc' || d === 'all') load(true);
    };
    window.addEventListener('panel:refresh', h);
    return () => window.removeEventListener('panel:refresh', h);
  }, [load]);

  async function review(decision: 'approved' | 'rejected') {
    if (!selected || busy) return;
    const text = reason.trim();
    if (decision === 'rejected' && !text) return;
    if (await confirmAction({ title: decision === 'approved' ? 'تایید احراز هویت' : 'رد درخواست احراز هویت', description: decision === 'approved' ? 'مدارک و مشخصات این کاربر بررسی شده است و دسترسی او فعال می‌شود.' : `دلیل برای کاربر ارسال می‌شود: ${text}`, confirmLabel: 'ثبت تصمیم' }) === null) return;
    setBusy(true);
    try {
      await api(`/api/kyc/${selected._id}/review`, {
        method: 'POST',
        json: { decision, reason: decision === 'rejected' ? text : undefined },
      });
      toast.success(decision === 'approved' ? 'احراز هویت تایید شد' : 'درخواست رد شد و دلیل برای کاربر ارسال شد');
      // Advance to the neighbour so the reviewer never lands on an empty pane mid-queue.
      const at = items.findIndex((k) => k._id === selected._id);
      const rest = items.filter((k) => k._id !== selected._id);
      setItems(rest);
      setSelected(rest.length ? rest[Math.min(at, rest.length - 1)] : null);
      setReason('');
      load(true);
    } catch (e: any) {
      toast.error(e?.message || 'ثبت تصمیم ناموفق بود؛ دوباره تلاش کنید');
      // 409: someone else already reviewed it. Drop it from view and resync.
      if (e?.status === 409) { setSelected(null); load(true); }
    } finally {
      setBusy(false);
    }
  }

  const docs = selected ? docsOf(selected) : [];
  const fields = selected ? declaredFields(selected) : [];

  return (
    <div>
      <h1 className="text-2xl font-medium mb-6">درخواست‌های <span className="display-i">KYC</span></h1>
      <div className="flex gap-2 mb-6" role="group" aria-label="فیلتر وضعیت">
        {[{ v: 'pending', l: 'در انتظار' }, { v: 'approved', l: 'تایید‌شده' }, { v: 'rejected', l: 'رد‌شده' }].map((s) => (
          <button key={s.v} onClick={() => { setStatus(s.v); setPage(1); setSelected(null); }} aria-pressed={status === s.v} className={`chip ${status === s.v ? 'status-' + kycStatusColor[s.v] : ''}`}>{s.l}</button>
        ))}
      </div>
      <div className="grid md:grid-cols-12 gap-6">
        <div className="md:col-span-4 space-y-2">
          {loading && <ListSkeleton />}
          {!loading && loadError && <PanelError message="بارگذاری درخواست‌ها ناموفق بود." onRetry={() => load()} />}
          {!loading && !loadError && items.length === 0 && <EmptyState message="موردی نیست." />}
          {!loading && items.map((k) => (
            // The select button is stretched over the card; the name link sits above it,
            // so there is no button nested inside a button.
            <div key={k._id} data-active={selected?._id === k._id}
              className={`list-item relative w-full text-right status-accent-${kycStatusColor[k.status]}`}>
              <div className="relative z-10 inline-block"><ClientName user={k.user} openDrawer={openDrawer} /></div>
              <div className="eyebrow mt-1">{k.user?.mobile}</div>
              <div className="eyebrow mt-1 text-[var(--ink-3)]">{status === 'pending' ? <QueueWait since={k.createdAt} /> : formatMessageTime(k.createdAt)}</div>
              <button
                onClick={() => select(k)}
                aria-pressed={selected?._id === k._id}
                aria-label={`بررسی درخواست ${[k.user?.firstName, k.user?.lastName].filter(Boolean).join(' ')}`}
                className="absolute inset-0 rounded-[inherit]"
              />
            </div>
          ))}
          {total > 50 && <div className="flex items-center justify-between gap-2">
            <button className="btn btn-ghost btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}>قبلی</button>
            <span className="text-xs">{formatNumber(page)} / {formatNumber(Math.ceil(total / 50))}</span>
            <button className="btn btn-ghost btn-sm" disabled={page * 50 >= total} onClick={() => setPage(page + 1)}>بعدی</button>
          </div>}
        </div>
        <div className="md:col-span-8">
          <div className="sheet sheet-pad min-h-[400px]">
            {!selected ? (
              <p className="text-sm text-[var(--ink-3)]" role="status">
                {!loading && !loadError && status === 'pending' && total === 0 ? 'همهٔ درخواست‌ها بررسی شده‌اند.' : 'یک درخواست را برای بررسی انتخاب کنید.'}
              </p>
            ) : (
              <div>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <ClientName user={selected.user} openDrawer={openDrawer} />
                    <p className="text-sm text-[var(--ink-2)] mono mt-2">{selected.user?.mobile} · {selected.user?.email}</p>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-4 border-t border-[var(--line)] pt-4 mb-4 text-sm">
                  {fields.map((f, i) => (
                    <div key={f.label} className={i === fields.length - 1 && f.label === 'آدرس' ? 'col-span-2' : ''}>
                      <dt className="eyebrow mb-1">{f.label}</dt>
                      <dd dir={f.ltr ? 'ltr' : undefined} className={f.ltr ? 'mono text-right' : ''}>{f.value}</dd>
                    </div>
                  ))}
                </dl>
                {docs.length ? (
                  <div className="grid grid-cols-3 gap-2 mb-6">
                    {docs.map((d, i) => (
                      <button key={d.key} onClick={() => setViewerIndex(i)} aria-label={`مشاهدهٔ ${d.label}`}
                        className="rounded border border-[var(--line)] bg-[var(--surface-2)] p-1 text-xs text-[var(--ink-2)] text-center">
                        <img src={d.src} alt="" loading="lazy" className="w-full h-36 object-contain" />
                        <span className="block mt-1">{d.label}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--ink-3)] mb-6">مدرکی ثبت نشده.</p>
                )}
                {selected.status === 'pending' ? (
                  <div className="border-t border-[var(--line)] pt-4 space-y-4">
                    <label className="field">
                      <span className="field-label">دلیل رد (برای رد درخواست الزامی است و به کاربر نمایش داده می‌شود)</span>
                      <input className="field-input" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
                    </label>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="دلیل‌های پرکاربرد">
                      {REJECT_REASONS.map((r) => (
                        <button key={r} type="button" onClick={() => setReason(r)} aria-pressed={reason === r}
                          className={`rounded-full border px-3 min-h-[44px] text-xs ${reason === r ? 'border-[var(--accent)] text-[var(--ink)]' : 'border-[var(--line-strong)] text-[var(--ink-2)]'}`}>
                          {r}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-4 border-t border-[var(--line)]">
                      <button className="btn btn-primary min-w-[10rem]" disabled={busy} onClick={() => review('approved')}>
                        {busy ? 'در حال ثبت…' : 'تایید احراز هویت'}
                      </button>
                      <button className="btn btn-outline border-[var(--danger)] text-[var(--danger)]" disabled={busy || !reason.trim()} onClick={() => review('rejected')}>
                        رد درخواست
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="border-t border-[var(--line)] pt-4 text-sm">
                    وضعیت: <b>{selected.status === 'approved' ? 'تایید‌شده' : 'رد‌شده'}</b>
                    {selected.rejectionReason && <div className="mt-1">دلیل: {selected.rejectionReason}</div>}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      {viewerIndex !== null && docs.length > 0 && (
        <KycDocViewer docs={docs} fields={fields} startIndex={viewerIndex} onClose={() => setViewerIndex(null)} />
      )}
    </div>
  );
}
