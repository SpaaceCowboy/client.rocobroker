import type { Metadata } from 'next';
import Link from 'next/link';
import { fetchPostList, type ApiPost } from '@/lib/academy';
import { JsonLd } from '@/components/academy/JsonLd';
import { abs as absUrl, SITE_URL } from '@/lib/siteUrl';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'واژه‌نامه — آکادمی روکو',
  description: 'فهرست الفبایی اصطلاحات بازارهای مالی در آکادمی روکو.',
  alternates: { canonical: '/academy/glossary' },
};

const PERSIAN_ALPHABET = [
  'ا', 'ب', 'پ', 'ت', 'ث', 'ج', 'چ', 'ح', 'خ',
  'د', 'ذ', 'ر', 'ز', 'ژ',
  'س', 'ش', 'ص', 'ض', 'ط', 'ظ',
  'ع', 'غ', 'ف', 'ق', 'ک', 'گ',
  'ل', 'م', 'ن', 'و', 'ه', 'ی',
];

const ARABIC_TO_PERSIAN: Record<string, string> = { 'ك': 'ک', 'ي': 'ی', 'ى': 'ی', 'ة': 'ه', 'أ': 'ا', 'إ': 'ا', 'آ': 'ا' };

function firstLetter(term: string): string {
  if (!term) return '#';
  // Strip ZWJ/ZWNJ/diacritics, normalize Arabic letters.
  const cleaned = term.replace(/[‌‍ـً-ٰٟ]/g, '');
  for (const ch of cleaned) {
    if (ch.trim() === '') continue;
    const norm = ARABIC_TO_PERSIAN[ch] || ch;
    return PERSIAN_ALPHABET.includes(norm) ? norm : '#';
  }
  return '#';
}

export default async function GlossaryPage() {
  // Pull a large slice; v1 caps at 500 entries (more than enough for now).
  const { posts } = await fetchPostList({ type: 'glossary', limit: 500 });

  const buckets = new Map<string, ApiPost[]>();
  for (const p of posts) {
    const term = p.glossaryTerm || p.title;
    const letter = firstLetter(term);
    if (!buckets.has(letter)) buckets.set(letter, []);
    buckets.get(letter)!.push(p);
  }
  // Sort entries within each bucket by term, Persian-aware via Intl.Collator.
  const collator = new Intl.Collator('fa');
  for (const arr of buckets.values()) {
    arr.sort((a, b) => collator.compare(
      a.glossaryTerm || a.title, b.glossaryTerm || b.title,
    ));
  }

  // Letter sections in alphabet order, "#" last.
  const orderedLetters = [
    ...PERSIAN_ALPHABET.filter((l) => buckets.has(l)),
    ...(buckets.has('#') ? ['#'] : []),
  ];

  const totalCount = posts.length;

  const definedTermSet = {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    name: 'واژه‌نامهٔ آکادمی روکو',
    inLanguage: 'fa',
    url: absUrl('/academy/glossary'),
    publisher: { '@type': 'Organization', name: 'روکو بروکر', url: SITE_URL },
    hasDefinedTerm: posts.map((p) => ({
      '@type': 'DefinedTerm',
      name: p.glossaryTerm || p.title,
      url: absUrl(`/academy/${encodeURIComponent(p.slug)}`),
    })),
  };

  return (
    <main id="portal-content" tabIndex={-1} className="max-w-5xl mx-auto px-6 md:px-10 py-10">
      {totalCount > 0 && <JsonLd data={definedTermSet} />}
      <nav className="text-sm text-[var(--ink-3)] mb-3">
        <Link href="/academy" className="hover:underline">آکادمی</Link>
        {' / '}
        <span>واژه‌نامه</span>
      </nav>

      <header className="mb-6">
        <h1 className="text-3xl font-bold mb-2">واژه‌نامه</h1>
        <p className="text-[var(--ink-2)]">فهرست الفبایی اصطلاحات بازارهای مالی.</p>
      </header>

      {totalCount === 0 ? (
        <p className="text-[var(--ink-3)] py-10 text-center">هنوز واژه‌ای ثبت نشده.</p>
      ) : (
        <>
          <div className="sheet sheet-pad mb-8">
            <div className="flex flex-wrap gap-1 justify-center" dir="rtl">
              {PERSIAN_ALPHABET.map((l) => {
                const has = buckets.has(l);
                return has ? (
                  <a key={l} href={`#letter-${l}`}
                    className="w-8 h-8 inline-flex items-center justify-center rounded-md text-sm font-semibold border border-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] transition-colors">
                    {l}
                  </a>
                ) : (
                  <span key={l}
                    className="w-8 h-8 inline-flex items-center justify-center rounded-md text-sm border border-[var(--line)] text-[var(--ink-3)] opacity-50">
                    {l}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="space-y-8">
            {orderedLetters.map((letter) => (
              <section key={letter} id={`letter-${letter}`} className="scroll-mt-20">
                <h2 className="text-2xl font-bold border-b-2 border-[var(--accent)] pb-1 mb-4 inline-block">
                  {letter === '#' ? 'سایر' : letter}
                </h2>
                <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
                  {buckets.get(letter)!.map((p) => (
                    <li key={p._id}>
                      <Link
                        href={`/academy/${encodeURIComponent(p.slug)}`}
                        className="text-[var(--ink)] hover:text-[var(--accent-ink)] hover:underline"
                      >
                        {p.glossaryTerm || p.title}
                      </Link>
                      {p.excerpt && (
                        <span className="text-xs text-[var(--ink-3)] block">{p.excerpt}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
