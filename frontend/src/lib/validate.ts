// Farsi-friendly validation helpers

export function isValidMobile(v: string): boolean {
  return /^09\d{9}$/.test(v.replace(/[\s\-]/g, ''));
}

export function isValidNationalId(v: string): boolean {
  const d = v.replace(/[\s\-]/g, '');
  if (!/^\d{10}$/.test(d)) return false;
  const check = +d[9];
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += +d[i] * (10 - i);
  const r = sum % 11;
  return (r < 2 && check === r) || (r >= 2 && check === 11 - r);
}

export function isValidPersianName(v: string): boolean {
  return /^[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF\s\-a-zA-Z]{2,50}$/.test(v.trim());
}

export function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

/** Validate KYC fields (no password — that's handled at registration) */
export function validateKycFields(f: any, flow: 'existing' | 'new'): string | null {
  if (!isValidPersianName(f.firstName)) return 'نام باید حداقل ۲ حرف فارسی یا لاتین باشد';
  if (!isValidPersianName(f.lastName)) return 'نام خانوادگی باید حداقل ۲ حرف فارسی یا لاتین باشد';
  if (!isValidNationalId(f.nationalId)) return 'کد ملی نامعتبر است (۱۰ رقم)';
  if (flow === 'existing' && !f.rocoAccountNumber?.trim()) return 'شماره اکانت روکو الزامی است';
  if (flow === 'new') {
    if (!f.country?.trim()) return 'کشور الزامی است';
    if (!f.address?.trim()) return 'آدرس الزامی است';
    if (!f.birthDate) return 'تاریخ تولد الزامی است';
  }
  return null;
}
