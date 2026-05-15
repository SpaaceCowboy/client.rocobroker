// Tiny <script type="application/ld+json"> helper. Server-rendered.
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // JSON.stringify gives valid JSON; no XSS surface inside a JSON-LD
      // script as long as we don't emit </script> sequences. Replace the
      // forward slash defensively to keep parsers happy.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
