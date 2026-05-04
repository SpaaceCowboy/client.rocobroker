'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, fileUrl } from '@/lib/api';
import { Loading } from '@/components/Loading';

const statusFa: Record<string, string> = {
  not_submitted: 'ثبت نشده',
  pending: 'در انتظار بررسی',
  approved: 'تایید‌شده',
  rejected: 'رد‌شده',
};
const chipClass: Record<string, string> = {
  not_submitted: '',
  pending: 'chip-pending',
  approved: 'chip-approved',
  rejected: 'chip-rejected',
};

function formatDate(d?: string | null) {
  if (!d) return '—';
  try { return new Date(d).toLocaleDateString('fa-IR'); } catch { return '—'; }
}

export default function AccountKycPage() {
  const [me, setMe] = useState<any>(null);
  const [kyc, setKyc] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.all([
      api('/api/auth/me').then((r) => setMe(r.user)).catch(() => {}),
      api('/api/kyc/mine').then((r) => setKyc(r.kyc)).catch(() => {}),
    ]).finally(() => setLoaded(true));
  }, []);

  if (!loaded) return <Loading text="در حال بارگذاری…" />;
  if (!me) return null;

  const status = me.kycStatus as keyof typeof statusFa;

  return (
    <div className="space-y-6">
      <div className="sheet sheet-pad">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <h2 className="text-xl font-semibold">وضعیت احراز هویت</h2>
          <span className={`chip ${chipClass[status]}`}>{statusFa[status]}</span>
        </div>

        {status === 'not_submitted' && (
          <>
            <p className="text-sm text-[var(--ink-3)] leading-7 mb-4">
              برای استفاده از خدمات روکو، احراز هویت خود را تکمیل کنید.
            </p>
            <Link href="/kyc" className="btn btn-primary">شروع احراز هویت ←</Link>
          </>
        )}

        {status === 'pending' && (
          <p className="text-sm text-[var(--ink-3)] leading-7">
            درخواست شما در صف بررسی پشتیبانی است. پس از تعیین وضعیت اطلاع‌رسانی خواهید شد.
          </p>
        )}

        {status === 'rejected' && (
          <>
            <div className="alert mb-4">
              <b className="text-[var(--ink)]">دلیل رد:</b>{' '}
              {kyc?.rejectionReason || 'مشخص نشده'}
            </div>
            <p className="text-sm text-[var(--ink-3)] leading-7 mb-4">
              با اصلاح اطلاعات می‌توانید درخواست را دوباره ارسال کنید.
            </p>
            <Link href="/kyc" className="btn btn-primary">اصلاح و ارسال مجدد ←</Link>
          </>
        )}

        {status === 'approved' && (
          <p className="text-sm text-[var(--ink-3)] leading-7">
            احراز هویت شما در تاریخ {formatDate(kyc?.reviewedAt)} تایید شد.
            برای تغییر اطلاعات تایید‌شده با پشتیبانی تماس بگیرید.
          </p>
        )}
      </div>

      {kyc && (status === 'approved' || status === 'pending' || status === 'rejected') && (
        <div className="sheet sheet-pad">
          <h2 className="text-xl font-semibold mb-4">اطلاعات ارسال‌شده</h2>
          <dl className="text-sm grid sm:grid-cols-2 gap-x-8 gap-y-3 mb-6">
            <Row label="نام" value={kyc.data?.firstName} />
            <Row label="نام خانوادگی" value={kyc.data?.lastName} />
            <Row label="کد ملی" value={kyc.data?.nationalId} />
            <Row label="تاریخ تولد" value={formatDate(kyc.data?.birthDate)} />
            <Row label="کشور" value={kyc.data?.country} />
            <Row label="ایمیل" value={kyc.data?.email} />
            <Row label="آدرس" value={kyc.data?.address} full />
          </dl>

          <div className="grid sm:grid-cols-3 gap-4">
            <DocCard label="کارت ملی (رو)" path={kyc.idCardFront} />
            <DocCard label="کارت ملی (پشت)" path={kyc.idCardBack} />
            <DocCard label="سلفی با کارت" path={kyc.selfieWithId} />
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, full }: { label: string; value?: any; full?: boolean }) {
  return (
    <div className={full ? 'sm:col-span-2' : ''}>
      <dt className="text-[var(--ink-3)] text-xs mb-1">{label}</dt>
      <dd className="font-medium">{value || '—'}</dd>
    </div>
  );
}

function DocCard({ label, path }: { label: string; path?: string | null }) {
  if (!path) {
    return (
      <div className="sheet sheet-pad text-center text-sm text-[var(--ink-3)]">
        <div className="text-xs mb-2">{label}</div>
        ندارد
      </div>
    );
  }
  return (
    <a href={fileUrl(path)} target="_blank" rel="noreferrer"
      className="sheet block overflow-hidden hover:border-[var(--accent)] transition">
      <img src={fileUrl(path)} alt={label} className="w-full h-32 object-cover" />
      <div className="px-3 py-2 text-xs text-[var(--ink-3)] border-t border-[var(--line)]">
        {label}
      </div>
    </a>
  );
}
