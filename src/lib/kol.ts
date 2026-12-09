import * as fs from 'fs';
import * as path from 'path';
import type { CompanySocialLinks } from './company-socials';

export interface Web3Kol {
  slug: string;
  name: string;
  xHandle: string;
  kolType: string;
  shortDescription: string;
  description: string;
  location: string;
  faviconUrl?: string;
  socialLinks: CompanySocialLinks;
}

export interface KolSummary {
  slug: string;
  name: string;
  xHandle: string;
  kolType: string;
  shortDescription: string;
  location: string;
}

/** Self-hosted KOL headshots (mirrored from X / Wikipedia — avoids unavatar.io rate limits). */
export const KOL_LOCAL_AVATAR_DIR = '/logo/kols';

export function kolLocalAvatarPublicPath(slug: string): string {
  return `${KOL_LOCAL_AVATAR_DIR}/${slug}.webp`;
}

export function kolLocalAvatarFilePath(slug: string, ext: 'webp' | 'png' = 'webp'): string {
  return path.join(process.cwd(), 'public', 'logo', 'kols', `${slug}.${ext}`);
}

const KOL_LOCAL_EXTS = ['webp', 'png'] as const;

function publicLogoFileOk(publicPath: string, minBytes = 200): boolean {
  try {
    if (!publicPath.startsWith('/logo/')) return false;
    const file = path.join(process.cwd(), 'public', publicPath.replace(/^\//, ''));
    return fs.existsSync(file) && fs.statSync(file).size > minBytes;
  } catch {
    return false;
  }
}

/** On-disk KOL portrait under `/logo/kols/{slug}.webp` or `.png`, if present. */
export function resolveKolLocalAvatarPublicPath(slug: string): string | null {
  for (const ext of KOL_LOCAL_EXTS) {
    const file = kolLocalAvatarFilePath(slug, ext);
    if (fs.existsSync(file) && fs.statSync(file).size > 200) {
      return `${KOL_LOCAL_AVATAR_DIR}/${slug}.${ext}`;
    }
  }
  return null;
}

function kolHasLocalAvatarFile(slug: string): boolean {
  return resolveKolLocalAvatarPublicPath(slug) !== null;
}

let cachedKols: Web3Kol[] | null = null;
let cachedKolBySlug: Map<string, Web3Kol> | null = null;

/**
 * KOL avatar URL resolution (first match wins; UI falls back to initials when null).
 *
 * 1. Mirrored file at `/logo/kols/{slug}.webp` when present (see `scripts/mirror-kol-avatars.ts`)
 * 2. `faviconUrl` on the record (should point at `/logo/kols/…` in production)
 * 3. X handle → https://unavatar.io/x/{handle} (fallback only; often rate-limited)
 * 4. LinkedIn profile → https://unavatar.io/linkedin/{vanity-slug}
 * 5. `CompanyLogo` renders initials when all sources fail at runtime
 */
export type KolAvatarInput = Pick<Web3Kol, 'xHandle' | 'faviconUrl' | 'socialLinks'>;

function unavatarX(handle: string): string {
  return `https://unavatar.io/x/${encodeURIComponent(handle)}`;
}

function unavatarLinkedIn(vanitySlug: string): string {
  return `https://unavatar.io/linkedin/${encodeURIComponent(vanitySlug)}`;
}

export function linkedInVanitySlug(linkedinUrl: string | undefined): string | null {
  if (!linkedinUrl?.trim()) return null;
  try {
    const u = new URL(linkedinUrl.includes('://') ? linkedinUrl : `https://${linkedinUrl}`);
    if (!u.hostname.includes('linkedin.com')) return null;
    const parts = u.pathname.split('/').filter(Boolean);
    const inIdx = parts.indexOf('in');
    if (inIdx >= 0 && parts[inIdx + 1]) return parts[inIdx + 1];
    // Legacy /pub/{slug}/… URLs — unavatar.io/linkedin/{slug} resolves these profiles
    const pubIdx = parts.indexOf('pub');
    if (pubIdx >= 0 && parts[pubIdx + 1]) return parts[pubIdx + 1];
    return null;
  } catch {
    return null;
  }
}

export function resolveKolAvatarUrl(kol: KolAvatarInput & { slug?: string }): string | null {
  if (kol.slug) {
    const local = resolveKolLocalAvatarPublicPath(kol.slug);
    if (local) return local;
  }
  const stored = kol.faviconUrl?.trim();
  if (stored?.startsWith('/logo/') && publicLogoFileOk(stored)) return stored;
  if (stored && !stored.includes('unavatar.io')) return stored;

  const handle = kol.xHandle.replace(/^@/, '').trim();
  if (handle) return unavatarX(handle);

  const liSlug = linkedInVanitySlug(kol.socialLinks?.linkedin);
  if (liSlug) return unavatarLinkedIn(liSlug);

  return null;
}

/** Primary avatar URL plus optional fallback for `CompanyLogo` onError (e.g. X → LinkedIn). */
export function kolAvatarSources(kol: KolAvatarInput & { slug?: string }): { logoSrc: string | null; faviconUrl: string | null } {
  if (kol.slug) {
    const local = resolveKolLocalAvatarPublicPath(kol.slug);
    if (local) return { logoSrc: local, faviconUrl: null };
  }

  const stored = kol.faviconUrl?.trim();
  if (stored?.startsWith('/logo/') && publicLogoFileOk(stored)) {
    return { logoSrc: stored, faviconUrl: null };
  }

  const primary = resolveKolAvatarUrl(kol);
  if (!primary) return { logoSrc: null, faviconUrl: null };

  const handle = kol.xHandle.replace(/^@/, '').trim();
  const xUrl = handle ? unavatarX(handle) : null;
  const liSlug = linkedInVanitySlug(kol.socialLinks?.linkedin);
  const liUrl = liSlug ? unavatarLinkedIn(liSlug) : null;

  if (stored) {
    const isUnavatar = stored.includes('unavatar.io');
    const fallback = isUnavatar
      ? xUrl && xUrl !== stored
        ? xUrl
        : liUrl && liUrl !== stored
          ? liUrl
          : null
      : null;
    return { logoSrc: stored, faviconUrl: fallback };
  }
  if (xUrl && primary === xUrl) {
    return { logoSrc: xUrl, faviconUrl: liUrl && liUrl !== xUrl ? liUrl : null };
  }
  if (liUrl && primary === liUrl) {
    return { logoSrc: liUrl, faviconUrl: null };
  }
  return { logoSrc: primary, faviconUrl: null };
}

function normalizeKol(raw: Web3Kol): Web3Kol {
  const handle = raw.xHandle.replace(/^@/, '').trim();
  const faviconUrl = raw.faviconUrl?.trim() || undefined;
  return { ...raw, xHandle: handle, faviconUrl };
}

function loadKolsSync(): Web3Kol[] {
  if (cachedKols) return cachedKols;
  const filePath = path.join(process.cwd(), 'content', 'kols-runtime.json');
  if (!fs.existsSync(filePath)) {
    cachedKols = [];
    cachedKolBySlug = new Map();
    return cachedKols;
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Web3Kol[];
  cachedKols = Array.isArray(parsed) ? parsed.map(normalizeKol) : [];
  cachedKolBySlug = new Map(cachedKols.map((kol) => [kol.slug, kol]));
  return cachedKols;
}

export async function getKols(): Promise<Web3Kol[]> {
  return loadKolsSync();
}

export async function getKolBySlug(slug: string): Promise<Web3Kol | undefined> {
  loadKolsSync();
  return cachedKolBySlug?.get(slug.toLowerCase());
}

export function kolAvatarUrl(kol: KolAvatarInput): string | null {
  return resolveKolAvatarUrl(kol);
}