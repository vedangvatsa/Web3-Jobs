import { getInvestors, resolveInvestorFaviconUrl } from '@/lib/investors';
import type { Metadata } from 'next';
import { PageHeader } from '@/components/page-header';
import { PageShell } from '@/components/page-shell';
import { InvestorsBoard } from '@/components/investors-board';
import { FAVICON_FIRST_SLUGS, resolveCompanyLogo } from '@/lib/company-logo';
import { InvestorsStrip } from '@/components/investors-strip';
import { CommunityFeedBanner } from '@/components/community-feed-banner';
import { withLogoImageVariants } from '@/lib/responsive-images-server';
import { seoSocialTitle, seoTitleSegment } from '@/lib/seo-title';

const investorsTitleSegment = 'Top Web3 Investors & VCs';
const investorsSocialTitle = seoSocialTitle(investorsTitleSegment);

export const metadata: Metadata = {
  title: seoTitleSegment(investorsTitleSegment),
  description: 'Explore top Web3, crypto, and blockchain venture capital firms, funds, and angel investors. Browse investor profiles, portfolio stats, and official links.',
  alternates: {
    canonical: 'https://hashtagweb3.com/investors',
  },
  openGraph: {
    type: 'website',
    title: investorsSocialTitle,
    description: 'Explore top Web3, crypto, and blockchain venture capital firms, funds, and investors.',
    url: 'https://hashtagweb3.com/investors',
    images: [{ url: 'https://hashtagweb3.com/og-companies.png', width: 1200, height: 630, alt: 'Top Web3 Investors and Crypto VCs' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: investorsSocialTitle,
    description: 'Explore top Web3, crypto, and blockchain venture capital firms, funds, and investors.',
    images: ['https://hashtagweb3.com/og-companies.png'],
  },
};

export const revalidate = 3600;

export default async function InvestorsPage() {
  const investors = await getInvestors();

  const investorLogos: Record<string, { logo: string | null; favicon: string | null }> = {};
  for (const inv of investors) {
    const logoKey = inv.companySlug || inv.slug;
    const rawLogo = resolveCompanyLogo(logoKey);
    const rawFavicon = resolveInvestorFaviconUrl(inv);
    const preferFavicon = FAVICON_FIRST_SLUGS.has(logoKey) && !!rawFavicon;
    const primary = preferFavicon ? rawFavicon : (rawLogo ?? rawFavicon);
    const secondary =
      primary && rawFavicon && rawLogo && rawFavicon !== rawLogo
        ? preferFavicon
          ? rawLogo
          : rawFavicon
        : null;
    investorLogos[inv.slug] = {
      logo: primary,
      favicon: secondary,
    };
  }

  const boardInvestors = investors.map((inv) => ({
    slug: inv.slug,
    name: inv.name,
    investorType: inv.investorType,
    shortDescription: inv.shortDescription,
    location: inv.location,
    investmentCount: inv.investmentCount,
  }));

  const siteUrl = 'https://hashtagweb3.com';
  const pageSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Top Web3 Investors | Hashtag Web3',
    description: `Explore ${investors.length} Web3, crypto, and blockchain venture capital firms, funds, and investors.`,
    url: `${siteUrl}/investors`,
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
            <PageHeader title="Web3 Investors" />
            <InvestorsStrip />
            <CommunityFeedBanner variant="investors" />
            <InvestorsBoard initialInvestors={boardInvestors} investorLogos={withLogoImageVariants(investorLogos)} />
          </PageShell>
        </main>
      </div>
    </>
  );
}
