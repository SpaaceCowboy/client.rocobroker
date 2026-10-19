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

function validBirthDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value && date <= new Date();
}

module.exports = {
  toAscii, normalizeMobile, normalizeEmail, normalizeCode, isValidMobile,
  isValidEmail, isValidName, isLoginPassword, isValidPassword, isValidCode,
  isValidNationalId, validBirthDate, emailWhere,
};
