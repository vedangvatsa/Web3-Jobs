import { existsSync } from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '@/types';
import { SITE_URL } from './event-og-url';

/** Bump when the precompute CBDC card layout changes. */
export const CBDC_OG_VERSION = '3';

export const CBDC_HUB_OG_PATH = '/og/pages/cbdcs.png';

export function cbdcOgRelativePath(slug: string): string {
  return `/og/cbdcs/${slug}.png`;
}

export function cbdcOgFilePath(slug: string, root = process.cwd()): string {
  return path.join(root, 'public', 'og', 'cbdcs', `${slug}.png`);
}

export function hasCbdcOgImage(slug: string, root = process.cwd()): boolean {
  const trimmed = slug.trim();
  if (!trimmed) return false;
  try {
    return existsSync(cbdcOgFilePath(trimmed, root));
  } catch {
    return false;
  }
}

export function buildCbdcHubOgImageUrl(siteUrl = SITE_URL): string {
  return `${siteUrl}${CBDC_HUB_OG_PATH}`;
}

/** Per-programme PNG from `public/og/cbdcs/{slug}.png`; hub card if the file is missing. */
export function buildCbdcOgImageUrl(
  cbdc: Pick<CbdcProfile, 'slug'>,
  siteUrl = SITE_URL,
  root = process.cwd(),
): string {
  const slug = (cbdc.slug || '').trim();
  if (slug && hasCbdcOgImage(slug, root)) {
    return `${siteUrl}/og/cbdcs/${encodeURIComponent(slug)}.png?v=${CBDC_OG_VERSION}`;
  }
  return buildCbdcHubOgImageUrl(siteUrl);
}

export function cbdcOgImageAlt(
  cbdc: Pick<CbdcProfile, 'country'> & { displayCurrency: string },
): string {
  return `${cbdc.displayCurrency} (${cbdc.country}) CBDC Profile`;
}
