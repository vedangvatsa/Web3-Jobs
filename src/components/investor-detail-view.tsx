import { formatUsdCompact, getInvestorBySlug } from '@/lib/investors';
import { resolvePortfolioCompanySlug } from '@/lib/portfolio-company-slug';
import { getCompanyBySlug } from '@/lib/companies';
import {
  FAVICON_FIRST_SLUGS,
  resolveCompanyLogo,
  getCompanyFaviconUrl,
  getCompanyFaviconUrlBySlug,
} from '@/lib/company-logo';
import { CompanyLogo } from '@/components/company-logo';
import { JobCard } from '@/components/job-card';
import { getJobSlug } from '@/lib/job-slugs';
import { Briefcase, Building2, Calendar, ExternalLink, Linkedin, MapPin } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Organization, BreadcrumbList, WithContext } from 'schema-dts';
import { OutboundLink } from '@/components/tracking/outbound-link';
import { XBrandIcon } from '@/components/x-brand-icon';
import { CrunchbaseBrandIcon } from '@/components/crunchbase-brand-icon';
import { DetailPageHeader } from '@/components/detail-page-header';
import { getImageVariants } from '@/lib/responsive-images-server';

export async function InvestorDetailView({ slug }: { slug: string }) {
  const investor = await getInvestorBySlug(slug);

  if (!investor) {
    notFound();
  }

  const websiteHostname = (() => {
    if (!investor.website) return null;
    try {
      return new URL(investor.website.startsWith('http') ? investor.website : `https://${investor.website}`).hostname.replace(/^www\./, '');
    } catch {
      return null;
    }
  })();

  const logoKey = investor.companySlug || investor.slug;
  const rawLogo = resolveCompanyLogo(logoKey);
  const rawFavicon = investor.faviconUrl ?? null;
  const preferFavicon = FAVICON_FIRST_SLUGS.has(logoKey) && !!rawFavicon;
  const logoSrc = preferFavicon ? rawFavicon : rawLogo;
  const faviconUrl = preferFavicon ? rawLogo : rawFavicon;
  const imageVariants = getImageVariants(logoSrc);
  const social = investor.socialLinks;
  const totalDeployedLabel = formatUsdCompact(investor.totalFundingUsd);
  const foundedYear = investor.foundedDate ? investor.foundedDate.slice(0, 4) : null;
  const hiringCompany = investor.companySlug ? await getCompanyBySlug(investor.companySlug) : undefined;

  const portfolioCompanySlugs = Array.from(
    new Set(
      (investor.portfolioCompanies ?? [])
        .map((item) => resolvePortfolioCompanySlug(item))
        .filter((s): s is string => Boolean(s)),
    ),
  );
  const portfolioCompaniesFull = await Promise.all(
    portfolioCompanySlugs.map((cSlug) => getCompanyBySlug(cSlug)),
  );

  const portfolioJobsWithMedia: Array<{
    job: NonNullable<typeof hiringCompany>['jobs'][number];
    logoUrl: string | null;
    faviconUrl: string | null;
    imageVariants: ReturnType<typeof getImageVariants>;
  }> = [];
  const seenJobSlugs = new Set<string>();

  for (const pc of portfolioCompaniesFull) {
    if (!pc || pc.jobs.length === 0) continue;
    const pcRawLogo = resolveCompanyLogo(pc.slug);
    const pcRawFav = getCompanyFaviconUrl(pc.website) ?? getCompanyFaviconUrlBySlug(pc.slug);
    const pcPreferFav = FAVICON_FIRST_SLUGS.has(pc.slug) && !!pcRawFav;
    const pcLogo = pcPreferFav ? pcRawFav : pcRawLogo ?? pcRawFav;
    const pcFav = pcPreferFav ? pcRawLogo : pcRawFav;
    const pcVariants = getImageVariants(pcLogo);
    for (const job of pc.jobs) {
      const jSlug = getJobSlug(job);
      if (seenJobSlugs.has(jSlug)) continue;
      seenJobSlugs.add(jSlug);
      portfolioJobsWithMedia.push({
        job,
        logoUrl: pcLogo,
        faviconUrl: pcFav,
        imageVariants: pcVariants,
      });
    }
  }

  portfolioJobsWithMedia.sort((a, b) => (b.job.date || '').localeCompare(a.job.date || ''));
  const totalPortfolioJobs = portfolioJobsWithMedia.length;
  const displayedPortfolioJobs = portfolioJobsWithMedia.slice(0, 24);

  const organizationSchema: WithContext<Organization> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: investor.name,
    ...(investor.website && { url: investor.website }),
    ...(investor.description && { description: investor.description }),
    ...((social?.linkedin || social?.twitter || social?.crunchbase) && {
      sameAs: [social.linkedin, social.twitter, social.crunchbase].filter(Boolean) as string[],
    }),
    ...(logoSrc && { logo: new URL(logoSrc, 'https://hashtagweb3.com').href }),
  };

  const breadcrumbSchema: WithContext<BreadcrumbList> = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://hashtagweb3.com' },
      { '@type': 'ListItem', position: 2, name: 'Investors', item: 'https://hashtagweb3.com/investors' },
      { '@type': 'ListItem', position: 3, name: investor.name, item: `https://hashtagweb3.com/${investor.slug}` },
    ],
  };

  const metrics: Array<{ label: string; value: string; detail?: string }> = [
    { label: 'Investments', value: investor.investmentCount.toLocaleString('en-US') },
    ...(investor.leadInvestmentCount > 0 ? [{ label: 'Lead Investments', value: investor.leadInvestmentCount.toLocaleString('en-US') }] : []),
    ...(investor.portfolioCount > 0 ? [{ label: 'Portfolio Companies', value: investor.portfolioCount.toLocaleString('en-US') }] : []),
    ...(investor.exitsCount > 0 ? [{ label: 'Exits', value: investor.exitsCount.toLocaleString('en-US') }] : []),
    ...(investor.fundsCount > 0 ? [{ label: 'Funds', value: investor.fundsCount.toLocaleString('en-US') }] : []),
    ...(totalDeployedLabel ? [{ label: 'Total Funding Deployed', value: totalDeployedLabel }] : []),
    ...(investor.investorRank > 0 && investor.investorRank < 9999999
      ? [
          {
            label: 'Crunchbase investor rank',
            value: `#${investor.investorRank.toLocaleString('en-US')}`,
            detail: 'Among investors on Crunchbase',
          },
        ]
      : []),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <div className="flex min-w-0 flex-col min-h-screen">
        <main className="min-w-0 flex-grow overflow-x-clip">
          <article className="site-container min-w-0 py-8 sm:py-14">
            <DetailPageHeader
              breadcrumbs={[
                { href: '/', label: 'Home' },
                { href: '/investors', label: 'Investors' },
              ]}
              currentPageLabel={investor.name}
              icon={
                <CompanyLogo logoSrc={logoSrc} faviconUrl={faviconUrl} imageVariants={imageVariants} name={investor.name} size="h-full w-full" />
              }
              title={investor.name}
              metadata={
                <>
                  {investor.investorType && (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {investor.investorType}
                    </span>
                  )}
                  {investor.location && (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {investor.location}
                    </span>
                  )}
                  {foundedYear && /^\d{4}$/.test(foundedYear) && (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Founded {foundedYear}
                    </span>
                  )}
                  {investor.website && websiteHostname && (
                    <OutboundLink
                      href={investor.website}
                      label={`${investor.name} website`}
                      className="flex min-w-0 max-w-full items-center gap-1.5 hover:text-foreground"
                    >
                      <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{websiteHostname}</span>
                    </OutboundLink>
                  )}
                  {(social?.linkedin || social?.twitter || social?.crunchbase) && (
                    <span className="inline-flex shrink-0 items-center gap-1">
                      {social.linkedin && (
                        <OutboundLink
                          href={social.linkedin}
                          label={`${investor.name} on LinkedIn`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Linkedin className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="sr-only">{investor.name} on LinkedIn</span>
                        </OutboundLink>
                      )}
                      {social.twitter && (
                        <OutboundLink
                          href={social.twitter}
                          label={`${investor.name} on X`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <XBrandIcon className="h-4 w-4 shrink-0" />
                          <span className="sr-only">{investor.name} on X</span>
                        </OutboundLink>
                      )}
                      {social.crunchbase && (
                        <OutboundLink
                          href={social.crunchbase}
                          label={`${investor.name} on Crunchbase`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <CrunchbaseBrandIcon className="h-4 w-4 shrink-0" />
                          <span className="sr-only">{investor.name} on Crunchbase</span>
                        </OutboundLink>
                      )}
                    </span>
                  )}
                </>
              }
              footer={
                investor.description ? (
                  <p className="text-sm leading-relaxed text-muted-foreground break-words [overflow-wrap:anywhere] whitespace-pre-line">
                    {investor.description}
                  </p>
                ) : undefined
              }
            />

            <section className="mt-8 space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
                {metrics.map((m) => (
                  <div key={m.label} className="rounded-lg border border-border/70 bg-card p-4">
                    <p className="text-xs text-muted-foreground">{m.label}</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{m.value}</p>
                    {m.detail ? <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{m.detail}</p> : null}
                  </div>
                ))}
              </div>

              {((investor.focusSectors && investor.focusSectors.length > 0) ||
                (investor.investmentStages && investor.investmentStages.length > 0)) && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {investor.focusSectors && investor.focusSectors.length > 0 && (
                    <div className="rounded-lg border border-border/70 bg-card p-5">
                      <h2 className="text-base font-semibold text-foreground mb-3">Focus Sectors</h2>
                      <div className="flex flex-wrap gap-2">
                        {investor.focusSectors.map((sector) => (
                          <span
                            key={sector}
                            className="inline-flex items-center rounded-md border border-border/60 bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground"
                          >
                            {sector}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {investor.investmentStages && investor.investmentStages.length > 0 && (
                    <div className="rounded-lg border border-border/70 bg-card p-5">
                      <h2 className="text-base font-semibold text-foreground mb-3">Investment Stages</h2>
                      <div className="flex flex-wrap gap-2">
                        {investor.investmentStages.map((stage) => (
                          <span
                            key={stage}
                            className="inline-flex items-center rounded-md border border-border/60 bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground"
                          >
                            {stage}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {investor.coInvestors && investor.coInvestors.length > 0 && (
                <div className="rounded-lg border border-border/70 bg-card p-5">
                  <h2 className="text-base font-semibold text-foreground mb-3">Frequent Co-Investors</h2>
                  <div className="flex flex-wrap gap-2">
                    {investor.coInvestors.map((co) => (
                      <Link
                        key={co.slug}
                        href={`/${co.slug}`}
                        prefetch={false}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:border-foreground/40 transition-colors"
                      >
                        <span>{co.name}</span>
                        <span className="text-xs text-muted-foreground">({co.deals})</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {investor.portfolioCompanies && investor.portfolioCompanies.length > 0 && (
                <div className="rounded-lg border border-border/70 bg-card p-5">
                  <h2 className="text-base font-semibold text-foreground mb-3">
                    Notable Web3 Portfolio Companies
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {investor.portfolioCompanies.map((item) => {
                      const portfolioSlug = resolvePortfolioCompanySlug(item);
                      return portfolioSlug ? (
                        <Link
                          key={item.name}
                          href={`/${portfolioSlug}`}
                          prefetch={false}
                          className="inline-flex items-center rounded-md border border-border/70 bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:border-foreground/40 transition-colors"
                        >
                          {item.name}
                        </Link>
                      ) : (
                        <span
                          key={item.name}
                          className="inline-flex items-center rounded-md border border-border/60 bg-muted/40 px-3 py-1.5 text-sm text-muted-foreground"
                        >
                          {item.name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {displayedPortfolioJobs.length > 0 && (
                <section className="pt-2 min-w-0">
                  <div className="mb-4 flex items-center justify-between gap-4">
                    <h2 className="text-lg font-bold tracking-tight">
                      Open roles at portfolio companies ({totalPortfolioJobs})
                    </h2>
                    {totalPortfolioJobs > displayedPortfolioJobs.length && (
                      <Link
                        href="/jobs"
                        prefetch={false}
                        className="text-sm font-medium text-primary hover:underline shrink-0"
                      >
                        Browse all Web3 jobs &rarr;
                      </Link>
                    )}
                  </div>
                  <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0">
                    {displayedPortfolioJobs.map(({ job, logoUrl, faviconUrl: jFav, imageVariants: jVariants }) => (
                      <JobCard
                        key={getJobSlug(job)}
                        job={job}
                        logoUrl={logoUrl}
                        faviconUrl={jFav}
                        imageVariants={jVariants}
                      />
                    ))}
                  </div>
                </section>
              )}

              {hiringCompany && hiringCompany.jobCount > 0 && (
                <div className="rounded-lg border border-border/70 bg-card p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-foreground">{investor.name} is hiring on Hashtag Web3</p>
                    <p className="text-sm text-muted-foreground">
                      {hiringCompany.jobCount} open {hiringCompany.jobCount === 1 ? 'role' : 'roles'} currently listed
                    </p>
                  </div>
                  <Link
                    href={`/${hiringCompany.slug}`}
                    prefetch={false}
                    className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors shrink-0"
                  >
                    <Briefcase className="h-4 w-4" aria-hidden="true" />
                    View Open Roles
                  </Link>
                </div>
              )}
            </section>
          </article>
        </main>
      </div>
    </>
  );
}
