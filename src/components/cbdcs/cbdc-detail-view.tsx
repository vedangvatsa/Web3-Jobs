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
import { ExternalLink, ArrowRight, Cpu, Layers, Landmark, Calendar, Globe, FileText, Newspaper } from 'lucide-react';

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

export function CbdcDetailView({ cbdc }: { cbdc: CbdcProfile }) {
  const flag = getCountryFlag(cbdc.country);
  const displayCurrency = getCbdcDisplayCurrency(cbdc);
  const overview = buildCbdcOverview(cbdc);
  const overviewParagraphs = overview.split(/\n\n+/).filter(Boolean);
  const sourceMeta = resolveCbdcSource(cbdc.announcementLink, cbdc.centralBank);
  const related = getRelatedCbdcs(cbdc, 3);
  const siteUrl = 'https://hashtagweb3.com';
  const canonicalUrl = `${siteUrl}/${cbdc.slug}`;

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
                cbdc.announcementLink ? (
                  <DetailPrimaryActionLink
                    href={cbdc.announcementLink}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                  >
                    {sourceMeta.headerActionText}
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </DetailPrimaryActionLink>
                ) : undefined
              }
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 my-10">
              <div className="md:col-span-2 space-y-6">
                <div className="rounded-xl border border-border/70 bg-card p-6 shadow-none">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground mb-3">
                    Project Overview & Strategic Motives
                  </h2>
                  <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
                    {overviewParagraphs.map((paragraph) => (
                      <p key={paragraph.slice(0, 48)}>{paragraph}</p>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-border/70 bg-card p-6 shadow-none">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground mb-4">
                    Technical & Distribution Specifications
                  </h2>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                      <dt className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
                        Underlying Architecture
                      </dt>
                      <dd className="font-semibold text-foreground mt-1 flex items-center gap-1.5">
                        <Cpu className="h-4 w-4 text-primary shrink-0" />
                        {cbdc.dlt}
                      </dd>
                    </div>

                    <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                      <dt className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
                        Distribution Category
                      </dt>
                      <dd className="font-semibold text-foreground mt-1 flex items-center gap-1.5">
                        <Layers className="h-4 w-4 text-primary shrink-0" />
                        {cbdc.type} CBDC
                      </dd>
                    </div>

                    <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                      <dt className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
                        Interoperability Scope
                      </dt>
                      <dd className="font-semibold text-foreground mt-1 flex items-center gap-1.5">
                        <Globe className="h-4 w-4 text-primary shrink-0" />
                        {cbdc.crossBorderProject
                          ? 'Cross-Border Multi-Central Bank'
                          : 'Domestic Clearing & Settlement'}
                      </dd>
                    </div>

                    <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                      <dt className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
                        Central Bank Issuer
                      </dt>
                      <dd className="font-semibold text-foreground mt-1 flex items-center gap-1.5 truncate">
                        <Landmark className="h-4 w-4 text-primary shrink-0" />
                        <span className="truncate">{cbdc.centralBank}</span>
                      </dd>
                    </div>

                    {cbdc.technologyName ? (
                      <div className="p-3 rounded-lg bg-muted/30 border border-border/50 sm:col-span-2">
                        <dt className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
                          Reported Technology
                        </dt>
                        <dd className="font-semibold text-foreground mt-1">{cbdc.technologyName}</dd>
                      </div>
                    ) : null}

                    {cbdc.structure ? (
                      <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                        <dt className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
                          Ledger Structure
                        </dt>
                        <dd className="font-semibold text-foreground mt-1">{cbdc.structure}</dd>
                      </div>
                    ) : null}

                    {cbdc.governanceStructure ? (
                      <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                        <dt className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">
                          Governance Model
                        </dt>
                        <dd className="font-semibold text-foreground mt-1">{cbdc.governanceStructure}</dd>
                      </div>
                    ) : null}
                  </dl>

                  {cbdc.whitepaperLink ? (
                    <div className="mt-4">
                      <Button asChild variant="outline" size="sm" className="gap-1.5">
                        <a href={cbdc.whitepaperLink} target="_blank" rel="noopener noreferrer nofollow">
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          Whitepaper / technical paper
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="space-y-6">
                <div className="rounded-xl border border-border/70 bg-card p-6 shadow-none space-y-4">
                  <h3 className="font-semibold text-foreground text-base">Key Facts</h3>
                  <div className="space-y-3 text-sm divide-y divide-border/60">
                    <div className="pt-2 first:pt-0">
                      <span className="text-xs text-muted-foreground block">Country</span>
                      <span className="font-medium text-foreground">{cbdc.country}</span>
                    </div>
                    <div className="pt-2">
                      <span className="text-xs text-muted-foreground block">Current Stage</span>
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        {cbdc.status}
                      </span>
                    </div>
                    <div className="pt-2">
                      <span className="text-xs text-muted-foreground block">Target Users</span>
                      <span className="font-medium text-foreground">
                        {cbdc.type === 'Retail'
                          ? 'General Public & Commercial Merchants'
                          : 'Financial Institutions & Interbank Settlement'}
                      </span>
                    </div>
                  </div>

                  {cbdc.announcementLink && (
                    <div className="pt-3 border-t border-border space-y-1.5">
                      <Button asChild className="w-full gap-1.5" size="sm">
                        <a href={cbdc.announcementLink} target="_blank" rel="noopener noreferrer nofollow">
                          {sourceMeta.isPdf ? (
                            <FileText className="h-3.5 w-3.5" />
                          ) : sourceMeta.isGovOrCentralBank ? (
                            <Landmark className="h-3.5 w-3.5" />
                          ) : (
                            <Newspaper className="h-3.5 w-3.5" />
                          )}
                          {sourceMeta.keyFactsActionText}
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                      {sourceMeta.destinationNote && (
                        <p className="text-[11px] text-center text-muted-foreground truncate">
                          {sourceMeta.destinationNote}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {cbdc.announcementLink ? (
              <DirectoryDisclaimer
                variant="grant"
                entityName={`${cbdc.digitalCurrency} (${cbdc.country})`}
                outboundUrl={cbdc.announcementLink}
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
