import { kolLocalAvatarPublicPath } from '@/lib/kol';

/** Featured KOLs on `/kol` — self-hosted `/logo/kols/{slug}.png` (see `scripts/mirror-featured-kol-strip.ts`). */
export const KOL_FEATURED_STRIP = [
  { slug: 'vitalik-buterin', name: 'Vitalik Buterin', xHandle: 'VitalikButerin', maxHeight: 28 },
  { slug: 'cobie', name: 'Cobie', xHandle: 'cobie', maxHeight: 28 },
  { slug: 'zachxbt', name: 'ZachXBT', xHandle: 'zachxbt', maxHeight: 28 },
  { slug: 'stani', name: 'Stani Kulechov', xHandle: 'StaniKulechov', maxHeight: 28 },
  { slug: 'nic-carter', name: 'Nic Carter', xHandle: 'nic_carter', maxHeight: 28 },
  { slug: 'hsaka', name: 'Hsaka', xHandle: 'HsakaTrades', maxHeight: 28 },
] as const;

/** Strip always uses on-disk PNG paths — no unavatar.io at runtime. */
export function kolFeaturedStripLogoSrc(slug: string): string {
  return kolLocalAvatarPublicPath(slug);
}