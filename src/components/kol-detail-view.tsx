import {
  getKolBySlug,
  getKolImportSource,
  getRelatedKolSummaries,
  kolAvatarSources,
  parseKolCrunchbaseCount,
  parseKolCrunchbaseNameList,
  resolveKolPrimaryOrgSiteSlug,
} from '@/lib/kol';
import { getCompanyBySlug } from '@/lib/companies';
import { CompanyLogo } from '@/components/company-logo';
import { Building2, ExternalLink, Linkedin, MapPin, Mic2 } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { BreadcrumbList, Person, WithContext } from 'schema-dts';
import { OutboundLink } from '@/components/tracking/outbound-link';
import { XBrandIcon } from '@/components/x-brand-icon';
import { CrunchbaseBrandIcon } from '@/components/crunchbase-brand-icon';
import { DetailPageHeader } from '@/components/detail-page-header';
import { getImageVariants } from '@/lib/responsive-images-server';

async function resolveOrgSiteHref(orgName: string): Promise<string | null> {
  const slug = resolveKolPrimaryOrgSiteSlug(orgName);
  if (!slug) return null;
  const company = await getCompanyBySlug(slug);
  return company && company.jobCount > 0 ? `/${slug}` : null;
}

async function mapNameLinks(names: string[], limit: number) {
  return Promise.all(
    names.slice(0, limit).map(async (name) => ({
      name,
      href: await resolveOrgSiteHref(name),
    })),
  );
}

function EntityChipList({ items }: { items: Array<{ name: string; href: string | null }> }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map(({ name, href }) =>
        href ? (
          <Link
            key={name}
            href={href}
            prefetch={false}
            className="inline-flex items-center rounded-md border border-border/70 bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:border-foreground/40 transition-colors"
          >
            {name}
          </Link>
        ) : (
          <span
            key={name}
            className="inline-flex items-center rounded-md border border-border/60 bg-muted/40 px-3 py-1.5 text-sm text-muted-foreground"
          >
            {name}
          </span>
        ),
      )}
    </div>
  );
}

export async function KolDetailView({ slug }: { slug: string }) {
  const kol = await getKolBySlug(slug);

  if (!kol) {
    notFound();
  }

  const source = getKolImportSource(kol.slug);
  const { logoSrc: avatarSrc, faviconUrl: avatarFallback } = kolAvatarSources(kol);
  const absoluteAvatar =
    avatarSrc && avatarSrc.startsWith('/') ? `https://hashtagweb3.com${avatarSrc}` : avatarSrc;
  const imageVariants = getImageVariants(avatarSrc);
  const social = kol.socialLinks;
  const xUrl = social?.twitter ?? (kol.xHandle ? `https://x.com/${kol.xHandle.replace(/^@/, '')}` : undefined);

  const foundedCount = parseKolCrunchbaseCount(source?.foundedOrgs);
  const investmentCount = parseKolCrunchbaseCount(source?.investments);
  const personRank = (() => {
    const raw = source?.personRank?.trim();
    if (!raw || raw === '-') return null;
    const n = Number.parseInt(raw.replace(/,/g, ''), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  })();

  const foundedNames = parseKolCrunchbaseNameList(source?.foundedOrgs);
  const investmentNames = parseKolCrunchbaseNameList(source?.investments);

  const primaryOrg = source?.primaryOrganization?.trim() || '';
  const jobTitle = source?.jobTitle?.trim() || '';
  const primaryOrgUrl = source?.primaryOrgUrl?.trim() || '';
  const orgSiteHref = primaryOrg ? await resolveOrgSiteHref(primaryOrg) : null;

  const [foundedLinks, investmentLinks, relatedKols] = await Promise.all([
    mapNameLinks(foundedNames, 24),
    mapNameLinks(investmentNames, 48),
    getRelatedKolSummaries(kol.slug, 8),
  ]);

  const metrics: Array<{ label: string; value: string; detail?: string }> = [];
  if (foundedCount != null && foundedCount > 0) {
    metrics.push({ label: 'Founded organizations', value: foundedCount.toLocaleString('en-US') });
  } else if (foundedNames.length > 0) {
    metrics.push({ label: 'Founded organizations', value: foundedNames.length.toLocaleString('en-US') });
  }
  if (investmentCount != null && investmentCount > 0) {
    metrics.push({ label: 'Investments', value: investmentCount.toLocaleString('en-US') });
  } else if (investmentNames.length > 0) {
    metrics.push({ label: 'Investments', value: investmentNames.length.toLocaleString('en-US') });
  }
  if (personRank != null && personRank < 999_999_999) {
    metrics.push({
      label: 'Crunchbase person rank',
      value: `#${personRank.toLocaleString('en-US')}`,
      detail: 'Among people on Crunchbase',
    });
  }

  const narrativeBio = kol.description?.trim() || '';
  const showCurrentRole = Boolean(primaryOrg || jobTitle);

  const personSchema: WithContext<Person> = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: kol.name,
    description: kol.shortDescription || narrativeBio.slice(0, 160),
    url: `https://hashtagweb3.com/${kol.slug}`,
    ...(kol.location && { homeLocation: kol.location }),
    ...((social?.linkedin || social?.twitter || social?.crunchbase || xUrl) && {
      sameAs: [social?.linkedin, social?.twitter ?? xUrl, social?.crunchbase].filter(Boolean) as string[],
    }),
    ...(absoluteAvatar && { image: absoluteAvatar }),
    ...(jobTitle && { jobTitle }),
    ...(primaryOrg && { worksFor: { '@type': 'Organization', name: primaryOrg } }),
  };

  const breadcrumbSchema: WithContext<BreadcrumbList> = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://hashtagweb3.com' },
      { '@type': 'ListItem', position: 2, name: 'KOLs', item: 'https://hashtagweb3.com/kol' },
      { '@type': 'ListItem', position: 3, name: kol.name, item: `https://hashtagweb3.com/${kol.slug}` },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personSchema) }}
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
                { href: '/kol', label: 'KOLs' },
              ]}
              currentPageLabel={kol.name}
              icon={
                <CompanyLogo
                  logoSrc={avatarSrc}
                  faviconUrl={avatarFallback}
                  imageVariants={imageVariants}
                  name={kol.name}
                  size="h-full w-full rounded-full object-cover"
                />
              }
              title={kol.name}
              metadata={
                <>
                  {kol.kolType && (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Mic2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {kol.kolType}
                    </span>
                  )}
                  {kol.location && (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {kol.location}
                    </span>
                  )}
                  {(social?.linkedin || xUrl || social?.crunchbase) && (
                    <span className="inline-flex shrink-0 items-center gap-1">
                      {social?.linkedin && (
                        <OutboundLink
                          href={social.linkedin}
                          label={`${kol.name} on LinkedIn`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Linkedin className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="sr-only">{kol.name} on LinkedIn</span>
                        </OutboundLink>
                      )}
                      {xUrl && (
                        <OutboundLink
                          href={xUrl}
                          label={`${kol.name} on X`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <XBrandIcon className="h-4 w-4 shrink-0" />
                          <span className="sr-only">{kol.name} on X</span>
                        </OutboundLink>
                      )}
                      {social?.crunchbase && (
                        <OutboundLink
                          href={social.crunchbase}
                          label={`${kol.name} on Crunchbase`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <CrunchbaseBrandIcon className="h-4 w-4 shrink-0" />
                          <span className="sr-only">{kol.name} on Crunchbase</span>
                        </OutboundLink>
                      )}
                    </span>
                  )}
                </>
              }
            />

            <section className="mt-8 space-y-6">
              {metrics.length > 0 && (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
                  {metrics.map((m) => (
                    <div key={m.label} className="rounded-lg border border-border/70 bg-card p-4">
                      <p className="text-xs text-muted-foreground">{m.label}</p>
                      <p className="mt-1 text-lg font-semibold text-foreground">{m.value}</p>
                      {m.detail ? (
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{m.detail}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}

              {showCurrentRole && (
                <div className="rounded-lg border border-border/70 bg-card p-5">
                  <h2 className="text-base font-semibold text-foreground mb-3">Current role</h2>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <p className="font-medium text-foreground break-words">
                        {jobTitle && primaryOrg ? (
                          <>
                            {jobTitle} at{' '}
                            {orgSiteHref ? (
                              <Link href={orgSiteHref} prefetch={false} className="hover:underline">
                                {primaryOrg}
                              </Link>
                            ) : (
                              primaryOrg
                            )}
                          </>
                        ) : jobTitle ? (
                          jobTitle
                        ) : orgSiteHref ? (
                          <Link href={orgSiteHref} prefetch={false} className="hover:underline">
                            {primaryOrg}
                          </Link>
                        ) : (
                          primaryOrg
                        )}
                      </p>
                    </div>
                    {primaryOrgUrl ? (
                      <OutboundLink
                        href={primaryOrgUrl}
                        label={`${primaryOrg || kol.name} organization on Crunchbase`}
                        className="inline-flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                      >
                        <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Crunchbase org</span>
                      </OutboundLink>
                    ) : null}
                  </div>
                </div>
              )}

              {foundedLinks.length > 0 && (
                <div className="rounded-lg border border-border/70 bg-card p-5">
                  <h2 className="text-base font-semibold text-foreground mb-3">Founded organizations</h2>
                  <EntityChipList items={foundedLinks} />
                </div>
              )}

              {investmentLinks.length > 0 && (
                <div className="rounded-lg border border-border/70 bg-card p-5">
                  <h2 className="text-base font-semibold text-foreground mb-3">Portfolio & investments</h2>
                  <EntityChipList items={investmentLinks} />
                </div>
              )}

              {narrativeBio && (
                <div className="rounded-lg border border-border/70 bg-card p-5">
                  <h2 className="text-base font-semibold text-foreground mb-3">Background</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground break-words [overflow-wrap:anywhere] whitespace-pre-line">
                    {narrativeBio}
                  </p>
                </div>
              )}

              <div className="rounded-lg border border-border/70 bg-card p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-foreground">
                    {relatedKols.length > 0 ? 'Related KOLs' : 'More profiles'}
                  </h2>
                  <Link href="/kol" prefetch={false} className="text-sm font-medium text-primary hover:underline">
                    Browse all KOLs &rarr;
                  </Link>
                </div>
                {relatedKols.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {relatedKols.map((peer) => (
                      <Link
                        key={peer.slug}
                        href={`/${peer.slug}`}
                        prefetch={false}
                        className="inline-flex items-center rounded-md border border-border/70 bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:border-foreground/40 transition-colors"
                      >
                        {peer.name}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            </section>
          </article>
        </main>
      </div>
    </>
  );
}