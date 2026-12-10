import crypto from 'node:crypto';
import fs from 'node:fs';
import sharp from 'sharp';
import { fetchWikipediaPortraitUrl, fetchWikidataPortraitUrl, sleep } from './kol-wikipedia-portrait';
import { linkedInVanitySlug, type Web3Kol } from '../../src/lib/kol';

const UA = 'HashtagWeb3-KOL-Avatar-Mirror/1.0 (+https://hashtagweb3.com)';

/** Shared unavatar / rate-limit error tiles — never persist as `{slug}.png`. */
const KNOWN_BAD_AVATAR_SHA1 = new Set([
  '6ea6b6a36c7f2ef31e98dede528b9951b9c75935',
  '10e9895bcd182a952e71b248f0a8303532503660',
  /** Shared unavatar.io generic silhouette (5365 bytes). */
  'f2d4d6b12beff96376a46a6113726e88b6396cc7',
  /** unavatar.io linkedin error tile (~1502 bytes). */
  '114532984dff1140a73c32555b1c00ef50647636',
]);

export function isKnownBadKolAvatarBuffer(buf: Buffer): boolean {
  const sha1 = crypto.createHash('sha1').update(buf).digest('hex');
  return KNOWN_BAD_AVATAR_SHA1.has(sha1);
}

export function twitterProfileImageUrl(raw: string | undefined): string | null {
  if (!raw?.includes('pbs.twimg.com')) return null;
  return raw.replace(/_(normal|bigger|mini|x96|reasonably_small)(\.(jpe?g|png|webp))?$/i, '_400x400$2');
}

function xHandleCandidates(handle: string, twitterUrl?: string): string[] {
  const clean = handle.replace(/^@/, '').trim();
  const fromUrl = (() => {
    if (!twitterUrl?.trim()) return null;
    try {
      const u = new URL(twitterUrl.includes('://') ? twitterUrl : `https://${twitterUrl}`);
      const seg = u.pathname.split('/').filter(Boolean)[0];
      return seg?.replace(/^@/, '') || null;
    } catch {
      return null;
    }
  })();
  const out = new Set<string>();
  for (const h of [clean, fromUrl, clean.replace(/^_+/, ''), clean.toLowerCase()]) {
    if (h && h.length >= 1) out.add(h);
  }
  return [...out];
}

async function fetchXProfileFromApi(screenName: string): Promise<string | null> {
  for (const api of [
    `https://api.vxtwitter.com/${encodeURIComponent(screenName)}`,
    `https://api.fxtwitter.com/${encodeURIComponent(screenName)}`,
  ]) {
    try {
      const res = await fetch(api, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        code?: number;
        profile_image_url?: string;
        user?: { avatar_url?: string; profile_image_url?: string };
      };
      if (data.code && data.code !== 200) continue;
      const raw =
        data.profile_image_url ?? data.user?.avatar_url ?? data.user?.profile_image_url ?? undefined;
      const url = twitterProfileImageUrl(raw);
      if (url) return url;
    } catch {
      /* try next API */
    }
  }
  return null;
}

export async function fetchXProfileImageUrl(handle: string, twitterUrl?: string): Promise<string | null> {
  for (const candidate of xHandleCandidates(handle, twitterUrl)) {
    const url = await fetchXProfileFromApi(candidate);
    if (url) return url;
    await sleep(80);
  }
  return null;
}

export async function fetchLinkedInOgImageUrl(linkedinUrl: string | undefined): Promise<string | null> {
  if (!linkedinUrl?.trim()) return null;
  try {
    const url = linkedinUrl.includes('://') ? linkedinUrl : `https://${linkedinUrl}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(30_000),
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const html = await res.text();
    const m =
      html.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i) ??
      html.match(/content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
    if (!m?.[1]) return null;
    const imageUrl = m[1].replace(/&amp;/g, '&').trim();
    if (!imageUrl.includes('licdn.com') && !imageUrl.includes('media.licdn')) return null;
    return imageUrl;
  } catch {
    return null;
  }
}

export async function headImageOk(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(20_000),
    });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    return res.ok && (ct.includes('image/') || ct.includes('octet-stream'));
  } catch {
    return false;
  }
}

export async function downloadImageBuffer(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'image/*,*/*' },
      signal: AbortSignal.timeout(45_000),
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('image/') && !ct.includes('octet-stream')) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 200 ? buf : null;
  } catch {
    return null;
  }
}

export async function saveKolAvatarWebp(outPath: string, source: Buffer): Promise<boolean> {
  try {
    await sharp(source, { animated: false })
      .rotate()
      .resize(256, 256, { fit: 'cover', position: 'centre' })
      .webp({ quality: 82 })
      .toFile(outPath);
    return true;
  } catch {
    return false;
  }
}

export async function saveKolAvatarPng(outPath: string, source: Buffer): Promise<boolean> {
  try {
    await sharp(source, { animated: false })
      .rotate()
      .resize(256, 256, { fit: 'cover', position: 'centre' })
      .png()
      .toFile(outPath);
    return fs.statSync(outPath).size > 80;
  } catch {
    return false;
  }
}

function orgFromKol(kol: Web3Kol, importOrg?: string): string | undefined {
  const fromImport = importOrg?.trim();
  if (fromImport) return fromImport;
  const m = kol.shortDescription?.match(/at\s+(.+?)\.?$/i);
  return m?.[1]?.trim();
}

export type MirrorSource =
  | 'existing_file'
  | 'x_profile'
  | 'linkedin_og'
  | 'wikipedia'
  | 'wikidata'
  | 'unavatar_stored';

export async function resolveMirrorImageUrl(
  kol: Web3Kol,
  options?: { allowUnavatar?: boolean; unavatarFirst?: boolean; importOrg?: string; xOnly?: boolean },
): Promise<{ imageUrl: string; source: MirrorSource; evidence?: string } | null> {
  if (options?.allowUnavatar && options?.unavatarFirst) {
    const fast = await resolveUnavatarMirrorUrl(kol);
    if (fast) return fast;
  }

  const storedHttp = kol.faviconUrl?.trim();
  if (storedHttp?.startsWith('http') && !storedHttp.includes('unavatar.io') && (await headImageOk(storedHttp))) {
    return { imageUrl: storedHttp, source: 'x_profile', evidence: storedHttp };
  }

  const handle = kol.xHandle.replace(/^@/, '').trim();
  if (handle || kol.socialLinks?.twitter) {
    const xUrl = await fetchXProfileImageUrl(handle, kol.socialLinks?.twitter);
    await sleep(100);
    if (xUrl && (await headImageOk(xUrl))) {
      return { imageUrl: xUrl, source: 'x_profile', evidence: kol.socialLinks?.twitter ?? `https://x.com/${handle}` };
    }
  }
  if (options?.xOnly) return null;

  const liOg = await fetchLinkedInOgImageUrl(kol.socialLinks?.linkedin);
  await sleep(250);
  if (liOg && (await headImageOk(liOg))) {
    return { imageUrl: liOg, source: 'linkedin_og', evidence: kol.socialLinks?.linkedin };
  }

  const org = orgFromKol(kol, options?.importOrg);
  for (const requireOrgMatch of [Boolean(org?.trim()), false]) {
    const wiki = await fetchWikipediaPortraitUrl(kol.name, org, { requireOrgMatch });
    await sleep(requireOrgMatch ? 350 : 450);
    if (wiki?.imageUrl && (await headImageOk(wiki.imageUrl))) {
      return { imageUrl: wiki.imageUrl, source: 'wikipedia', evidence: wiki.sourceUrl };
    }
    if (!org?.trim()) break;
  }

  const wd = await fetchWikidataPortraitUrl(kol.name);
  await sleep(300);
  if (wd?.imageUrl && (await headImageOk(wd.imageUrl))) {
    return { imageUrl: wd.imageUrl, source: 'wikidata', evidence: wd.sourceUrl };
  }

  const unavatar = await resolveUnavatarMirrorUrl(kol);
  if (unavatar && options?.allowUnavatar) return unavatar;

  return null;
}

async function resolveUnavatarMirrorUrl(
  kol: Web3Kol,
): Promise<{ imageUrl: string; source: MirrorSource; evidence?: string } | null> {
  const stored = kol.faviconUrl?.trim();
  if (stored && !stored.startsWith('/logo/') && !stored.includes('unavatar.io') && (await headImageOk(stored))) {
    return { imageUrl: stored, source: 'unavatar_stored', evidence: stored };
  }
  if (stored && stored.includes('unavatar.io') && (await headImageOk(stored))) {
    return { imageUrl: stored, source: 'unavatar_stored', evidence: stored };
  }

  const liSlug = linkedInVanitySlug(kol.socialLinks?.linkedin);
  if (liSlug) {
    const liUrl = `https://unavatar.io/linkedin/${encodeURIComponent(liSlug)}`;
    await sleep(120);
    if (await headImageOk(liUrl)) {
      return { imageUrl: liUrl, source: 'unavatar_stored', evidence: kol.socialLinks?.linkedin };
    }
  }

  const handle = kol.xHandle.replace(/^@/, '').trim();
  if (handle) {
    const xUrl = `https://unavatar.io/x/${encodeURIComponent(handle)}`;
    await sleep(120);
    if (await headImageOk(xUrl)) {
      return { imageUrl: xUrl, source: 'unavatar_stored', evidence: `https://x.com/${handle}` };
    }
  }

  return null;
}