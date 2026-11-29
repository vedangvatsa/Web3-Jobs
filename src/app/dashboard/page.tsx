import type { Metadata } from 'next';
import { PageHeader } from '@/components/page-header';
import { PageShell } from '@/components/page-shell';
import { CommunityFeedBanner } from '@/components/community-feed-banner';
import { LogoStrip } from '@/components/logo-strip';
import { getDashboardMetricsSync } from '@/lib/dashboard';
import { seoSocialTitle, seoTitleSegment } from '@/lib/seo-title';
import { DashboardClient } from '@/components/dashboard/dashboard-client';

export const dynamic = 'force-static';
export const revalidate = 3600;

const titleSegment = 'Web3 Intelligence & On-Chain Visual Dashboard';
const socialTitle = seoSocialTitle(titleSegment);
const desc =
  'The single source of knowledge for Web3 data visualisations: live stablecoin velocity, Visa Agentic Payments, Lending, Signal vs Noise, RWA tokenized Treasuries, DEX trading volumes, and protocol fees.';

export const metadata: Metadata = {
  title: seoTitleSegment(titleSegment),
  description: desc,
  keywords: [
    'web3 dashboard',
    'onchain analytics',
    'stablecoin velocity',
    'visa agentic payments',
    'defi lending rates',
    'tokenized treasuries',
    'rwa analytics',
    'dex volumes',
    'protocol fees',
    'crypto market intelligence',
  ],
  alternates: {
    canonical: 'https://hashtagweb3.com/dashboard',
  },
  openGraph: {
    type: 'website',
    title: socialTitle,
    description: desc,
    url: 'https://hashtagweb3.com/dashboard',
    images: [
      {
        url: 'https://hashtagweb3.com/og/pages/dashboard.png',
        width: 1200,
        height: 630,
        alt: 'Hashtag Web3 On-Chain Visual Dashboard',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: socialTitle,
    description: desc,
    images: ['https://hashtagweb3.com/og/pages/dashboard.png'],
  },
};

const dashboardPartnerLogos = [
  { name: 'Circle', src: '/logo/companies/circle.webp', maxHeight: 20 },
  { name: 'Tether', src: '/logo/companies/tether.webp', maxHeight: 20 },
  { name: 'Aave', src: '/logo/companies/aave.webp', maxHeight: 18 },
  { name: 'Uniswap', src: '/logo/companies/uniswap.webp', maxHeight: 20 },
  { name: 'Solana', src: '/logo/companies/solana-real.svg', maxHeight: 18 },
  { name: 'Consensys', src: '/logo/companies/consensys.webp', maxHeight: 20 },
];

export default function DashboardPage() {
  const data = getDashboardMetricsSync();
  const siteUrl = 'https://hashtagweb3.com';

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${siteUrl}/dashboard#page`,
    url: `${siteUrl}/dashboard`,
    name: 'Web3 Intelligence & On-Chain Visual Dashboard',
    description: desc,
    isPartOf: { '@type': 'WebSite', url: siteUrl, name: 'Hashtag Web3' },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
      />
      <div className="flex flex-col min-h-screen">
        <main className="flex-1" data-dashboard-page>
          <PageShell>
            <PageHeader title="Web3 & On-Chain Intelligence" />
            <LogoStrip
              title="Institutions, protocols & liquidity networks monitored:"
              logos={dashboardPartnerLogos}
            />
            <CommunityFeedBanner variant="community" />
            <DashboardClient data={data} />
          </PageShell>
        </main>
      </div>
    </>
  );
}
