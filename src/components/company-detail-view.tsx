import { getCompanyBySlug } from '@/lib/companies';
import {
  FAVICON_FIRST_SLUGS,
  resolveCompanyLogo,
  getCompanyFaviconUrl,
  getCompanyFaviconUrlBySlug,
} from '@/lib/company-logo';
import { CompanyLogo } from '@/components/company-logo';
import { Briefcase, ExternalLink, Linkedin } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Organization, BreadcrumbList, WithContext } from 'schema-dts';
import { CompanyViewTracker } from '@/components/tracking/company-view-tracker';
import { OutboundLink } from '@/components/tracking/outbound-link';
import { JobCard } from '@/components/job-card';
import { getJobSlug } from '@/lib/job-slugs';
import { XBrandIcon } from '@/components/x-brand-icon';
import { CrunchbaseBrandIcon } from '@/components/crunchbase-brand-icon';
import { DetailPageHeader } from '@/components/detail-page-header';
import { getImageVariants } from '@/lib/responsive-images-server';

export async function CompanyDetailView({ slug }: { slug: string }) {
  const company = await getCompanyBySlug(slug);

  if (!company) {
    notFound();
  }

  // Override display name when the company website belongs to a known brand alias
  const displayName = (() => {
    try {
      if (company.website) {
        const host = new URL(company.website.startsWith('http') ? company.website : `https://${company.website}`).hostname;
        if (host.includes('offchainlabs.com')) return 'Offchain Labs';
      }
    } catch { /* ignore */ }
    return company.name;
  })();

  const websiteHostname = (() => {
    if (!company.website) return null;
    try {
      return new URL(company.website.startsWith('http') ? company.website : `https://${company.website}`).hostname.replace(/^www\./, '');
    } catch {
      return null;
    }
  })();

  // Per-company override: Circle shows its circle.com favicon here.
  // (The homepage "companies like" strip keeps using the file logo.)
  const logoFile = resolveCompanyLogo(company.slug);
  const favicon =
    getCompanyFaviconUrl(company.website) ?? getCompanyFaviconUrlBySlug(company.slug);
  const preferFavicon = FAVICON_FIRST_SLUGS.has(company.slug) && !!favicon;
  const logoSrc = preferFavicon ? favicon : logoFile;
  const faviconUrl = preferFavicon ? logoFile : favicon;
  const imageVariants = getImageVariants(logoSrc);
  const social = company.socialLinks;

  const organizationSchema: WithContext<Organization> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: displayName,
    ...(company.website && { url: company.website }),
    ...(company.description && { description: company.description }),
    ...((social?.linkedin || social?.twitter || social?.crunchbase || social?.github) && { sameAs: [social.linkedin, social.twitter, social.crunchbase, social.github].filter(Boolean) as string[] }),
    ...(logoSrc && { logo: new URL(logoSrc, 'https://hashtagweb3.com').href }),
  };

  const breadcrumbSchema: WithContext<BreadcrumbList> = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://hashtagweb3.com' },
      { '@type': 'ListItem', position: 2, name: 'Companies', item: 'https://hashtagweb3.com/companies' },
      { '@type': 'ListItem', position: 3, name: displayName, item: `https://hashtagweb3.com/${company.slug}` },
    ],
  };

  return (
    <>
      <CompanyViewTracker slug={company.slug} name={displayName} jobCount={company.jobCount} />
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
                { href: '/companies', label: 'Companies' },
              ]}
              currentPageLabel={displayName}
              icon={
                <CompanyLogo logoSrc={logoSrc} faviconUrl={faviconUrl} imageVariants={imageVariants} name={displayName} size="h-full w-full" />
              }
              title={displayName}
              metadata={
                <>
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Briefcase className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {company.jobCount} role{company.jobCount !== 1 ? 's' : ''}
                  </span>
                  {company.website && websiteHostname && (
                    <OutboundLink
                      href={company.website}
                      label={`${displayName} website`}
                      className="flex min-w-0 max-w-full items-center gap-1.5 hover:text-foreground"
                    >
                      <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{websiteHostname}</span>
                    </OutboundLink>
                  )}
                  {(social?.linkedin || social?.twitter || social?.crunchbase || social?.github) && (
                    <span className="inline-flex shrink-0 items-center gap-1">
                      {social.linkedin && (
                        <OutboundLink
                          href={social.linkedin}
                          label={`${displayName} on LinkedIn`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Linkedin className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="sr-only">{displayName} on LinkedIn</span>
                        </OutboundLink>
                      )}
                      {social.twitter && (
                        <OutboundLink
                          href={social.twitter}
                          label={`${displayName} on X`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <XBrandIcon className="h-4 w-4 shrink-0" />
                          <span className="sr-only">{displayName} on X</span>
                        </OutboundLink>
                      )}
                      {social.crunchbase && (
                        <OutboundLink
                          href={social.crunchbase}
                          label={`${displayName} on Crunchbase`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <CrunchbaseBrandIcon className="h-4 w-4 shrink-0" />
                          <span className="sr-only">{displayName} on Crunchbase</span>
                        </OutboundLink>
                      )}
                      {social.github && (
                        <OutboundLink
                          href={social.github}
                          label={`${displayName} on GitHub`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 shrink-0" aria-hidden="true">
                            <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                          </svg>
                          <span className="sr-only">{displayName} on GitHub</span>
                        </OutboundLink>
                      )}
                    </span>
                  )}
                </>
              }
              footer={
                company.description ? (
                  <p className="text-sm leading-relaxed text-muted-foreground break-words [overflow-wrap:anywhere]">
                    {company.description}
                  </p>
                ) : undefined
              }
            />

            <section className="mt-8 min-w-0 sm:mt-10">
              <h2 className="mb-4 text-lg font-bold tracking-tight">Open roles</h2>
              {company.jobs.length > 0 ? (
                <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0">
                  {company.jobs.map((job) => (
                    <JobCard key={getJobSlug(job)} job={job} logoUrl={logoSrc} faviconUrl={faviconUrl} imageVariants={imageVariants} />
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border bg-card/50 p-6 text-center sm:p-12">
                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Briefcase className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">No open roles currently listed</h3>
                  <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                    {displayName} has no active job postings on Hashtag Web3 at this time. Check back soon or explore open roles across other top Web3 companies.
                  </p>
                  <div className="mt-6">
                    <Link
                      href="/jobs"
                      className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                    >
                      Browse All Web3 Jobs
                    </Link>
                  </div>
                </div>
              )}
            </section>
          </article>
        </main>
      </div>
    </>
  );
}
