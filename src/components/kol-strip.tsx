import { LogoStrip } from '@/components/logo-strip';
import { KOL_FEATURED_STRIP, kolFeaturedStripLogoSrc } from '@/lib/kol-featured-strip';

export function KolStrip() {
  const logos = KOL_FEATURED_STRIP.map((kol) => ({
    name: kol.name,
    src: kolFeaturedStripLogoSrc(kol.slug, kol.xHandle),
    maxHeight: kol.maxHeight,
  }));

  return <LogoStrip title="KOLs featured include:" logos={logos} />;
}