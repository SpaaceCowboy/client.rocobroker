// Farsi-friendly validation helpers

// CC7 — clients comfortably type ۰۹۱۲… (Persian) or ٠٩١٢… (Arabic-Indic).
// Normalize to ASCII before any regex check, so the validators don't
// silently reject what visually looks like a valid number. Use `toAscii`
// at form boundaries (submit handlers) to also store the normalized
// value, not just to pass validation.
export function toAscii(v: string): string {
  return v
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06F0))   // U+06F0..U+06F9
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));  // U+0660..U+0669
}

export function isValidMobile(v: string): boolean {
  return /^09\d{9}$/.test(toAscii(v).replace(/[\s\-]/g, ''));
}
export const normalizeMobile = (v: string) => toAscii(v).replace(/[\s-]/g, '');
export const normalizeEmail = (v: string) => v.trim().toLowerCase();
export const isValidPassword = (v: string) => v.length >= 8 && new TextEncoder().encode(v).length <= 72;

export function isValidNationalId(v: string): boolean {
  const d = toAscii(v).replace(/[\s\-]/g, '');
  if (!/^\d{10}$/.test(d) || /^(\d)\1{9}$/.test(d)) return false;
  const check = +d[9];
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += +d[i] * (10 - i);
  const r = sum % 11;
  return (r < 2 && check === r) || (r >= 2 && check === 11 - r);
}
//s
export function isValidPersianName(v: string): boolean {
  return /^[\p{L}\p{M}\s\u200c'-]{2,50}$/u.test(v.trim());
}

export function isValidEmail(v: string): boolean {
  return v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

/** Validate KYC fields (no password — that's handled at registration) */
export function validateKycFields(f: any, flow: 'existing' | 'new'): string | null {
  if (!isValidPersianName(f.firstName)) return 'نام باید حداقل ۲ حرف فارسی یا لاتین باشد';
  if (!isValidPersianName(f.lastName)) return 'نام خانوادگی باید حداقل ۲ حرف فارسی یا لاتین باشد';
  if (!isValidNationalId(f.nationalId)) return 'کد ملی نامعتبر است (۱۰ رقم)';
  if (flow === 'new') {
    if (!f.country?.trim()) return 'کشور الزامی است';
    if (!f.address?.trim()) return 'آدرس الزامی است';
    if (!f.birthDate) return 'تاریخ تولد الزامی است';
  }
  return null;
}
