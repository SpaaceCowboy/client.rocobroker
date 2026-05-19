'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, fileUrl } from '@/lib/api';
import { formatMessageTime } from '@/lib/time';
import { ClientName } from './ClientName';
import { EmptyState, ListSkeleton } from './EmptyState';
import { kycStatusColor } from './labels';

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
  const [status, setStatus] = useState('pending');
  const [selected, setSelected] = useState<any>(null);
  const [reason, setReason] = useState('');
  const load = useCallback(() => {
    setLoading(true);
    api(`/api/kyc?status=${status}`)
      .then((r) => setItems(r.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [status]);
  useEffect(() => { load(); setSelected(null); }, [status, load]);

  useEffect(() => {
    if (!jumpToId) return;
    const found = items.find((k) => k._id === jumpToId);
    if (found) { setSelected(found); clearJump?.(); return; }
    api(`/api/kyc/${jumpToId}`).then((r) => {
      if (r.kyc) { setSelected(r.kyc); setStatus(r.kyc.status); }
    }).catch(() => {});
    clearJump?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpToId]);

  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (d === 'kyc' || d === 'all') load();
    };
    window.addEventListener('panel:refresh', h);
    return () => window.removeEventListener('panel:refresh', h);
  }, [load]);

  async function review(decision: 'approved' | 'rejected') {
    if (!selected) return;
    await api(`/api/kyc/${selected._id}/review`, { method: 'POST', json: { decision, reason } });
    setSelected(null); setReason(''); load();
  }

  return (
    <div>
      <h1 className="text-2xl font-medium mb-6">درخواست‌های <span className="display-i">KYC</span></h1>
      <div className="flex gap-2 mb-6">
        {[{ v: 'pending', l: 'در انتظار' }, { v: 'approved', l: 'تایید‌شده' }, { v: 'rejected', l: 'رد‌شده' }].map((s) => (
          <button key={s.v} onClick={() => setStatus(s.v)} className={`chip ${status === s.v ? 'status-' + kycStatusColor[s.v] : ''}`}>{s.l}</button>
        ))}
      </div>
      <div className="grid md:grid-cols-12 gap-6">
        <div className="md:col-span-4 space-y-2">
          {loading && <ListSkeleton />}
          {!loading && items.length === 0 && <EmptyState message="موردی نیست." />}
          {!loading && items.map((k) => (
            <button key={k._id} onClick={() => setSelected(k)} data-active={selected?._id === k._id}
              className={`list-item w-full text-right status-accent-${kycStatusColor[k.status]}`}>
              <ClientName user={k.user} openDrawer={openDrawer} />
              <div className="eyebrow mt-1">{k.user?.mobile}</div>
              <div className="eyebrow mt-1 text-[var(--ink-3)]">{formatMessageTime(k.createdAt)}</div>
            </button>
          ))}
        </div>
        <div className="md:col-span-8">
          <div className="sheet sheet-pad min-h-[400px]">
            {!selected ? <p className="text-sm text-[var(--ink-3)]">انتخاب کنید.</p> : (
              <div>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <ClientName user={selected.user} openDrawer={openDrawer} />
                    <p className="text-sm text-[var(--ink-2)] mono mt-2">{selected.user?.mobile} · {selected.user?.email}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 border-t border-[var(--line)] pt-4 mb-4 text-sm">
                  <div><div className="eyebrow mb-1">کد ملی</div><div>{selected.user?.nationalId || '—'}</div></div>
                  {selected.flow === 'existing'
                    ? <div><div className="eyebrow mb-1">اکانت</div><div>{selected.user?.rocoAccountNumber || '—'}</div></div>
                    : <><div><div className="eyebrow mb-1">کشور</div><div>{selected.user?.country || '—'}</div></div>
                        <div className="col-span-2"><div className="eyebrow mb-1">آدرس</div><div>{selected.user?.address || '—'}</div></div></>}
                </div>
                <div className="grid grid-cols-3 gap-2 mb-6">
                  {(['idCardFront', 'idCardBack', 'selfieWithId'] as const).map((k) => selected[k] && (
                    <a key={k} href={fileUrl(selected[k])} target="_blank" rel="noreferrer">
                      <img src={fileUrl(selected[k])} alt={k} className="w-full h-28 object-cover rounded border border-[var(--line)]" />
                    </a>
                  ))}
                </div>
                {selected.status === 'pending' ? (
                  <div className="border-t border-[var(--line)] pt-4 space-y-3">
                    <input className="field-input" placeholder="دلیل رد (اختیاری)" value={reason} onChange={(e) => setReason(e.target.value)} />
                    <div className="flex gap-3">
                      <button className="btn btn-primary flex-1" onClick={() => review('approved')}>تایید</button>
                      <button className="btn btn-outline flex-1" onClick={() => review('rejected')}>رد</button>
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
    </div>
  );
}
