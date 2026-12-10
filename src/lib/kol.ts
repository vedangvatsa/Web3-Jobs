import * as fs from 'fs';
import * as path from 'path';
import type { CompanySocialLinks } from './company-socials';
import { getCompanySlug } from './job-slugs';
import { KOL_LOCAL_AVATAR_DIR, kolLocalAvatarPublicPath } from './kol-public-paths';

export { KOL_LOCAL_AVATAR_DIR, kolLocalAvatarPublicPath } from './kol-public-paths';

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

/** Human-readable focus tags for cards and detail headers (legacy "Industry" → Operator). */
export function kolTypeDisplayParts(kolType: string | undefined): string[] {
  if (!kolType?.trim()) return [];
  return kolType
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t === 'Industry' ? 'Operator' : t));
}

/** Self-hosted KOL headshots (mirrored from X / Wikipedia — avoids unavatar.io rate limits). */
export function kolLocalAvatarFilePath(slug: string, ext: 'png' | 'webp' = 'png'): string {
  return path.join(process.cwd(), 'public', 'logo', 'kols', `${slug}.${ext}`);
}

const KOL_LOCAL_EXTS = ['png', 'webp'] as const;
const KOL_LOCAL_MIN_BYTES = 80;

function publicLogoFileOk(publicPath: string, minBytes = 200): boolean {
  try {
    if (!publicPath.startsWith('/logo/')) return false;
    const file = path.join(process.cwd(), 'public', publicPath.replace(/^\//, ''));
    return fs.existsSync(file) && fs.statSync(file).size > minBytes;
  } catch {
    return false;
  }
}

/** On-disk KOL portrait under `/logo/kols/{slug}.png` (legacy `.webp` accepted), if present. */
export function resolveKolLocalAvatarPublicPath(slug: string): string | null {
  for (const ext of KOL_LOCAL_EXTS) {
    const file = kolLocalAvatarFilePath(slug, ext);
    if (fs.existsSync(file) && fs.statSync(file).size > KOL_LOCAL_MIN_BYTES) {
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
 * 1. Mirrored file at `/logo/kols/{slug}.png` when present (see `scripts/mirror-kol-avatars.ts`)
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

/** Catalogued local path — safe on edge (no fs); static files are deployed under `public/`. */
export function kolCataloguedAvatarPublicPath(kol: { slug?: string; faviconUrl?: string }): string | null {
  if (!kol.slug) return null;
  const expected = kolLocalAvatarPublicPath(kol.slug);
  const stored = kol.faviconUrl?.trim();
  if (stored === expected) return expected;
  return null;
}

export function resolveKolAvatarUrl(kol: KolAvatarInput & { slug?: string }): string | null {
  if (kol.slug) {
    const local = resolveKolLocalAvatarPublicPath(kol.slug);
    if (local) return local;
    const catalogued = kolCataloguedAvatarPublicPath(kol);
    if (catalogued) return catalogued;
  }
  const stored = kol.faviconUrl?.trim();
  if (stored?.startsWith('/logo/') && publicLogoFileOk(stored)) return stored;
  if (stored && !stored.includes('unavatar.io') && !stored.startsWith('/logo/')) return stored;
  // Do not resolve unavatar.io at runtime (429 rate limits → broken grid). Use mirrored `/logo/kols/*`.
  return null;
}

/** Primary avatar URL plus optional fallback for `CompanyLogo` onError (e.g. X → LinkedIn). */
export function kolAvatarSources(kol: KolAvatarInput & { slug?: string }): { logoSrc: string | null; faviconUrl: string | null } {
  if (kol.slug) {
    const local = resolveKolLocalAvatarPublicPath(kol.slug);
    if (local) return { logoSrc: local, faviconUrl: null };
    const catalogued = kolCataloguedAvatarPublicPath(kol);
    if (catalogued) return { logoSrc: catalogued, faviconUrl: null };
  }

  const stored = kol.faviconUrl?.trim();
  if (stored?.startsWith('/logo/') && publicLogoFileOk(stored)) {
    return { logoSrc: stored, faviconUrl: null };
  }

  const primary = resolveKolAvatarUrl(kol);
  if (!primary) return { logoSrc: null, faviconUrl: null };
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

/** Crunchbase people export fields keyed by KOL slug (see `content/kols-import-sources.json`). */
export type KolImportSource = {
  fullName: string;
  crunchbaseUrl: string;
  jobTitle: string;
  primaryOrganization: string;
  primaryOrgUrl?: string;
  linkedin: string;
  twitter: string;
  location: string;
  shortDescription: string;
  fullDescription: string;
  foundedOrgs: string;
  investments: string;
  exits?: string;
  personRank?: string;
  fameScore?: number;
  fameReasons?: string[];
};

let cachedImportSources: Record<string, KolImportSource> | null = null;

function loadKolImportSourcesSync(): Record<string, KolImportSource> {
  if (cachedImportSources) return cachedImportSources;
  const filePath = path.join(process.cwd(), 'content', 'kols-import-sources.json');
  if (!fs.existsSync(filePath)) {
    cachedImportSources = {};
    return cachedImportSources;
  }
  cachedImportSources = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Record<string, KolImportSource>;
  return cachedImportSources;
}

export function getKolImportSource(slug: string): KolImportSource | undefined {
  return loadKolImportSourcesSync()[slug.toLowerCase()];
}

/** Crunchbase exports store a plain count in Founded Orgs / Investments when names are not inlined. */
export function parseKolCrunchbaseCount(raw: string | undefined): number | null {
  const t = (raw ?? '').trim();
  if (!t || t === '-') return null;
  if (/^\d+$/.test(t)) return Number.parseInt(t, 10);
  return null;
}

export function parseKolCrunchbaseNameList(raw: string | undefined): string[] {
  const t = (raw ?? '').trim();
  if (!t || t === '-' || /^\d+$/.test(t)) return [];
  return t
    .split(/[,;|]/)
    .map((p) => p.trim())
    .filter((p) => p && p !== '-' && !/^\d{1,4}$/.test(p));
}

const KOL_PRIMARY_ORG_SLUG_ALIASES: Record<string, string> = {
  polygon: 'polygon-labs',
  aave: 'aave-labs',
  'input output': 'iohk',
  polkadot: 'polkadot',
};

/** Best-effort site slug for a Crunchbase primary-organization label. */
export function resolveKolPrimaryOrgSiteSlug(orgName: string): string | null {
  const name = orgName.trim();
  if (!name) return null;
  const aliasKey = name.toLowerCase();
  if (KOL_PRIMARY_ORG_SLUG_ALIASES[aliasKey]) return KOL_PRIMARY_ORG_SLUG_ALIASES[aliasKey];
  const direct = getCompanySlug(name);
  return direct || null;
}

export async function getRelatedKolSummaries(slug: string, limit = 8): Promise<KolSummary[]> {
  const current = await getKolBySlug(slug);
  if (!current) return [];
  const sources = loadKolImportSourcesSync();
  const currentSrc = sources[slug.toLowerCase()];
  const peers = loadKolsSync()
    .filter((k) => k.slug !== current.slug)
    .map((k) => {
      const src = sources[k.slug];
      let score = 0;
      const org = currentSrc?.primaryOrganization?.trim();
      if (org && src?.primaryOrganization?.trim() === org) score += 100;
      if (k.kolType === current.kolType) score += 15;
      score += (src?.fameScore ?? 0) / 200;
      return { kol: k, score };
    })
    .filter((p) => p.score >= 20)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return peers.map(({ kol }) => ({
    slug: kol.slug,
    name: kol.name,
    xHandle: kol.xHandle,
    kolType: kol.kolType,
    shortDescription: kol.shortDescription,
    location: kol.location,
  }));
}