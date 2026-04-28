export const ticketStatusFa: Record<string, string> = {
  open: 'باز',
  in_progress: 'در حال بررسی',
  escalated_tech: 'ارجاع فنی',
  resolved: 'حل‌شده',
  closed: 'بسته',
};

export const ticketStatusColor: Record<string, string> = {
  open: 'pending',
  in_progress: 'active',
  escalated_tech: 'elevated',
  resolved: 'done',
  closed: 'denied',
};

export const ticketCategoryFa: Record<string, string> = {
  general: 'عمومی',
  technical: 'فنی',
  financial: 'مالی',
  social_trading: 'سوشال تریدینگ',
  kyc: 'احراز هویت',
  deposit: 'واریز',
  withdraw: 'برداشت',
  other: 'سایر',
};

export const kycChipColor: Record<string, string> = {
  not_submitted: '',
  pending: 'status-pending',
  approved: 'status-done',
  rejected: 'status-denied',
};

export const kycChipLabel: Record<string, string> = {
  not_submitted: 'ثبت‌نشده',
  pending: 'در انتظار',
  approved: 'تایید‌شده',
  rejected: 'رد‌شده',
};

export const kycStatusColor: Record<string, string> = {
  pending: 'pending',
  approved: 'done',
  rejected: 'denied',
};
