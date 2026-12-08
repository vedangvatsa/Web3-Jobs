
import React from 'react';
import { getArticle, getAllArticles } from '@/lib/articles';
import { getNewsListingItems } from '@/lib/news';
import { getTerm, getAllTerms } from '@/lib/glossary';
import { getResourceByCanonicalSlug, getAllResourcePages } from '@/lib/pseo';
import { notFound, permanentRedirect, redirect } from 'next/navigation';
import { classifySlug } from '@/lib/slug-classifier';
import { getCompanyBySlug, getCompanies, hasPublishedCompanyProfile } from '@/lib/companies';
import { CompanyDetailView } from '@/components/company-detail-view';
import { getInvestorBySlug } from '@/lib/investors';
import { InvestorDetailView } from '@/components/investor-detail-view';
import { getKolBySlug } from '@/lib/kol';
import { KolDetailView } from '@/components/kol-detail-view';
import Image from 'next/image';
import Link from 'next/link';
import { Metadata } from 'next';
import type { Article as ArticleSchema, BreadcrumbList, WithContext } from 'schema-dts';
import {
  buildArticleBreadcrumbStructuredData,
  buildArticleStructuredData,
  getArticleSchemaIssues,
} from '@/lib/article-structured-data';
import { ArticleContent } from '@/components/article-content';
import { ArticleImageCaption } from '@/components/article-image-caption';
import { RelatedArticles } from '@/components/related-articles';
import { ResourcePageView } from '@/components/pseo/resource-page-view';
import { Suspense } from 'react';
import { addInternalLinksToContent, generateDefinedTermSchema, generateGlossaryMetaDescription, extractFAQSchema, extractHowToSchema } from '@/lib/seo-utils';
import { seoSocialTitle, seoTitleSegment } from '@/lib/seo-title';
import { GlossaryViewTracker } from '@/components/tracking/glossary-view-tracker';
import { ArticleViewTracker } from '@/components/tracking/article-view-tracker';
import { NewsEditorialNotice } from '@/components/news-editorial-notice';
import { PageHeader } from "@/components/page-header";
import { PageShell } from "@/components/page-shell";
import { CtaBanner } from "@/components/cta-banner";
import { getEventSlug, getEventEcosystems, getEventDatePill, formatEventDate, formatEventLocation } from '@/lib/events';
import { getEventExternalUrl } from '@/lib/event-external-url';
import { getEventListItem } from '@/lib/event-public';
import { buildGoogleEventSchema, getGoogleEventSchemaIssues } from '@/lib/event-schema';
import { getEventDisplayLocation, getEventVenueLabel } from '@/lib/event-address';
import { resolveEventGuide } from '@/lib/event-guide-store';
import { buildEventMetaDescription } from '@/lib/event-editorial-facts';
import { hasCuratedEventGuide } from '@/lib/event-page-quality';
import { JsonLd } from '@/components/json-ld';
import { EventHeroImage } from '@/components/event-cover';
import { EventCard } from '@/components/event-card';
import { EventGuideContent } from '@/components/event-guide-content';
import { EventVenueAddresses } from '@/components/event-venue-addresses';
import { DetailPageHeader } from '@/components/detail-page-header';
import { EventSideEvents } from '@/components/token2049-side-events';
import { DirectoryDisclaimer } from '@/components/directory-disclaimer';
import { getEventBySlug, getEvents, getRelatedEvents } from '@/lib/events-server';
import { getGrantById } from '@/lib/grants';
import { GrantDetailView } from '@/components/grants/grant-detail-view';
import { getFreeCryptoApiBySlug } from '@/lib/free-crypto-apis';
import { FreeCryptoApiDetailView } from '@/components/free-crypto-apis/free-crypto-api-detail-view';
import { getCbdcBySlug } from '@/lib/cbdcs';
import { CbdcDetailView } from '@/components/cbdcs/cbdc-detail-view';
import { buildCbdcOverview, getCbdcDisplayCurrency } from '@/lib/cbdc-display';
import { buildCbdcOgImageUrl, cbdcOgImageAlt } from '@/lib/cbdc-og';
import { Button } from '@/components/ui/button';
import { DetailPrimaryActionLink } from '@/components/primary-action-link';
import { Calendar, MapPin, ExternalLink, ArrowRight } from 'lucide-react';
import {
  buildUniqueJobMetaDescription,
  buildJobDetailContentHtml,
  buildSynthesizedJobContent,
  getOrFetchRawJobContent,
  jobPageShouldIndex,
  getAllJobsWithSlugs,
  getJobBySlug,
  resolveJobSlug,
} from '@/lib/job-guides';
import { ensureDescriptionShardLoaded } from '@/lib/job-description-shard-loader';
import { JobDetailView } from '@/components/job-detail-view';
import { FAVICON_FIRST_SLUGS, resolveCompanyLogo, getCompanyFaviconUrl, getCompanyFaviconUrlBySlug } from '@/lib/company-logo';
import { getCompanySlug } from '@/lib/job-slugs';
import { buildJobOgImageUrl, buildArticleOgImageUrl, buildCompanyOgImageUrl, resolveEventOgImageUrl } from '@/lib/job-og';
import { getSocialImageInfo } from '@/lib/social-image-info';
import { getImageVariants } from '@/lib/responsive-images-server';
import { ResponsiveImage } from '@/components/responsive-image';
import { PopupDetailPage } from '@/components/popup-detail-page';
import { getPopupBySlug } from '@/lib/popups';
import { getPopupPath, popupPageMetadata, resolvePopupForPathSegment, resolvePopupSlug } from '@/lib/popup-seo';
import { learnRoutes, resolveLearnRoute } from '@/lib/learn-routes';
import { learnPageMetadata } from '@/lib/learn-meta';
import LearnLessonPage from '@/components/learn-lesson-page';
import LearnCoursePage from '@/components/learn-course-page';
import NomadCityPage from '@/components/nomads/city-guide';
import { getNomadCity } from '@/lib/nomads/server';
import { nomadMetadata } from '@/lib/nomads/metadata';


type ArticlePageProps = {
 params: Promise<{
  slug: string;
 }>;
};


export const dynamic = 'force-static';
export const dynamicParams = true;
export const revalidate = 3600;

// Prebuild only the finite learning set. Jobs, events, articles, and CBDC
// profiles stay on-demand ISR. Returning a catalog here blows the 300-route
// prerender budget and fails the Firebase build.
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return learnRoutes.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  if (getNomadCity(slug)) return nomadMetadata(`/${slug}`);
  const learningRoute = resolveLearnRoute(slug);
  if (learningRoute) return learnPageMetadata(learningRoute);
  const slugType = classifySlug(slug);

  if (slugType === 'event') {
    const event = await getEventBySlug(slug);
    if (event) {
      const siteUrl = 'https://hashtagweb3.com';
      const eventSlug = getEventSlug(event);
      const canonicalUrl = `${siteUrl}/${eventSlug}`;
      const title = seoTitleSegment(event.name);
      const ogTitle = seoSocialTitle(event.name);
      const description = buildEventMetaDescription(event, hasCuratedEventGuide(event));
      const socialImage = await getSocialImageInfo(resolveEventOgImageUrl(event, siteUrl));
      const ogImageUrl = socialImage.url;
      return {
        title,
        description,
        metadataBase: new URL(siteUrl),
        alternates: {
          canonical: canonicalUrl,
        },
        openGraph: {
          type: 'website',
          siteName: 'Hashtag Web3',
          title: ogTitle,
          description,
          url: canonicalUrl,
          images: [
            {
              url: ogImageUrl,
              width: socialImage.width,
              height: socialImage.height,
              alt: event.name,
              type: socialImage.type,
            },
          ],
        },
        twitter: {
          card: 'summary_large_image',
          title: ogTitle,
          description,
          site: '@hashtag_web3',
          images: [ogImageUrl],
        },
      };
    }
  }

  if (slugType === 'investor') {
    const investor = await getInvestorBySlug(slug);
    if (investor) {
      const titleSeg = `${investor.name} - Web3 Investor`;
      const description = investor.shortDescription || investor.description.slice(0, 160);
      const canonicalUrl = `https://hashtagweb3.com/${investor.slug}`;
      const isIndexable = investor.description.length >= 160 && investor.investmentCount >= 3;
      return {
        title: seoTitleSegment(titleSeg),
        description,
        alternates: { canonical: canonicalUrl },
        robots: isIndexable ? { index: true, follow: true } : { index: false, follow: true },
        openGraph: {
          type: 'website',
          title: seoSocialTitle(titleSeg),
          description,
          url: canonicalUrl,
        },
        twitter: {
          card: 'summary_large_image',
          title: seoSocialTitle(titleSeg),
          description,
        },
      };
    }
  }

  if (slugType === 'kol') {
    const kol = await getKolBySlug(slug);
    if (kol) {
      const titleSeg = `${kol.name} - Web3 KOL`;
      const description = kol.shortDescription || kol.description.slice(0, 160);
      const canonicalUrl = `https://hashtagweb3.com/${kol.slug}`;
      const isIndexable = kol.description.length >= 160;
      return {
        title: seoTitleSegment(titleSeg),
        description,
        alternates: { canonical: canonicalUrl },
        robots: isIndexable ? { index: true, follow: true } : { index: false, follow: true },
        openGraph: {
          type: 'profile',
          title: seoSocialTitle(titleSeg),
          description,
          url: canonicalUrl,
        },
        twitter: {
          card: 'summary_large_image',
          title: seoSocialTitle(titleSeg),
          description,
        },
      };
    }
  }

  if (slugType === 'company') {
    const companyMeta = await getCompanyBySlug(slug);
    if (companyMeta) {
      const siteUrl = 'https://hashtagweb3.com';
      const canonicalUrl = `${siteUrl}/${companyMeta.slug}`;
      const socialImage = await getSocialImageInfo(buildCompanyOgImageUrl(companyMeta, siteUrl));
      const ogImageUrl = socialImage.url;
      const rawDesc = companyMeta.description
        || `Browse ${companyMeta.jobCount} open positions at ${companyMeta.name} on Hashtag Web3.`;
      const desc = rawDesc.length > 155 ? rawDesc.slice(0, 152) + '...' : rawDesc;

      const companyTitleSegment = `${companyMeta.name} Jobs`;
      const companySocialTitle = seoSocialTitle(companyTitleSegment);
      return {
        title: seoTitleSegment(companyTitleSegment),
        description: desc,
        robots: companyMeta.jobCount >= 2 || await hasPublishedCompanyProfile(companyMeta.slug)
          ? undefined
          : { index: false, follow: true },
        alternates: { canonical: canonicalUrl },
        openGraph: {
          type: 'website',
          title: companySocialTitle,
          description: desc,
          url: canonicalUrl,
          images: [{ ...socialImage, alt: companySocialTitle }],
        },
        twitter: {
          card: 'summary_large_image',
          title: companySocialTitle,
          description: desc,
          images: [ogImageUrl],
        },
      };
    }
  }

  if (slugType === 'popup') {
    const popupSlug = resolvePopupSlug(slug);
    const popupMeta = getPopupBySlug(popupSlug);
    if (popupMeta && slug === popupSlug) {
      return popupPageMetadata(popupMeta);
    }
  }

  if (slugType === 'glossary') {
    const term = await getTerm(slug);
    if (term) {
      const siteUrl = 'https://hashtagweb3.com';
      const termUrl = `${siteUrl}/${term.slug}`;
      const metaDescription = generateGlossaryMetaDescription(term);
      const ogImageUrl = `${siteUrl}/og-image.png`;
      
      const termSocialTitle = seoSocialTitle(term.term);
      return {
        title: seoTitleSegment(term.term),
        description: metaDescription,
        keywords: [term.term, ...(term.synonyms || []), term.category, 'web3', 'crypto', 'blockchain', 'glossary'],
        alternates: {
          canonical: termUrl,
        },
        openGraph: {
          title: termSocialTitle,
          description: metaDescription,
          url: termUrl,
          type: 'article',
          images: [{ url: ogImageUrl, width: 1200, height: 630, alt: term.term }],
        },
        twitter: {
          card: 'summary_large_image',
          title: termSocialTitle,
          description: metaDescription,
          images: [ogImageUrl],
        },
      };
    }
  }

  if (slugType === 'resource') {
    const resource = getResourceByCanonicalSlug(slug);
    if (resource) {
      const siteUrl = 'https://hashtagweb3.com';
      const resourceUrl = `${siteUrl}/${resource.seo.canonicalSlug}`;
      const ogImageUrl = `${siteUrl}/og-image.png`;
      const resourceSocialTitle = seoSocialTitle(resource.seo.title);
      return {
        title: seoTitleSegment(resource.seo.title),
        description: resource.seo.description,
        keywords: resource.seo.keywords,
        alternates: { canonical: resourceUrl },
        openGraph: {
          title: resourceSocialTitle,
          description: resource.seo.description,
          type: 'article',
          url: resourceUrl,
          images: [{ url: ogImageUrl, width: 1200, height: 630, alt: resource.seo.title }],
        },
        twitter: {
          card: 'summary_large_image',
          title: resourceSocialTitle,
          description: resource.seo.description,
          images: [ogImageUrl],
        },
      };
    }
  }

  if (slugType === 'article') {
    const article = await getArticle(slug);
    if (article) {
      const siteUrl = 'https://hashtagweb3.com';
      const articleUrl = `${siteUrl}/${article.slug}`;
      const socialImage = await getSocialImageInfo(buildArticleOgImageUrl(article, siteUrl));
      const ogImageUrl = socialImage.url;

      const keywords = [
        'web3', 'crypto', 'blockchain',
        article.title,
        article.category,
        ...(article['data-ai-hint'] ? [article['data-ai-hint']] : []),
      ].filter((v, i, a) => a.indexOf(v) === i);

      const truncatedTitle = seoTitleSegment(article.title);
      const articleSocialTitle = seoSocialTitle(article.title);
      const truncatedDescription = article.description.length > 155 ? article.description.slice(0, 152) + '...' : article.description;

      return {
        title: truncatedTitle,
        description: truncatedDescription,
        ...(article.category === 'News' && { robots: { index: true, follow: true, 'max-image-preview': 'large' as const } }),
        keywords: keywords,
        alternates: {
          canonical: articleUrl,
        },
        openGraph: {
          title: articleSocialTitle,
          description: article.description,
          type: 'article',
          url: articleUrl,
          images: [
            {
              ...socialImage,
              alt: `${article.title} - Hashtag Web3`,
            },
          ],
        },
        twitter: {
          card: 'summary_large_image',
          title: articleSocialTitle,
          description: article.description,
          images: [ogImageUrl],
        },
      };
    }
  }

  if (slugType === 'job') {
    const jobResolution = await resolveJobSlug(slug);
    const jobMeta = jobResolution.job;
    if (!jobMeta) {
      // Known job-shaped URL with no catalog hit — soft 404 metadata only.
      // Do not fall through to article probes (extra IO) before notFound.
      notFound();
    }
    await ensureDescriptionShardLoaded(jobMeta);
    await getOrFetchRawJobContent(jobMeta);
    const siteUrl = 'https://hashtagweb3.com';
    const canonicalSlug = jobResolution.canonicalSlug || jobMeta.slug || slug;
    const canonicalUrl = `${siteUrl}/${canonicalSlug}`;
    const jobTitleSegment = `${jobMeta.title} at ${jobMeta.company}`;
    const title = seoTitleSegment(jobTitleSegment);
    const socialTitle = seoSocialTitle(jobTitleSegment);
    const description = buildUniqueJobMetaDescription(jobMeta);
    const socialImage = await getSocialImageInfo(buildJobOgImageUrl(
      { ...jobMeta, slug: canonicalSlug },
      siteUrl,
    ));
    const ogImageUrl = socialImage.url;
    const previewHtml = buildSynthesizedJobContent(jobMeta);
    const hasVerifiedContent = await jobPageShouldIndex(jobMeta, previewHtml);
    return {
      title,
      description,
      metadataBase: new URL(siteUrl),
      alternates: { canonical: canonicalUrl },
      robots: hasVerifiedContent ? { index: true, follow: true } : { index: false, follow: true },
      openGraph: {
        title: socialTitle,
        description,
        url: canonicalUrl,
        type: 'website',
        siteName: 'Hashtag Web3',
        images: [
          {
            ...socialImage,
            alt: socialTitle,
          },
        ],
      },
      twitter: {
        card: 'summary_large_image',
        title: socialTitle,
        description,
        site: '@hashtag_web3',
        creator: '@hashtag_web3',
        images: [
          {
            ...socialImage,
            alt: socialTitle,
          },
        ],
      },
    };
  }

  // Final fallback
  if (slug.includes('.')) {
    notFound();
  }

  const articleFallback = await getArticle(slug);
  if (articleFallback) {
    const siteUrl = 'https://hashtagweb3.com';
    const articleUrl = `${siteUrl}/${articleFallback.slug}`;
    const socialImage = await getSocialImageInfo(buildArticleOgImageUrl(articleFallback, siteUrl));
    const ogImageUrl = socialImage.url;
    return {
      title: articleFallback.title,
      description: articleFallback.description,
      alternates: { canonical: articleUrl },
      openGraph: {
        title: articleFallback.title,
        description: articleFallback.description,
        url: articleUrl,
        images: [socialImage],
      },
    };
  }

  const popupFallback = getPopupBySlug(resolvePopupSlug(slug));
  if (popupFallback) {
    return popupPageMetadata(popupFallback);
  }

  if (slugType === 'grant') {
    const grant = getGrantById(slug);
    if (grant) {
      const siteUrl = 'https://hashtagweb3.com';
      const canonicalUrl = `${siteUrl}/${grant.id}`;
      const grantTitleSegment = grant.name;
      const grantSocialTitle = seoSocialTitle(grantTitleSegment);
      const description = `Apply for ${grant.name} by ${grant.provider}.${
        grant.amount ? ` Funding value: ${grant.amount}.` : ''
      } Learn about eligibility, requirements, milestone benefits, and application guidelines.`;

      return {
        title: seoTitleSegment(grantTitleSegment),
        description,
        alternates: {
          canonical: canonicalUrl,
        },
        openGraph: {
          type: 'article',
          title: grantSocialTitle,
          description,
          url: canonicalUrl,
          images: [
            {
              url: 'https://hashtagweb3.com/og/pages/grants.png',
              width: 1200,
              height: 630,
              alt: grant.name,
            },
          ],
        },
        twitter: {
          card: 'summary_large_image',
          title: grantSocialTitle,
          description,
          images: ['https://hashtagweb3.com/og/pages/grants.png'],
        },
      };
    }
  }

  if (slugType === 'api') {
    const api = getFreeCryptoApiBySlug(slug);
    if (api) {
      const siteUrl = 'https://hashtagweb3.com';
      const canonicalUrl = `${siteUrl}/${api.slug}`;
      const titleSegment = `${api.name} Free API`;
      const socialTitle = seoSocialTitle(titleSegment);
      const description = `${api.name} free crypto API limits: ${api.freeTier}. Check access requirements, rate limits, network coverage, and endpoints.`;

      return {
        title: seoTitleSegment(titleSegment),
        description,
        alternates: {
          canonical: canonicalUrl,
        },
        openGraph: {
          type: 'article',
          title: socialTitle,
          description,
          url: canonicalUrl,
          images: [
            {
              url: 'https://hashtagweb3.com/og-image-tools.png',
              width: 647,
              height: 296,
              alt: `${api.name} Free Crypto API`,
            },
          ],
        },
        twitter: {
          card: 'summary_large_image',
          title: socialTitle,
          description,
          images: ['https://hashtagweb3.com/og-image-tools.png'],
        },
      };
    }
  }

  if (slugType === 'cbdc') {
    const cbdc = getCbdcBySlug(slug);
    if (cbdc) {
      const siteUrl = 'https://hashtagweb3.com';
      const canonicalUrl = `${siteUrl}/${cbdc.slug}`;
      const displayCurrency = getCbdcDisplayCurrency(cbdc);
      const titleSegment = `${displayCurrency} (${cbdc.country}) CBDC`;
      const socialTitle = seoSocialTitle(titleSegment);
      const overview = buildCbdcOverview(cbdc);
      const description =
        overview.length > 320
          ? `${overview.slice(0, 297).trim()}…`
          : overview;
      const ogImageUrl = buildCbdcOgImageUrl(cbdc);
      const ogAlt = cbdcOgImageAlt({ displayCurrency, country: cbdc.country });

      return {
        title: seoTitleSegment(titleSegment),
        description,
        keywords: [
          `${displayCurrency} cbdc`,
          `${cbdc.country} digital currency`,
          `${cbdc.centralBank} cbdc`,
          `${cbdc.status.toLowerCase()} cbdc`,
          `${cbdc.type.toLowerCase()} cbdc`,
          'central bank digital currency',
        ],
        alternates: {
          canonical: canonicalUrl,
        },
        openGraph: {
          type: 'article',
          title: socialTitle,
          description,
          url: canonicalUrl,
          images: [{ url: ogImageUrl, width: 1200, height: 630, alt: ogAlt }],
        },
        twitter: {
          card: 'summary_large_image',
          title: socialTitle,
          description,
          images: [ogImageUrl],
        },
      };
    }
  }

  notFound();
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  if (getNomadCity(slug)) return <NomadCityPage slug={slug} />;
  const learningRoute = resolveLearnRoute(slug);
  if (learningRoute) return learningRoute.lesson
    ? <LearnLessonPage categorySlug={learningRoute.category} lessonSlug={learningRoute.lesson} />
    : <LearnCoursePage categorySlug={learningRoute.category} />;
  const slugType = classifySlug(slug);
  const articlesPromise = slugType === 'article' ? getAllArticles() : null;

  if (slugType === 'company') {
    const companyPage = await getCompanyBySlug(slug);
    if (!companyPage) notFound();
    if (slug !== companyPage.slug) {
      redirect(`/${companyPage.slug}`);
    }
    return <CompanyDetailView slug={companyPage.slug} />;
  }

  const popupAtRoot = resolvePopupForPathSegment(slug);
  if (popupAtRoot) {
    if (slug.toLowerCase() !== popupAtRoot.slug.toLowerCase()) {
      permanentRedirect(getPopupPath(popupAtRoot.slug));
    }
    return <PopupDetailPage popup={popupAtRoot} />;
  }

  if (slugType === 'job') {
    const resolved = await resolveJobSlug(slug);
    const job = resolved.job ?? null;
    if (!job) notFound();

    const canonicalSlug = resolved.canonicalSlug || job.slug;
    if (canonicalSlug && canonicalSlug.toLowerCase() !== slug.toLowerCase()) {
      permanentRedirect(`/${canonicalSlug}`);
    }
    const siteUrl = 'https://hashtagweb3.com';
    const companySlug = getCompanySlug(job.company);
    const [, company, contentHtml] = await Promise.all([
      ensureDescriptionShardLoaded(job),
      getCompanyBySlug(companySlug),
      buildJobDetailContentHtml(job),
    ]);
    const rawLogoFile = resolveCompanyLogo(companySlug);
    const rawFavicon = getCompanyFaviconUrl(company?.website) ?? getCompanyFaviconUrlBySlug(companySlug);
    const preferFavicon = FAVICON_FIRST_SLUGS.has(companySlug) && !!rawFavicon;
    const logoSrc = preferFavicon ? rawFavicon : rawLogoFile ?? rawFavicon;
    const faviconUrl = preferFavicon ? rawLogoFile : rawFavicon;
    return <JobDetailView job={job} contentHtml={contentHtml} company={company} siteUrl={siteUrl} logoSrc={logoSrc} faviconUrl={faviconUrl} />;
  }

  if (slugType === 'popup') {
    const popupSlug = resolvePopupSlug(slug);
    const popup = getPopupBySlug(popupSlug);
    if (!popup) notFound();
    if (slug !== popup.slug) {
      permanentRedirect(getPopupPath(popup.slug));
    }
    return <PopupDetailPage popup={popup} />;
  }

  // Grant page
  if (slugType === 'grant') {
    const grant = getGrantById(slug);
    if (!grant) notFound();
    if (slug !== grant.id) {
      permanentRedirect(`/${grant.id}`);
    }
    return <GrantDetailView grant={grant} />;
  }

  // API page
  if (slugType === 'api') {
    const api = getFreeCryptoApiBySlug(slug);
    if (!api) notFound();
    if (slug !== api.slug) {
      permanentRedirect(`/${api.slug}`);
    }
    return <FreeCryptoApiDetailView listing={api} />;
  }

  // CBDC page
  if (slugType === 'cbdc') {
    const cbdc = getCbdcBySlug(slug);
    if (!cbdc) notFound();
    if (slug !== cbdc.slug) {
      permanentRedirect(`/${cbdc.slug}`);
    }
    return <CbdcDetailView cbdc={cbdc} />;
  }

  // Investor page
  if (slugType === 'investor') {
    const investor = await getInvestorBySlug(slug);
    if (!investor) notFound();
    if (slug !== investor.slug) {
      permanentRedirect(`/${investor.slug}`);
    }
    return <InvestorDetailView slug={investor.slug} />;
  }

  // KOL page
  if (slugType === 'kol') {
    const kol = await getKolBySlug(slug);
    if (!kol) notFound();
    if (slug !== kol.slug) {
      permanentRedirect(`/${kol.slug}`);
    }
    return <KolDetailView slug={kol.slug} />;
  }

  // Event page
  if (slugType === 'event') {
    const event = await getEventBySlug(slug);
    if (!event) notFound();
    const siteUrl = 'https://hashtagweb3.com';
    const eventSlug = getEventSlug(event);
    if (slug !== eventSlug) {
      permanentRedirect(`/${eventSlug}`);
    }
    const editorial = await resolveEventGuide(event);
    const hasSpeakerSection = editorial.sections.some((section) =>
      /^(?:(?:announced|confirmed|published)(?:\s+\d{4})?\s+)?speakers?\b/i.test(section.heading.trim()),
    );
    const speakerSummary = hasSpeakerSection
      ? undefined
      : event.speakerDetails?.length
      ? event.speakerDetails
          .map((speaker) => {
            const detail = [speaker.title, speaker.organization].filter(Boolean).join(', ');
            return detail ? `${speaker.name} (${detail})` : speaker.name;
          })
          .join(', ')
      : editorial.speakers || event.speakers?.join(', ');
    const speakerFact = hasSpeakerSection
      ? undefined
      : event.speakerDetails?.length
      ? `${event.speakerDetails.length} speaker${event.speakerDetails.length === 1 ? '' : 's'} listed`
      : editorial.speakers
        ? editorial.speakers
        : event.speakers?.length
          ? `${event.speakers.length} speaker${event.speakers.length === 1 ? '' : 's'} announced`
          : undefined;
    const ticketPricing = event.price || editorial.ticketPricing;
    const expectedAttendance = editorial.expectedAttendance;
    const eventExternalUrl = getEventExternalUrl(event);
    const partnerOfferUrl = event.partnerOffer?.url
      ? getEventExternalUrl({ registrationUrl: event.partnerOffer.url, website: undefined, url: '' })
      : undefined;
    const allEvents = await getEvents();
    const relatedEvents = (await getRelatedEvents(event, 3, allEvents)).map(getEventListItem);
    const sideEvents = allEvents
      .filter((sideEvent) => sideEvent.id !== event.id && sideEvent.slug !== eventSlug && (sideEvent.sideEventFor?.includes(eventSlug) || (eventSlug === 'solana-breakpoint' && sideEvent.sideEventFor?.includes('breakpoint')) || (eventSlug === 'bbw' && sideEvent.sideEventFor?.includes('binance-blockchain-week'))))
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
      .map(getEventListItem);
    const eventTimeZone = event.timezone || (eventSlug === 'token2049' ? 'Asia/Singapore'
      : eventSlug === 'kbw' ? 'Asia/Seoul'
      : eventSlug === 'ibw' || eventSlug === 'devcon' ? 'Asia/Kolkata'
      : eventSlug === 'solana-breakpoint' ? 'Europe/London'
      : eventSlug === 'adfw' ? 'Asia/Dubai'
      : eventSlug === 'bbw' ? 'Asia/Bangkok'
      : 'UTC');

    const eventPageUrl = `${siteUrl}/${eventSlug}`;
    const eventImageUrl = resolveEventOgImageUrl(event, siteUrl);
    const eventSchema = buildGoogleEventSchema(event, {
      pageUrl: eventPageUrl,
      imageUrl: eventImageUrl,
    });

    // Schema.org Breadcrumbs
    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
        { '@type': 'ListItem', position: 2, name: 'Events', item: `${siteUrl}/events` },
        { '@type': 'ListItem', position: 3, name: event.name, item: `${siteUrl}/${eventSlug}` },
      ],
    };

    return (
      <>
        {eventSchema && <JsonLd data={eventSchema} />}
        <JsonLd data={breadcrumbSchema} />

        <div className="flex flex-col min-h-screen bg-background text-foreground">
          <main className="flex-1 pb-16" data-event-page data-event-schema={eventSchema ? 'eligible' : 'suppressed'} data-event-schema-reasons={!eventSchema ? getGoogleEventSchemaIssues(event).join(',') : undefined}>
            <article className="site-container py-10 sm:py-14">
              <DetailPageHeader
                breadcrumbs={[{ href: '/', label: 'Home' }, { href: '/events', label: 'Events' }]}
                icon={
                  <div className="flex h-full w-full flex-col items-center justify-center rounded-md border border-border/60 bg-muted/40 text-center">
                    <Calendar className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    <span className="mt-1 text-[10px] font-bold uppercase leading-none text-primary">
                      {getEventDatePill(event.startDate, event.timezone, event.eventStatus).month}
                    </span>
                    <span className="mt-0.5 text-base font-extrabold leading-none text-foreground">
                      {getEventDatePill(event.startDate, event.timezone, event.eventStatus).day}
                    </span>
                  </div>
                }
                title={event.name}
                metadata={
                  <>
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span>{event.eventStatus === 'EventPostponed' ? 'Postponed — new date to be announced' : formatEventDate(event.startDate, event.endDate, event.timezone)}</span>
                      </div>
                      {(() => {
                        const displayLocation = getEventDisplayLocation(event);
                        return (
                          <div className="flex min-w-0 items-start gap-1.5">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                            <div className="flex min-w-0 flex-col">
                              <span className="font-medium text-foreground break-words">{displayLocation.primary}</span>
                              {displayLocation.detail && (
                                <span className="text-xs text-muted-foreground break-words">{displayLocation.detail}</span>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                  </>
                }
                actions={
                  eventExternalUrl ? (
                    <DetailPrimaryActionLink href={eventExternalUrl} target="_blank" rel="noopener noreferrer nofollow">
                      Details
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </DetailPrimaryActionLink>
                  ) : undefined
                }
              />

              <EventHeroImage src={event.coverImage} name={event.name} imageVariants={getImageVariants(event.coverImage)} />
              <EventVenueAddresses event={event} />

              {/* Quick Facts Grid */}
              {(event.partnerOffer || ticketPricing || expectedAttendance || speakerFact) && (
                <div className="mt-8 grid gap-4 rounded-lg bg-muted/30 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  {event.partnerOffer && (
                    <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                      <span className="text-muted-foreground block text-xs font-semibold uppercase tracking-wider">Community offer</span>
                      {partnerOfferUrl ? (
                        <a href={partnerOfferUrl} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-foreground text-sm underline underline-offset-4">
                          {event.partnerOffer.text}
                        </a>
                      ) : (
                        <span className="font-semibold text-foreground text-sm">{event.partnerOffer.text}</span>
                      )}
                    </div>
                  )}
                  {ticketPricing && (
                    <div className="space-y-1 break-words">
                      <span className="text-muted-foreground block text-xs font-semibold uppercase tracking-wider">Ticket Pricing</span>
                      <span className="font-semibold text-foreground text-sm">{ticketPricing}</span>
                    </div>
                  )}
                  {speakerFact && (
                    <div className="space-y-1 break-words">
                      <span className="text-muted-foreground block text-xs font-semibold uppercase tracking-wider">Speakers</span>
                      <span className="font-semibold text-foreground text-sm">{speakerFact}</span>
                    </div>
                  )}
                  {expectedAttendance && (
                    <div className="space-y-1 break-words">
                      <span className="text-muted-foreground block text-xs font-semibold uppercase tracking-wider">Expected Attendance</span>
                      <span className="font-semibold text-foreground text-sm">{expectedAttendance}</span>
                    </div>
                  )}
                </div>
              )}

              <EventGuideContent
                editorial={editorial}
                speakerSummary={speakerSummary}
                officialUrl={eventExternalUrl}
              />

              {sideEvents.length > 0 && <EventSideEvents eventName={event.name} events={sideEvents} timeZone={eventTimeZone} />}
              <DirectoryDisclaimer
                variant="event"
                entityName={event.name}
                outboundUrl={eventExternalUrl}
              />

              {/* Related Events Section */}
              {relatedEvents.length > 0 && (
                <section className="mt-12 space-y-4 border-t pt-8">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-foreground">Related Upcoming Events</h2>
                    <Button asChild variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-foreground">
                      <Link href="/events" prefetch={false} className="flex items-center gap-1">
                        <span>All Events</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {relatedEvents.map((relEvent) => (
                      <EventCard key={relEvent.id} event={relEvent} />
                    ))}
                  </div>
                </section>
              )}

              {/* Community CTA */}
              <div className="mt-12 flex justify-center border-t pt-8">
                <Button asChild size="lg">
                  <a href="https://t.me/hashtagweb3" target="_blank" rel="noopener noreferrer">
                    Join Our Builder Community <ArrowRight className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              </div>
            </article>
          </main>
        </div>
      </>
    );
  }

  // Resource page
  if (slugType === 'resource') {
    const resource = getResourceByCanonicalSlug(slug);
    if (!resource) notFound();
    const siteUrl = 'https://hashtagweb3.com';
    const pageUrl = `${siteUrl}/${resource.seo.canonicalSlug}`;
    const articleSchema: WithContext<ArticleSchema> = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: resource.seo.title,
      description: resource.seo.description,
      url: pageUrl,
      datePublished: resource.meta.generatedAt,
      dateModified: resource.meta.generatedAt,
      author: { '@type': 'Organization', name: 'Hashtag Web3', url: siteUrl },
      publisher: {
        '@type': 'Organization',
        name: 'Hashtag Web3',
        url: siteUrl,
        logo: { '@type': 'ImageObject', url: `${siteUrl}/logo.png` },
      },
      mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
      keywords: resource.seo.keywords.join(', '),
    };
    const breadcrumbSchema: WithContext<BreadcrumbList> = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
        { '@type': 'ListItem', position: 2, name: 'Resources', item: `${siteUrl}/resources` },
        { '@type': 'ListItem', position: 3, name: resource.seo.title, item: pageUrl },
      ],
    };
    const nicheResources = getAllResourcePages().filter(
      (p) => p.meta.niche === resource.meta.niche && p.seo.canonicalSlug !== resource.seo.canonicalSlug
    );
    return (
      <>
        <JsonLd data={articleSchema} />
        <JsonLd data={breadcrumbSchema} />
        <ResourcePageView page={resource} nicheResources={nicheResources} />
      </>
    );
  }

  // Glossary term
  if (slugType === 'glossary') {
    const term = await getTerm(slug);
    if (!term) notFound();
    const siteUrl = 'https://hashtagweb3.com';
    const allTerms = await getAllTerms();
    const relatedTermsData = term.relatedTerms
      .map(relatedSlug => allTerms.find(t => t.slug === relatedSlug || t.term === relatedSlug))
      .filter((t): t is NonNullable<typeof t> => t != null);
    
    // Add internal links to content for related terms
    const enhancedContent = addInternalLinksToContent(term.content, term, allTerms);
    
    const definedTermSchema = generateDefinedTermSchema(term, siteUrl, relatedTermsData);
    
    const breadcrumbSchema: WithContext<BreadcrumbList> = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: siteUrl,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Glossary',
          item: `${siteUrl}/glossary`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: term.term,
          item: `${siteUrl}/${term.slug}`,
        },
      ],
    };
    
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <GlossaryViewTracker term={term.term} category={term.category} difficulty={term.difficulty} />
        <JsonLd data={definedTermSchema} />
        <JsonLd data={breadcrumbSchema} />
        <main className="flex-1">
          <div className="bg-background">
            <article className="site-container page-section">
              <header className="mb-8">
                <nav className="mb-8 flex flex-wrap gap-2 text-sm text-muted-foreground" aria-label="Breadcrumb">
                  <Link href="/" className="hover:text-foreground">Home</Link>
                  <span aria-hidden="true">/</span>
                  <Link href="/glossary" className="hover:text-foreground">Glossary</Link>
                  <span aria-hidden="true">/</span>
                  <span className="text-foreground">{term.term}</span>
                </nav>
                <PageHeader title={term.term} align="left" className="mb-0" />
                <p className="text-xl text-muted-foreground mb-4">
                  {term.description}
                </p>
              </header>
              
              {term.image && (
                <div className="relative w-full aspect-[21/9] overflow-hidden rounded-lg mb-8">
                  <Image
                    src={term.image}
                    alt={term.imageAlt || term.term}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, 900px"
                    priority
                  />
                </div>
              )}
              
              <div 
                className="prose prose-base dark:prose-invert max-w-none prose-headings:font-bold prose-a:text-primary prose-a:underline"
                dangerouslySetInnerHTML={{ __html: enhancedContent }}
              />
            </article>
          </div>
        </main>
      </div>
    );
  }

  // Article or fallback
  if (slug.includes('.')) {
    notFound();
  }

  let article = await getArticle(slug);
  if (!article) {
    const popup = getPopupBySlug(resolvePopupSlug(slug));
    if (popup) {
      return <PopupDetailPage popup={popup} />;
    }
    notFound();
  }
  const allArticles = articlesPromise ? await articlesPromise : await getAllArticles();

 const siteUrl = 'https://hashtagweb3.com';

  const isNews = article.category === 'News';
  const newsItems = isNews ? await getNewsListingItems() : undefined;

 const faqSchema = article.rawContent ? extractFAQSchema(article.rawContent) : null;
 const howToSchema = article.rawContent ? extractHowToSchema(article.rawContent, article.title, article.description) : null;

  const articleStructured = {
    slug: article.slug,
    title: article.title,
    description: article.description,
    category: article.category,
    image: article.image,
    publishedDate: article.publishedDate,
    lastUpdated: article.lastUpdated,
    'data-ai-hint': article['data-ai-hint'],
  };
  const articleSchema = buildArticleStructuredData(articleStructured, siteUrl);
  const articleSchemaIssues = getArticleSchemaIssues(articleStructured);
  const breadcrumbSchema = buildArticleBreadcrumbStructuredData(articleStructured, siteUrl);

 return (
    <div
      className="flex flex-col min-h-screen bg-background"
      data-article-page
      data-article-schema={articleSchema ? 'eligible' : 'suppressed'}
      data-article-schema-reasons={!articleSchema ? articleSchemaIssues.join(',') : undefined}
    >
      <ArticleViewTracker slug={article.slug} title={article.title} category={article.category} />
      {articleSchema && <JsonLd data={articleSchema} />}
      <JsonLd data={breadcrumbSchema} />
      {faqSchema && <JsonLd data={faqSchema} />}
      {howToSchema && <JsonLd data={howToSchema} />}
      <main className="flex-1">
        <PageShell>
          <article className="w-full">
            <Suspense fallback={<div className="py-12 text-center text-muted-foreground">Loading article...</div>}>
              {/* Header: title and subtitle */}
               <header className="mb-10 text-center">
                 <h1 className="mx-auto max-w-5xl text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-foreground leading-[1.2] text-balance break-normal mb-4">
                   {article.title}
                 </h1>

                 {article.description && (
                   <p className="mx-auto max-w-4xl text-base sm:text-lg text-muted-foreground leading-relaxed mt-3">
                     {article.description}
                   </p>
                )}
              </header>

              {/* Featured Image. SVG heroes (data charts) must not be cropped:
                  object-cover would slice their edges, so they render
                  contained on a muted backdrop instead. */}
              {/* Featured Image - render if explicitly defined in frontmatter */}
              {article.image && !article.image.includes('picsum.photos') && !article.image.includes('/api/og?') && (
                <>
                  <div className="relative w-full aspect-[16/9] sm:aspect-[2/1] max-h-[380px] overflow-hidden rounded-xl border border-border/70 shadow-none mb-2 bg-muted/30">
                    <ResponsiveImage
                      src={article.image}
                      variants={getImageVariants(article.image)}
                      alt={`${article.title} - Hashtag Web3 article cover`}
                       className={`absolute inset-0 h-full w-full ${article.imageFit === 'contain' || article.image.toLowerCase().endsWith('.svg') ? 'object-contain p-4' : 'object-cover'}`}
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 800px, 900px"
                      loading="eager"
                      fetchPriority="high"
                      data-ai-hint={`${article['data-ai-hint'] || ''}`}
                    />
                  </div>
                  {(article.imageCaption || article.imageCreditUrl) ? (
                    <ArticleImageCaption
                      caption={article.imageCaption}
                      creditUrl={article.imageCreditUrl}
                    />
                  ) : (
                    <div className="mb-8" />
                  )}
                </>
              )}

              {isNews && <NewsEditorialNotice />}
              {/* Prose Content */}
              <ArticleContent content={article.content} tweetEmbeds={article.tweetEmbeds} className="mb-12" />

              {/* In-article CTA */}
            <CtaBanner
              variant={isNews ? 'news' : 'jobs'}
              title={isNews ? undefined : 'Looking for a Web3 Job?'}
              description={isNews ? undefined : 'Explore thousands of verified blockchain, DeFi, and crypto roles on the #1 Web3 job board.'}
              className="my-12"
            />
            </Suspense>
          </article>

          {/* Related Articles with symmetrical grid */}
          <Suspense fallback={null}>
            <RelatedArticles
              allArticles={allArticles}
               currentCategory={article.category}
               currentSlug={article.slug}
               newsItems={newsItems}
             />
          </Suspense>
        </PageShell>
      </main>
    </div>
  );
}
