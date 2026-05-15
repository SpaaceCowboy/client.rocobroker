// XSS hardening for user-submitted post bodies. Wraps `sanitize-html`
// with an allowlist tuned for the rich-text editor (TipTap → HTML in
// BL9). Anything not on the allowlist is dropped silently.
//
// Two modes:
//   - sanitizeBody(html): rich-text post body. Permits formatting,
//     links, images, tables, and iframe embeds restricted to YouTube
//     and Aparat (the two video hosts the spec calls out).
//   - sanitizePlain(text): excerpt / SEO description / category
//     description. Strips ALL tags; returns plain text.

const sanitize = require('sanitize-html');

// Iframe src is restricted to these hosts. Everything else is dropped.
const ALLOWED_IFRAME_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
  'www.aparat.com',
  'aparat.com',
]);

function isAllowedIframeSrc(src) {
  if (!src) return false;
  try {
    const u = new URL(src);
    if (u.protocol !== 'https:') return false;
    return ALLOWED_IFRAME_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

const BODY_OPTIONS = {
  allowedTags: [
    'p', 'br', 'hr',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'strong', 'em', 'u', 's', 'sub', 'sup', 'mark',
    'ul', 'ol', 'li',
    'blockquote', 'code', 'pre',
    'a', 'img', 'figure', 'figcaption',
    'table', 'thead', 'tbody', 'tr', 'th', 'td',
    'span', 'div',
    'iframe',
  ],
  allowedAttributes: {
    a:      ['href', 'title', 'target', 'rel'],
    img:    ['src', 'alt', 'title', 'width', 'height'],
    iframe: ['src', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder', 'title'],
    th:     ['scope', 'colspan', 'rowspan'],
    td:     ['colspan', 'rowspan'],
    // Editor-applied classes (e.g. TipTap text-align, list types)
    '*':    ['class', 'dir', 'lang'],
  },
  // No data: URIs in href/src; no javascript: ever.
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowedSchemesAppliedToAttributes: ['href', 'src'],
  allowProtocolRelative: false,
  // Drop unknown tags entirely (text content of script/style is also dropped).
  disallowedTagsMode: 'discard',
  nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript'],
  transformTags: {
    // Force safe rels on external links opened in a new tab.
    a: (tagName, attribs) => {
      const out = { ...attribs };
      if (out.target === '_blank') out.rel = 'noopener noreferrer';
      return { tagName, attribs: out };
    },
  },
  // Drop iframes whose src isn't on the allowlist.
  exclusiveFilter: (frame) => {
    if (frame.tag === 'iframe') return !isAllowedIframeSrc(frame.attribs.src);
    return false;
  },
};

function sanitizeBody(html) {
  if (!html) return html;
  return sanitize(String(html), BODY_OPTIONS);
}

function sanitizePlain(text) {
  if (!text) return text;
  // Strip every tag, decode entities, collapse whitespace.
  const stripped = sanitize(String(text), { allowedTags: [], allowedAttributes: {} });
  return stripped.replace(/\s+/g, ' ').trim();
}

module.exports = { sanitizeBody, sanitizePlain };
