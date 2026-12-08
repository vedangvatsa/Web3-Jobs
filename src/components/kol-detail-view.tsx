import { getKolBySlug, kolAvatarUrl } from '@/lib/kol';
import { CompanyLogo } from '@/components/company-logo';
import { MapPin, Mic2 } from 'lucide-react';
import { notFound } from 'next/navigation';
import type { BreadcrumbList, Person, WithContext } from 'schema-dts';
import { OutboundLink } from '@/components/tracking/outbound-link';
import { XBrandIcon } from '@/components/x-brand-icon';
import { DetailPageHeader } from '@/components/detail-page-header';
import { getImageVariants } from '@/lib/responsive-images-server';

export async function KolDetailView({ slug }: { slug: string }) {
  const kol = await getKolBySlug(slug);

  if (!kol) {
    notFound();
  }

  const avatarSrc = kolAvatarUrl(kol);
  const imageVariants = getImageVariants(avatarSrc);
  const social = kol.socialLinks;
  const xUrl = social?.twitter ?? (kol.xHandle ? `https://x.com/${kol.xHandle.replace(/^@/, '')}` : undefined);

  const personSchema: WithContext<Person> = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: kol.name,
    description: kol.shortDescription || kol.description.slice(0, 160),
    url: `https://hashtagweb3.com/${kol.slug}`,
    ...(kol.location && { homeLocation: kol.location }),
    ...(xUrl && { sameAs: [xUrl] }),
    ...(avatarSrc && { image: avatarSrc }),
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
                  faviconUrl={null}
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
                  {kol.xHandle && (
                    <OutboundLink
                      href={xUrl!}
                      label={`${kol.name} on X`}
                      className="flex min-w-0 max-w-full items-center gap-1.5 hover:text-foreground"
                    >
                      <XBrandIcon className="h-4 w-4 shrink-0" />
                      <span className="truncate">@{kol.xHandle.replace(/^@/, '')}</span>
                    </OutboundLink>
                  )}
                </>
              }
              footer={
                kol.description ? (
                  <p className="text-sm leading-relaxed text-muted-foreground break-words [overflow-wrap:anywhere] whitespace-pre-line">
                    {kol.description}
                  </p>
                ) : null
              }
            />
          </article>
        </main>
      </div>
    </>
  );
}