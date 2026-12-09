function slugVariants(name: string): string[] {
  const cleaned = name
    .replace(/\b(dr|mr|mrs|ms|jr|sr|phd|md)\b\.?/gi, '')
    .replace(/[^a-zA-Z\s'-]/g, ' ')
    .trim();
  const parts = cleaned.split(/\s+/).filter((p) => p.length > 0);
  if (parts.length === 0) return [];
  const first = parts[0].toLowerCase();
  const last = parts[parts.length - 1].toLowerCase();
  const middle = parts.length > 2 ? parts.slice(1, -1).map((p) => p.toLowerCase()) : [];
  const out = new Set<string>([
    `${first}-${last}`,
    `${first}${last}`,
    `${last}-${first}`,
    first,
    `${first}-${last[0]}`,
    ...middle.map((m) => `${first}-${m}-${last}`),
  ]);
  return [...out].filter((s) => s.length >= 3);
}

async function unavatarOk(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(12_000) });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    return res.ok && (ct.includes('image/jpeg') || ct.includes('image/png') || ct.includes('image/webp'));
  } catch {
    return false;
  }
}

export function linkedInSlugMatchesName(slug: string, fullName: string): boolean {
  const last = fullName
    .split(/\s+/)
    .pop()
    ?.toLowerCase()
    .replace(/[^a-z]/g, '') ?? '';
  if (last.length < 4) return false;
  return slug.toLowerCase().includes(last);
}

export async function guessUnavatarLinkedIn(name: string): Promise<{ url: string; slug: string } | null> {
  for (const slug of slugVariants(name)) {
    if (!linkedInSlugMatchesName(slug, name)) continue;
    const url = `https://unavatar.io/linkedin/${encodeURIComponent(slug)}`;
    if (await unavatarOk(url)) return { url, slug };
  }
  return null;
}

export function xHandleMatchesName(handle: string, fullName: string): boolean {
  const last = fullName
    .split(/\s+/)
    .pop()
    ?.toLowerCase()
    .replace(/[^a-z]/g, '') ?? '';
  if (last.length < 4) return false;
  return handle.toLowerCase().replace(/[^a-z0-9]/g, '').includes(last);
}

export async function guessUnavatarX(name: string): Promise<{ url: string; handle: string } | null> {
  for (const slug of slugVariants(name)) {
    if (!xHandleMatchesName(slug, name)) continue;
    const url = `https://unavatar.io/x/${encodeURIComponent(slug)}`;
    if (await unavatarOk(url)) return { url, handle: slug };
  }
  return null;
}