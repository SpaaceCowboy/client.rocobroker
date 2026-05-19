// Persian-safe slugify. Produces URL-friendly slugs that preserve Persian
// letters (so `/academy/راهنمای-فارکس` works) while normalizing the common
// Persian/Arabic letter variants and stripping zero-width and punctuation.
//
// Rules:
//   - Normalize Arabic ك→ک, ي→ی, ة→ه, ى→ی and the Arabic-Indic / Persian
//     digit ranges → ASCII digits.
//   - Replace ZWNJ (U+200C) with a hyphen — it acts as a Persian word-break
//     inside compounds like "می‌خواهم", so stripping it produces visually
//     misspelled slugs ("میخواهم"). A hyphen keeps the boundary visible.
//   - Strip ZWJ (U+200D), tatweel (U+0640), and Arabic diacritics.
//   - Lowercase ASCII letters.
//   - Replace whitespace with hyphens.
//   - Drop everything that isn't a Persian letter, ASCII letter, digit,
//     or hyphen.
//   - Collapse repeated hyphens; trim leading/trailing hyphens.
//   - Cap length at 120 chars (URL sanity).

const ARABIC_TO_PERSIAN = {
  'ك': 'ک', // ك → ک
  'ي': 'ی', // ي → ی
  'ى': 'ی', // ى → ی
  'ة': 'ه', // ة → ه
};

// Arabic-Indic digits ٠-٩ (U+0660-U+0669) and Persian digits ۰-۹ (U+06F0-U+06F9)
function normalizeDigits(s) {
  return s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
          .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
}

function normalizeLetters(s) {
  return s.replace(/[كيىة]/g, (c) => ARABIC_TO_PERSIAN[c] || c);
}

// ZWNJ → hyphen (word break stays visible). Run before STRIP_RE.
const ZWNJ_RE  = /‌/g;
// Strip ZWJ (U+200D), tatweel (U+0640), and Arabic diacritics (U+064B–U+0654, U+0670, U+0671).
const STRIP_RE = /[‍ـً-ٰٔٱ]/g;

// Allowed: Persian letters U+0621-U+064A range plus Persian-specific
// (پ چ ژ گ ک ی), ASCII alphanumerics, hyphen, and whitespace (becomes hyphen).
const ALLOWED_RE = /[^a-z0-9ء-غف-يٮ-ۓ\s-]/g;

function slugify(input, { maxLen = 120 } = {}) {
  if (!input) return '';
  let s = String(input).trim();
  s = normalizeDigits(s);
  s = normalizeLetters(s);
  s = s.replace(ZWNJ_RE, '-');        // ZWNJ → hyphen (word break)
  s = s.replace(STRIP_RE, '');        // ZWJ / tatweel / diacritics → drop
  s = s.toLowerCase();
  s = s.replace(ALLOWED_RE, ' ');     // disallowed → space
  s = s.replace(/\s+/g, '-');         // whitespace → hyphen
  s = s.replace(/-+/g, '-');          // collapse repeats
  s = s.replace(/^-+|-+$/g, '');      // trim
  if (s.length > maxLen) s = s.slice(0, maxLen).replace(/-+$/g, '');
  return s;
}

module.exports = { slugify };
