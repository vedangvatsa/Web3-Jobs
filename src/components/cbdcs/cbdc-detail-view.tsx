import type { CbdcProfile } from '@/types';
import Link from 'next/link';
import { CbdcCard } from '@/components/cbdcs/cbdc-card';
import { JsonLd } from '@/components/json-ld';
import { Button } from '@/components/ui/button';
import { DetailPageHeader } from '@/components/detail-page-header';
import { DetailPrimaryActionLink } from '@/components/primary-action-link';
import { DirectoryDisclaimer } from '@/components/directory-disclaimer';
import { getCbdcsSync } from '@/lib/cbdcs';
import { resolveCbdcSource } from '@/lib/cbdc-source';
import { buildCbdcOverview, getCbdcDisplayCurrency } from '@/lib/cbdc-display';
import { CbdcOverviewBody } from '@/components/cbdcs/cbdc-overview-body';
import { ExternalLink, ArrowRight, Cpu, Layers, Calendar } from 'lucide-react';

const COUNTRY_ISO: Record<string, string> = {
  'united arab emirates': 'AE', 'singapore': 'SG', 'russian federation': 'RU', 'russia': 'RU',
  'india': 'IN', 'honduras': 'HN', 'euro area': 'EU', 'european union': 'EU', 'united states': 'US',
  'united states of america': 'US', 'united kingdom': 'GB', 'china': 'CN', 'japan': 'JP',
  'brazil': 'BR', 'canada': 'CA', 'australia': 'AU', 'switzerland': 'CH', 'nigeria': 'NG',
  'bahamas': 'BS', 'jamaica': 'JM', 'south africa': 'ZA', 'saudi arabia': 'SA', 'south korea': 'KR',
  'korea': 'KR', 'turkey': 'TR', 'sweden': 'SE', 'norway': 'NO', 'israel': 'IL', 'thailand': 'TH',
  'hong kong': 'HK', 'macau': 'MO', 'indonesia': 'ID', 'malaysia': 'MY', 'philippines': 'PH',
  'vietnam': 'VN', 'cambodia': 'KH', 'laos': 'LA', 'ghana': 'GH', 'kenya': 'KE', 'rwanda': 'RW',
  'uganda': 'UG', 'tanzania': 'TZ', 'zambia': 'ZM', 'zimbabwe': 'ZW', 'egypt': 'EG', 'morocco': 'MA',
  'tunisia': 'TN', 'mexico': 'MX', 'chile': 'CL', 'colombia': 'CO', 'peru': 'PE', 'argentina': 'AR',
  'uruguay': 'UY', 'paraguay': 'PY', 'panama': 'PA', 'costa rica': 'CR', 'guatemala': 'GT',
  'kazakhstan': 'KZ', 'ukraine': 'UA', 'georgia': 'GE', 'azerbaijan': 'AZ', 'armenia': 'AM',
  'pakistan': 'PK', 'bangladesh': 'BD', 'sri lanka': 'LK', 'nepal': 'NP', 'bhutan': 'BT',
  'new zealand': 'NZ', 'fiji': 'FJ', 'solomon islands': 'SB', 'vanuatu': 'VU', 'palau': 'PW',
  'republic of palau': 'PW', 'tonga': 'TO', 'samoa': 'WS', 'iran': 'IR', 'iraq': 'IQ',
  'jordan': 'JO', 'lebanon': 'LB', 'kuwait': 'KW', 'qatar': 'QA', 'bahrain': 'BH', 'oman': 'OM',
  'mauritius': 'MU', 'namibia': 'NA', 'botswana': 'BW', 'eswatini': 'SZ', 'lesotho': 'LS',
  'papua new guinea': 'PG', 'bermuda': 'BM', 'aruba': 'AW', 'curacao': 'CW', 'barbados': 'BB',
  'trinidad and tobago': 'TT', 'belize': 'BZ', 'haiti': 'HT', 'dominican republic': 'DO',
  'bolivia': 'BO', 'ecuador': 'EC', 'venezuela': 'VE', 'iceland': 'IS', 'denmark': 'DK',
  'poland': 'PL', 'czech republic': 'CZ', 'czechia': 'CZ', 'hungary': 'HU', 'romania': 'RO',
  'bulgaria': 'BG', 'serbia': 'RS', 'montenegro': 'ME', 'bosnia and herzegovina': 'BA',
  'north macedonia': 'MK', 'albania': 'AL', 'belarus': 'BY', 'moldova': 'MD', 'uzbekistan': 'UZ',
  'kyrgyzstan': 'KG', 'mongolia': 'MN', 'myanmar': 'MM', 'madagascar': 'MG', 'mozambique': 'MZ',
  'angola': 'AO', 'cameroon': 'CM', 'ethiopia': 'ET', 'senegal': 'SN', 'benin': 'BJ',
  'cuba': 'CU', 'nicaragua': 'NI', 'maldives': 'MV', 'timor-leste': 'TL', 'liberia': 'LR',
  'sudan': 'SD', 'yemen': 'YE', 'mauritania': 'MR', 'malawi': 'MW', 'taiwan': 'TW',
  'algeria': 'DZ', 'palestine': 'PS', 'finland': 'FI'
};

function getCountryFlag(countryName: string): string {
  if (!countryName) return '🏛️';
  const name = countryName.trim().toLowerCase();
  if (COUNTRY_ISO[name]) {
    const code = COUNTRY_ISO[name];
    return String.fromCodePoint(127397 + code.charCodeAt(0), 127397 + code.charCodeAt(1));
  }
  if (name.includes(',')) {
    const first = name.split(',')[0].trim();
    if (COUNTRY_ISO[first]) {
      const code = COUNTRY_ISO[first];
      return String.fromCodePoint(127397 + code.charCodeAt(0), 127397 + code.charCodeAt(1));
    }
  }
  if (name.includes('caribbean')) return '🏝️';
  if (name.includes('african') || name.includes('africa')) return '🌍';
  if (name.includes('euro')) return '🇪🇺';
  return '🏛️';
}

function getRelatedCbdcs(current: CbdcProfile, count = 3): CbdcProfile[] {
  const all = getCbdcsSync();
  return all
    .filter((c) => c.slug !== current.slug)
    .filter(
      (c) =>
        c.country === current.country ||
        c.status === current.status ||
        c.type === current.type ||
        c.dlt === current.dlt
    )
    .slice(0, count);
}

function safeHref(url?: string): string | undefined {
  if (!url) return undefined;
  const first = url.trim().split(/\s+/)[0];
  try {
    const parsed = new URL(first);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function CbdcDetailView({ cbdc }: { cbdc: CbdcProfile }) {
  const flag = getCountryFlag(cbdc.country);
  const displayCurrency = getCbdcDisplayCurrency(cbdc);
  const overview = buildCbdcOverview(cbdc);
  const announcementHref = safeHref(cbdc.announcementLink);
  const whitepaperHref = safeHref(cbdc.whitepaperLink);
  const sourceMeta = resolveCbdcSource(announcementHref, cbdc.centralBank);
  const related = getRelatedCbdcs(cbdc, 3);
  const siteUrl = 'https://hashtagweb3.com';
  const canonicalUrl = `${siteUrl}/${cbdc.slug}`;
  const typeLower = cbdc.type.toLowerCase();
  const targetUsersLabel =
    typeLower.includes('retail') && typeLower.includes('wholesale')
      ? 'Households, Merchants & Financial Institutions'
      : typeLower.includes('retail')
        ? 'General Public & Commercial Merchants'
        : 'Financial Institutions & Interbank Settlement';

  const breadcrumbsSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'CBDC Tracker', item: `${siteUrl}/cbdcs` },
      { '@type': 'ListItem', position: 3, name: displayCurrency, item: canonicalUrl },
    ],
  };

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'FinancialProduct',
    name: `${displayCurrency} (${cbdc.country})`,
    description: overview,
    url: canonicalUrl,
    provider: {
      '@type': 'Organization',
      name: cbdc.centralBank,
    },
    areaServed: {
      '@type': 'Country',
      name: cbdc.country,
    },
  };

  return (
    <>
      <JsonLd data={breadcrumbsSchema} />
      <JsonLd data={productSchema} />

      <div className="flex flex-col min-h-screen bg-background text-foreground">
        <main className="flex-1 pb-16" data-cbdc-page>
          <article className="site-container py-10 sm:py-14">
            <DetailPageHeader
              breadcrumbs={[
                { href: '/', label: 'Home' },
                { href: '/cbdcs', label: 'CBDC Tracker' },
              ]}
              icon={
                <div className="flex h-full w-full items-center justify-center rounded-md border border-border/60 bg-muted/40 text-3xl select-none">
                  <span aria-hidden="true">{flag}</span>
                </div>
              }
              title={displayCurrency}
              subtitle={
                <p className="text-base font-medium text-muted-foreground">
                  {cbdc.country} · {cbdc.centralBank}
                </p>
              }
              metadata={
                <>
                  <div className="flex min-w-0 items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                    <span>{cbdc.status}</span>
                  </div>
                  <div className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                    <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{cbdc.type}</span>
                  </div>
                  <div className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                    <Cpu className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{cbdc.dlt}</span>
                  </div>
                  {cbdc.announcementYear && (
                    <div className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                      <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{cbdc.announcementYear}</span>
                    </div>
                  )}
                </>
              }
              actions={
                announcementHref ? (
                  <DetailPrimaryActionLink
                    href={announcementHref}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                  >
                    {sourceMeta.headerActionText}
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </DetailPrimaryActionLink>
                ) : undefined
              }
            />

            <section className="my-10 space-y-6">
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                Project Overview &amp; Research Analysis
              </h2>
              <CbdcOverviewBody cbdc={cbdc} />
            </section>

            <section className="my-10 border-t border-border/60 pt-8 space-y-6">
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                Technical Specifications &amp; Sources
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5 text-sm">
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Central Bank Issuer</dt>
                  <dd className="mt-1 font-medium text-foreground">{cbdc.centralBank}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Development Stage</dt>
                  <dd className="mt-1 font-medium text-foreground">{cbdc.status}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Distribution Scope</dt>
                  <dd className="mt-1 font-medium text-foreground">{cbdc.type} CBDC</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Target Users</dt>
                  <dd className="mt-1 font-medium text-foreground">{targetUsersLabel}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Ledger Architecture</dt>
                  <dd className="mt-1 font-medium text-foreground">{cbdc.dlt}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Balance Model</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {cbdc.structure || 'Central Bank Ledger'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Operating Model</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {cbdc.governanceStructure ||
                      (typeLower.includes('retail')
                        ? 'Two-Tier Supervised Intermediation'
                        : 'Direct Wholesale Interbank Access')}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">Interoperability</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {cbdc.crossBorderProject ? 'Cross-Border Multi-Central Bank' : 'Domestic Settlement Focus'}
                  </dd>
                </div>
                {cbdc.announcementYear && (
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground">First Announced</dt>
                    <dd className="mt-1 font-medium text-foreground">{cbdc.announcementYear}</dd>
                  </div>
                )}
                {cbdc.verifiedOn && (
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground">Last Verified</dt>
                    <dd className="mt-1 font-medium text-foreground">{cbdc.verifiedOn}</dd>
                  </div>
                )}
                {cbdc.technologyName && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <dt className="text-xs font-medium text-muted-foreground">Reported Technology Stack</dt>
                    <dd className="mt-1 font-medium text-foreground">{cbdc.technologyName}</dd>
                  </div>
                )}
              </dl>

              {(whitepaperHref || announcementHref) && (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-sm">
                  {whitepaperHref && (
                    <a
                      href={whitepaperHref}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex items-center gap-1.5 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                    >
                      Concept Note / Technical Whitepaper
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {announcementHref && (
                    <a
                      href={announcementHref}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex items-center gap-1.5 font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                    >
                      {sourceMeta.sourceName || 'Primary Source'} Reference
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </section>

            {announcementHref ? (
              <DirectoryDisclaimer
                variant="grant"
                entityName={`${cbdc.digitalCurrency} (${cbdc.country})`}
                outboundUrl={announcementHref}
              />
            ) : (
              <DirectoryDisclaimer variant="generic" />
            )}

            {related.length > 0 && (
              <section className="mt-12 space-y-4 border-t pt-8">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-foreground">
                    Related Central Bank Digital Currencies
                  </h2>
                  <Button asChild variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-foreground">
                    <Link href="/cbdcs" prefetch={false} className="flex items-center gap-1">
                      <span>All Projects</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {related.map((item) => (
                    <CbdcCard key={item.id} cbdc={item} />
                  ))}
                </div>
              </section>
            )}
          </article>
        </main>
      </div>
    </>
  );
}
