/** Client-safe investor logo URLs (no Node fs). */

export const INVESTOR_LOCAL_FAVICON_DIR = '/logo/investors';

export function investorLocalFaviconPublicPath(slug: string): string {
  return `${INVESTOR_LOCAL_FAVICON_DIR}/${slug}.png`;
}