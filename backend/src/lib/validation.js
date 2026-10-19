const { fn, col, where } = require('sequelize');

function toAscii(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660));
}
const normalizeMobile = value => toAscii(value).replace(/[\s-]/g, '');
const normalizeEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const isValidMobile = value => /^09\d{9}$/.test(value);
const isValidEmail = value => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const isValidName = value => typeof value === 'string' && /^[\p{L}\p{M}\s\u200c'-]{2,50}$/u.test(value.trim());
const isLoginPassword = value => typeof value === 'string' && value.length > 0 && Buffer.byteLength(value, 'utf8') <= 1024;
const isValidPassword = value => typeof value === 'string' && value.length >= 8 && Buffer.byteLength(value, 'utf8') <= 72;
const normalizeCode = value => toAscii(value).trim();
const isValidCode = value => /^\d{6}$/.test(value);
const emailWhere = value => where(fn('lower', col('email')), normalizeEmail(value));

function isValidNationalId(value) {
  const digits = toAscii(value).replace(/[\s-]/g, '');
  if (!/^\d{10}$/.test(digits) || /^(\d)\1{9}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(digits[i]) * (10 - i);
  const remainder = sum % 11;
  return Number(digits[9]) === (remainder < 2 ? remainder : 11 - remainder);
}

// Money arrives as a JSON number or numeric string. Returns a normalized decimal
// string (kept as text so DECIMAL(20,8) never takes a float round-trip), or null
// for anything that isn't a plain finite amount: NaN, '', '1e5', '1,5', > 12 integer
// digits or > 8 decimals. Non-ASCII digits are accepted and converted.
function parseDecimal(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    value = String(value);
  }
  if (typeof value !== 'string') return null;
  const text = toAscii(value).trim();
  if (!/^-?\d{1,12}(\.\d{1,8})?$/.test(text)) return null;
  return text.replace(/^-0(\.0+)?$/, '0');
}

function parseCount(value) {
  const text = typeof value === 'number' ? String(value) : toAscii(value).trim();
  return /^\d{1,9}$/.test(text) ? Number(text) : null;
}

// Exact comparison of two decimal strings (DB values come back as '1250.00000000').
function canonDecimal(value) {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(value ?? '0'));
  if (!m) return null;
  const int = m[2].replace(/^0+(?=\d)/, '');
  const frac = (m[3] || '').replace(/0+$/, '');
  const out = int + (frac ? '.' + frac : '');
  return out === '0' ? '0' : m[1] + out;
}
const decimalEquals = (a, b) => canonDecimal(a) !== null && canonDecimal(a) === canonDecimal(b);

function validBirthDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value && date <= new Date();
}

module.exports = {
  toAscii, normalizeMobile, normalizeEmail, normalizeCode, isValidMobile,
  isValidEmail, isValidName, isLoginPassword, isValidPassword, isValidCode,
  isValidNationalId, validBirthDate, emailWhere, parseDecimal, parseCount, decimalEquals,
};
