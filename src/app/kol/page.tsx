import { getKols, kolAvatarSources, type Web3Kol } from '@/lib/kol';
import type { Metadata } from 'next';
import { PageHeader } from '@/components/page-header';
import { PageShell } from '@/components/page-shell';
import { KolBoard } from '@/components/kol-board';
import { KolStrip } from '@/components/kol-strip';
import { CommunityFeedBanner } from '@/components/community-feed-banner';
import { withLogoImageVariants } from '@/lib/responsive-images-server';
import { seoSocialTitle, seoTitleSegment } from '@/lib/seo-title';

const kolTitleSegment = 'Top Web3 KOLs & Crypto Influencers';
const kolSocialTitle = seoSocialTitle(kolTitleSegment);

export const metadata: Metadata = {
  title: seoTitleSegment(kolTitleSegment),
  description:
    'Explore influential Web3 voices on X: founders, researchers, traders, and journalists shaping crypto narratives. Browse profiles and official links.',
  alternates: {
    canonical: 'https://hashtagweb3.com/kol',
  },
  openGraph: {
    type: 'website',
    title: kolSocialTitle,
    description: 'Explore influential Web3 founders, researchers, traders, and journalists on Crypto Twitter.',
    url: 'https://hashtagweb3.com/kol',
    images: [{ url: 'https://hashtagweb3.com/og-companies.png', width: 1200, height: 630, alt: 'Top Web3 KOLs and Crypto Influencers' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: kolSocialTitle,
    description: 'Explore influential Web3 founders, researchers, traders, and journalists on Crypto Twitter.',
    images: ['https://hashtagweb3.com/og-companies.png'],
  },
};

export const revalidate = 3600;

export default async function KolPage() {
  const kols = await getKols();

  const kolLogos: Record<string, { logo: string | null; favicon: string | null }> = {};
  for (const kol of kols) {
    const { logoSrc, faviconUrl } = kolAvatarSources(kol as Web3Kol);
    kolLogos[kol.slug] = {
      logo: logoSrc,
      favicon: faviconUrl,
    };
  }

  const boardKols = kols.map((kol) => ({
    slug: kol.slug,
    name: kol.name,
    xHandle: kol.xHandle,
    kolType: kol.kolType,
    shortDescription: kol.shortDescription,
    location: kol.location,
  }));

  const siteUrl = 'https://hashtagweb3.com';
  const pageSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Top Web3 KOLs | Hashtag Web3',
    description: `Explore ${kols.length} Web3 key opinion leaders and crypto influencers on X.`,
    url: `${siteUrl}/kol`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(pageSchema) }}
      />
      <div className="flex min-w-0 flex-col min-h-screen">
        <main className="min-w-0 flex-1">
          <PageShell containerClassName="min-w-0">
            <PageHeader title="Web3 KOLs" />
            <KolStrip />
            <CommunityFeedBanner variant="investors" />
            <KolBoard initialKols={boardKols} kolLogos={withLogoImageVariants(kolLogos)} />
          </PageShell>
        </main>
      </div>
    </>
  );
}