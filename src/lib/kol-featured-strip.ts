import { resolveKolLocalAvatarPublicPath } from '@/lib/kol';

/** Featured KOLs on `/kol` — mirrored under `/logo/kols/{slug}.webp` (see `scripts/mirror-featured-kol-strip.ts`). */
export const KOL_FEATURED_STRIP = [
  { slug: 'vitalik-buterin', name: 'Vitalik Buterin', xHandle: 'VitalikButerin', maxHeight: 28 },
  { slug: 'cobie', name: 'Cobie', xHandle: 'cobie', maxHeight: 28 },
  { slug: 'zachxbt', name: 'ZachXBT', xHandle: 'zachxbt', maxHeight: 28 },
  { slug: 'stani', name: 'Stani Kulechov', xHandle: 'StaniKulechov', maxHeight: 28 },
  /** Live X handle is `nic_carter`; double-underscore breaks unavatar.io. */
  { slug: 'nic-carter', name: 'Nic Carter', xHandle: 'nic_carter', maxHeight: 28 },
  { slug: 'hsaka', name: 'Hsaka', xHandle: 'HsakaTrades', maxHeight: 28 },
] as const;

export function kolFeaturedStripLogoSrc(slug: string, xHandle: string): string {
  const local = resolveKolLocalAvatarPublicPath(slug);
  if (local) return local;
  return `https://unavatar.io/x/${encodeURIComponent(xHandle)}`;
}