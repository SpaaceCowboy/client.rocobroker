// What a client should do next for their KYC state, shared by every surface that gates on verification.
export type KycAction = { label: string; href: string; note: string };

const ACTIONS: Record<string, KycAction> = {
  not_submitted: { label: 'شروع احراز هویت', href: '/kyc', note: 'برای دسترسی به خدمات مالی ابتدا احراز هویت خود را تکمیل کنید.' },
  pending: { label: 'پیگیری وضعیت', href: '/account/kyc', note: 'مدارک شما در حال بررسی است؛ پس از تایید، خدمات مالی فعال می‌شود.' },
  rejected: { label: 'اصلاح مدارک', href: '/kyc', note: 'مدارک شما نیاز به اصلاح دارد.' },
};

export function kycAction(status: string | undefined): KycAction {
  return ACTIONS[status || ''] ?? { label: 'مشاهده وضعیت احراز هویت', href: '/account/kyc', note: 'برای دسترسی به خدمات مالی، وضعیت احراز هویت را بررسی کنید.' };
}
