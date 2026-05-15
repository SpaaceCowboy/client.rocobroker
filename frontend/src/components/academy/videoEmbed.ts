// Resolve a user-pasted YouTube or Aparat URL to an embeddable iframe src.
// Returns null when the URL doesn't look like a supported video host —
// callers should reject in that case (server-side sanitizer will drop it
// anyway, but failing in the editor gives nicer feedback).

export function resolveVideoEmbedUrl(input: string): string | null {
  const raw = (input || '').trim();
  if (!raw) return null;

  // Tolerate users pasting full <iframe> markup.
  const iframeMatch = raw.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  const candidate = iframeMatch ? iframeMatch[1] : raw;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

  const host = url.hostname.toLowerCase();

  // YouTube — accept watch?v=, youtu.be/, /embed/, /shorts/.
  if (host === 'youtu.be') {
    const id = url.pathname.replace(/^\//, '').split('/')[0];
    return id ? `https://www.youtube.com/embed/${id}` : null;
  }
  if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
    if (url.pathname.startsWith('/embed/')) {
      return `https://www.youtube.com/embed/${url.pathname.split('/')[2]}`;
    }
    if (url.pathname.startsWith('/shorts/')) {
      return `https://www.youtube.com/embed/${url.pathname.split('/')[2]}`;
    }
    const id = url.searchParams.get('v');
    return id ? `https://www.youtube.com/embed/${id}` : null;
  }

  // Aparat — accept /v/<hash>, /embed/<hash>, video/video/embed/videohash/<hash>.
  if (host === 'aparat.com' || host === 'www.aparat.com') {
    if (url.pathname.startsWith('/v/')) {
      const id = url.pathname.split('/')[2];
      return id ? `https://www.aparat.com/video/video/embed/videohash/${id}/vt/frame` : null;
    }
    if (url.pathname.startsWith('/embed/')) {
      return `https://www.aparat.com${url.pathname}`;
    }
    if (url.pathname.includes('/video/video/embed/videohash/')) {
      return `https://www.aparat.com${url.pathname}`;
    }
  }

  return null;
}
