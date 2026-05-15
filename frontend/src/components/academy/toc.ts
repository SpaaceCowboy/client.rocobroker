// Server-side parser: walks a sanitized post body, injects `id` attrs
// onto H2/H3 headings (when missing), and returns the list of headings
// for the sidebar table of contents. The HTML coming in is already
// sanitized at write-time (BL12 allowlist), so a regex pass is enough —
// no need to spin up a DOM parser here.

export type Heading = { level: 2 | 3; id: string; text: string };

const HEADING_RE = /<h([23])(\s[^>]*)?>([\s\S]*?)<\/h\1>/gi;
const ID_ATTR_RE = /\sid\s*=\s*(?:"([^"]*)"|'([^']*)')/i;

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, '');
}

function decodeBasic(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

// Heading-id slugifier. Keeps Persian/Arabic letters (HTML5 allows
// non-ASCII ids) and only normalizes whitespace + drops a small set of
// punctuation that breaks URL fragments.
function slugifyHeading(text: string): string {
  return text
    .trim()
    .replace(/[\s‌]+/g, '-')        // spaces + ZWNJ
    .replace(/["'`<>\\/?#&]+/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function extractToc(html: string | null | undefined): {
  html: string;
  headings: Heading[];
} {
  if (!html) return { html: '', headings: [] };

  const headings: Heading[] = [];
  const seen = new Set<string>();

  const out = html.replace(HEADING_RE, (match, levelRaw, attrs, inner) => {
    const level = (parseInt(levelRaw, 10) === 3 ? 3 : 2) as 2 | 3;
    const text = decodeBasic(stripTags(inner)).trim();
    if (!text) return match;

    const existingId = attrs ? (attrs.match(ID_ATTR_RE)?.[1] ?? attrs.match(ID_ATTR_RE)?.[2]) : null;
    let id = existingId || slugifyHeading(text);
    if (!id) return match;

    // Deduplicate within a single post.
    let unique = id;
    let n = 2;
    while (seen.has(unique)) unique = `${id}-${n++}`;
    seen.add(unique);
    id = unique;

    headings.push({ level, id, text });

    const newAttrs = existingId
      ? attrs!.replace(ID_ATTR_RE, ` id="${id}"`)
      : `${attrs ?? ''} id="${id}"`;

    return `<h${level}${newAttrs}>${inner}</h${level}>`;
  });

  return { html: out, headings };
}
