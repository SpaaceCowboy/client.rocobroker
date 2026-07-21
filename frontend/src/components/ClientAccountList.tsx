'use client';
import { useEffect, useState } from 'react';
import { Share2 } from 'lucide-react';

type ClientAccount = {
  id?: string;
  _id?: string;
  accountType: string;
  status?: string;
  source?: string;
  requestTicketId?: string;
};

const statusFa: Record<string, string> = {
  active: 'فعال',
  pending: 'در انتظار',
  rejected: 'ردشده',
  disabled: 'غیرفعال',
  suspended: 'معلق',
  closed: 'بسته',
};

const statusColor: Record<string, string> = {
  active: 'text-[var(--status-done)]',
  pending: 'text-[var(--status-elevated)]',
  rejected: 'text-[var(--status-denied)]',
  disabled: 'text-[var(--ink-3)]',
};

export function ClientAccountList({
  accounts,
  onStatusChange,
  onShareAccount,
  compact = false,
}: {
  accounts: ClientAccount[];
  onStatusChange?: (accountId: string, status: 'pending' | 'active' | 'rejected' | 'disabled') => Promise<void>;
  onShareAccount?: (account: ClientAccount) => void;
  compact?: boolean;
}) {
  if (accounts.length === 0) {
    return (
      <p className="text-sm text-[var(--ink-3)] leading-7">
        هنوز حسابی از پلتفرم اصلی برای این کاربر ثبت نشده است.
      </p>
    );
  }

  return (
    <div className={compact ? 'grid grid-cols-1 gap-3' : 'grid sm:grid-cols-2 lg:grid-cols-3 gap-3'}>
      {accounts.map((account) => (
        <div
          key={account.id || account._id || account.accountType}
          className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-4"
        >
          <div className="flex items-start justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <div className="eyebrow text-[var(--ink-3)] mb-2">نوع حساب</div>
              <div className="font-semibold text-sm break-all" dir="ltr">{account.accountType}</div>
            </div>
            <span className={`eyebrow shrink-0 whitespace-nowrap ${statusColor[account.status || 'active'] || 'text-[var(--ink-3)]'}`}>
              {statusFa[account.status || 'active'] || account.status}
            </span>
          </div>
          {account.source === 'portal_request' && (
            <div className="mt-4 pt-3 border-t border-[var(--line)]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs text-[var(--ink-3)]">درخواست پرتال</span>
                {onStatusChange && account.requestTicketId && (
                  <a
                    href={`/dashboard?tab=tickets&ticketId=${account.requestTicketId}`}
                    className="link text-xs"
                  >
                    مشاهده تیکت
                  </a>
                )}
              </div>
              {onShareAccount && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm inline-flex items-center gap-1.5 mb-3"
                  onClick={() => onShareAccount(account)}
                >
                  <Share2 size={13} strokeWidth={1.8} /> اشتراک درخواست
                </button>
              )}
              {onStatusChange && (
                <AccountStatusActions account={account} onStatusChange={onStatusChange} />
              )}
            </div>
          )}
          {account.source !== 'portal_request' && onStatusChange && (
            <div className="mt-4 pt-3 border-t border-[var(--line)]">
              <ImportedAccountActions account={account} onStatusChange={onStatusChange} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function AccountStatusActions({
  account,
  onStatusChange,
}: {
  account: ClientAccount;
  onStatusChange: (accountId: string, status: 'pending' | 'active' | 'rejected' | 'disabled') => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingStatus, setPendingStatus] = useState<'pending' | 'active' | 'rejected' | null>(null);
  const id = account.id || account._id || '';

  async function change(status: 'pending' | 'active' | 'rejected') {
    setBusy(true);
    setError('');
    try {
      await onStatusChange(id, status);
      setPendingStatus(null);
    }
    catch (requestError: any) { setError(requestError.message || 'خطا در تغییر وضعیت حساب'); }
    finally { setBusy(false); }
  }

  return (
    <div>
      {error && <div className="text-xs text-[var(--status-denied)] mb-2" role="alert">{error}</div>}
      <div className="flex flex-wrap gap-2">
      {account.status !== 'active' && (
        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => setPendingStatus('active')}>
          تایید
        </button>
      )}
      {account.status !== 'rejected' && (
        <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => setPendingStatus('rejected')}>
          رد
        </button>
      )}
      {account.status !== 'pending' && (
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setPendingStatus('pending')}>
          بازگشت به انتظار
        </button>
      )}
      </div>
      {pendingStatus && (
        <AccountConfirmationToast
          accountType={account.accountType}
          action={pendingStatus === 'active' ? 'تایید درخواست' : pendingStatus === 'rejected' ? 'رد درخواست' : 'بازگشت به انتظار'}
          tone={pendingStatus === 'rejected' ? 'danger' : 'default'}
          busy={busy}
          error={error}
          onCancel={() => setPendingStatus(null)}
          onConfirm={() => change(pendingStatus)}
        />
      )}
    </div>
  );
}

function ImportedAccountActions({
  account,
  onStatusChange,
}: {
  account: ClientAccount;
  onStatusChange: (accountId: string, status: 'pending' | 'active' | 'rejected' | 'disabled') => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const id = account.id || account._id || '';
  const disabling = account.status !== 'disabled';

  async function change() {
    const nextStatus = disabling ? 'disabled' : 'active';
    setBusy(true);
    setError('');
    try {
      await onStatusChange(id, nextStatus);
      setConfirming(false);
    }
    catch (requestError: any) { setError(requestError.message || 'خطا در تغییر وضعیت حساب'); }
    finally { setBusy(false); }
  }

  return (
    <div>
      {error && <div className="text-xs text-[var(--status-denied)] mb-2" role="alert">{error}</div>}
      <button
        type="button"
        className={disabling ? 'btn btn-outline btn-sm' : 'btn btn-primary btn-sm'}
        disabled={busy}
        onClick={() => setConfirming(true)}
      >
        {busy ? 'در حال ثبت…' : disabling ? 'غیرفعال‌کردن حساب' : 'فعال‌کردن مجدد'}
      </button>
      {confirming && (
        <AccountConfirmationToast
          accountType={account.accountType}
          action={disabling ? 'غیرفعال‌کردن حساب' : 'فعال‌کردن مجدد'}
          tone={disabling ? 'danger' : 'default'}
          busy={busy}
          error={error}
          onCancel={() => setConfirming(false)}
          onConfirm={change}
        />
      )}
    </div>
  );
}

function AccountConfirmationToast({
  accountType,
  action,
  tone,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  accountType: string;
  action: string;
  tone: 'default' | 'danger';
  busy: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) onCancel();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onCancel]);

  return (
    <div
      className="fixed z-[70] bottom-4 left-4 right-4 sm:left-1/2 sm:right-auto sm:w-[440px] sm:-translate-x-1/2 sheet p-4 shadow-2xl"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="account-confirmation-title"
      aria-describedby="account-confirmation-description"
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-1 h-2.5 w-2.5 rounded-full shrink-0 ${tone === 'danger' ? 'bg-[var(--status-denied)]' : 'bg-[var(--accent)]'}`}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <div id="account-confirmation-title" className="font-semibold text-sm">تایید تغییر وضعیت حساب</div>
          <p id="account-confirmation-description" className="text-sm text-[var(--ink-2)] leading-7 mt-1">
            آیا از «{action}» برای حساب <b dir="ltr" className="break-all">{accountType}</b> مطمئن هستید؟
          </p>
          {error && <div className="text-xs text-[var(--status-denied)] mt-2" role="alert">{error}</div>}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 mt-4">
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={onCancel}>
              انصراف
            </button>
            <button
              type="button"
              className={tone === 'danger' ? 'btn btn-outline btn-sm border-[var(--status-denied)] text-[var(--status-denied)]' : 'btn btn-primary btn-sm'}
              disabled={busy}
              onClick={onConfirm}
              autoFocus
            >
              {busy ? 'در حال ثبت…' : 'تایید تغییر'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
