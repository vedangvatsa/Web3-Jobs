const UA = 'HashtagWeb3-KOL-Avatar/1.0 (+https://hashtagweb3.com)';

/** Discover linkedin.com/in/ vanity slug via DuckDuckGo HTML (no API key). */
export async function discoverLinkedInInSlug(name: string, org?: string): Promise<string | null> {
  const q = encodeURIComponent(`"${name}" ${org ?? ''} site:linkedin.com/in`.trim());
  const url = `https://html.duckduckgo.com/html/?q=${q}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'text/html' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) return null;
  const html = await res.text();
  const matches = [...html.matchAll(/linkedin\.com\/in\/([a-zA-Z0-9_-]+)/gi)];
  for (const m of matches) {
    const slug = m[1];
    if (slug.length < 2) continue;
    const avatar = `https://unavatar.io/linkedin/${encodeURIComponent(slug)}`;
    try {
      const head = await fetch(avatar, { method: 'HEAD', signal: AbortSignal.timeout(12_000) });
      const ct = (head.headers.get('content-type') || '').toLowerCase();
      if (head.ok && (ct.includes('image/jpeg') || ct.includes('image/png') || ct.includes('image/webp'))) return slug;
    } catch {
      /* try next */
    }
  }
  return null;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}