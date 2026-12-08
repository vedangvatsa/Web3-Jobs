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

let cachedKols: Web3Kol[] | null = null;
let cachedKolBySlug: Map<string, Web3Kol> | null = null;

function normalizeKol(raw: Web3Kol): Web3Kol {
  const handle = raw.xHandle.replace(/^@/, '').trim();
  const faviconUrl = raw.faviconUrl ?? (handle ? `https://unavatar.io/x/${encodeURIComponent(handle)}` : undefined);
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

export function kolAvatarUrl(kol: Pick<Web3Kol, 'xHandle' | 'faviconUrl'>): string | null {
  if (kol.faviconUrl) return kol.faviconUrl;
  const handle = kol.xHandle.replace(/^@/, '').trim();
  return handle ? `https://unavatar.io/x/${encodeURIComponent(handle)}` : null;
}