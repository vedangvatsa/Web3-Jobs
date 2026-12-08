import { MetadataRoute } from 'next';
import { getAllArticles } from '@/lib/articles';
import { getAllTerms, getAllCategorySlugs } from '@/lib/glossary';
import { getCompanies } from '@/lib/companies';
import { getInvestors } from '@/lib/investors';
import { getKols } from '@/lib/kol';
import { getPopupSlugs } from '@/lib/popups';
import { getAllResourcePages } from '@/lib/pseo/resources';
import { getCategories, getLessons } from '@/lib/learn';
import { getCoursePath, getLessonPath } from '@/lib/learn-routes';
import { getAllJobsWithSlugs } from '@/lib/job-guides';
import { getEvents } from '@/lib/events-server';
import { getEventSlug } from '@/lib/events';
import { nomadRoutes } from '@/lib/nomads/metadata';
import { getAllCbdcSlugs } from '@/lib/cbdcs';
import { getGrantsSync } from '@/lib/grants';
import { getFreeCryptoApisSync } from '@/lib/free-crypto-apis';

const siteUrl = 'https://hashtagweb3.com';

function canonicalizeUrl(url: string): string {
 const withoutFragmentOrQuery = url.split(/[?#]/, 1)[0];
 return withoutFragmentOrQuery === siteUrl
  ? siteUrl
  : withoutFragmentOrQuery.replace(/\/+$/, '');
}

/**
 * A number of content collections share the root-level slug namespace. Keep
 * the first route from the explicit collection order below, then sort the
 * canonical URLs so sitemap output is stable across filesystem/API ordering.
 */
function uniqueRoutes(routes: MetadataRoute.Sitemap): MetadataRoute.Sitemap {
 const routesByUrl = new Map<string, MetadataRoute.Sitemap[number]>();

 for (const route of routes) {
  const url = canonicalizeUrl(route.url);
  if (!routesByUrl.has(url)) {
   routesByUrl.set(url, { ...route, url });
  }
 }

 return [...routesByUrl.values()].sort((a, b) => a.url.localeCompare(b.url));
}

// Stable fallback date used when content files carry no explicit date field.
// Update this when a significant batch of content is published or revised.
const CONTENT_FALLBACK_DATE = new Date('2026-04-27');

// Static routes that change on a known schedule. lastModified reflects the
// last time the page layout or copy was meaningfully updated.
const staticRoutes: MetadataRoute.Sitemap = [
 {
  url: siteUrl,
  lastModified: new Date(),
  changeFrequency: 'daily',
  priority: 1.0,
 },
 {
  url: `${siteUrl}/jobs`,
  lastModified: new Date(),
  changeFrequency: 'daily',
  priority: 0.9,
 },
 {
  url: `${siteUrl}/blog`,
  lastModified: CONTENT_FALLBACK_DATE,
  changeFrequency: 'weekly',
  priority: 0.8,
 },
 {
  url: `${siteUrl}/glossary`,
  lastModified: CONTENT_FALLBACK_DATE,
  changeFrequency: 'weekly',
  priority: 0.7,
 },
 {
  url: `${siteUrl}/companies`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.8,
 },
 {
  url: `${siteUrl}/investors`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.8,
 },
 {
  url: `${siteUrl}/kol`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.8,
 },
 {
  url: `${siteUrl}/top100`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.9,
 },
 {
  url: `${siteUrl}/community`,
  lastModified: new Date(),
  changeFrequency: 'monthly',
  priority: 0.5,
 },
 {
  url: `${siteUrl}/learn`,
  lastModified: CONTENT_FALLBACK_DATE,
  changeFrequency: 'weekly',
  priority: 0.9,
 },
 {
  url: `${siteUrl}/news`,
  lastModified: new Date(),
  changeFrequency: 'daily',
  priority: 0.7,
 },
 {
  url: `${siteUrl}/developers`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.9,
 },
 {
  url: `${siteUrl}/llms.txt`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.8,
 },
 {
  url: `${siteUrl}/llms-full.txt`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.7,
 },
 {
  url: `${siteUrl}/cbdcs/llms.txt`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.6,
 },
 {
  url: `${siteUrl}/jobs/llms.txt`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.6,
 },
 {
  url: `${siteUrl}/learn/llms.txt`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.6,
 },
 {
  url: `${siteUrl}/developers/llms.txt`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.6,
 },
 {
  url: `${siteUrl}/api/llms.txt`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.5,
 },
 {
  url: `${siteUrl}/resources`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.6,
 },
 // Tool and utility pages
 {
  url: `${siteUrl}/salary-calculator`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.6,
 },
 {
  url: `${siteUrl}/resume-builder`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.6,
 },
 {
  url: `${siteUrl}/invoice-generator`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.5,
 },
 {
  url: `${siteUrl}/jd-builder`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.5,
 },
 {
  url: `${siteUrl}/web3-career-quiz`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.6,
 },
 {
  url: `${siteUrl}/interview-questions`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.6,
 },
 {
  url: `${siteUrl}/freelance-rates-by-industry`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.5,
 },
 {
  url: `${siteUrl}/visas`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.5,
 },
 {
  url: `${siteUrl}/popups`,
  lastModified: new Date(),
  changeFrequency: 'weekly',
  priority: 0.7,
 },
 {
  url: `${siteUrl}/remote-work-checklist`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.5,
 },
 // HR / employer tool pages
 {
  url: `${siteUrl}/employee-onboarding-checklist`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.4,
 },
 {
  url: `${siteUrl}/offer-letter-customizer`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.4,
 },
 {
  url: `${siteUrl}/employee-exit-survey`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.4,
 },
 {
  url: `${siteUrl}/interview-feedback-template`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.4,
 },
 {
  url: `${siteUrl}/employee-milestones-tracker`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.4,
 },
 {
  url: `${siteUrl}/employee-engagement-survey`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.4,
 },
 {
  url: `${siteUrl}/work-life-balance-survey`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.4,
 },
 {
  url: `${siteUrl}/company-culture-guide`,
  lastModified: new Date('2025-01-01'),
  changeFrequency: 'monthly',
  priority: 0.4,
 },
 // Trust Anchor & Developer Pages
 {
  url: `${siteUrl}/about`,
  lastModified: new Date(),
  changeFrequency: 'monthly',
  priority: 0.8,
 },
 {
  url: `${siteUrl}/contact`,
  lastModified: new Date(),
  changeFrequency: 'monthly',
  priority: 0.8,
 },
 {
  url: `${siteUrl}/privacy`,
  lastModified: new Date(),
  changeFrequency: 'monthly',
  priority: 0.7,
 },
  {
    url: `${siteUrl}/events`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: 0.8,
  },
  {
    url: `${siteUrl}/cbdcs`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: 0.8,
  },
  {
    url: `${siteUrl}/dashboard`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: 0.8,
  },
  {
    url: `${siteUrl}/hackathons`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: 0.8,
  },
  {
    url: `${siteUrl}/grants`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: 0.8,
  },
  {
    url: `${siteUrl}/cryptoapis`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: 0.8,
  },
];

export async function buildSitemapRoutes(): Promise<MetadataRoute.Sitemap> {
  const [articles, companies, glossaryTerms, categorySlugs, resourcePages, learnCategories, eventsList] = await Promise.all([
    getAllArticles(),
    getCompanies(true),
    getAllTerms(),
    getAllCategorySlugs(),
    getAllResourcePages(),
    getCategories(),
    getEvents(),
  ]);

 // Articles live at /<slug> (root level, shared [slug] route with glossary terms).
  const articleRoutes: MetadataRoute.Sitemap = articles.map((article) => {
   const timestamp = Date.parse(article.lastUpdated || article.publishedDate || '');
   return {
    url: `${siteUrl}/${article.slug}`,
    lastModified: Number.isNaN(timestamp) ? CONTENT_FALLBACK_DATE : new Date(timestamp),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
   };
  });

   // Verified employer overviews remain indexed when their current jobs expire.
  const companyRoutes: MetadataRoute.Sitemap = companies
    .map((company) => ({
   url: `${siteUrl}/${company.slug}`,
   lastModified: new Date(company.lastUpdated),
   changeFrequency: 'weekly' as const,
   priority: 0.6,
  }));

 // Glossary terms live at /<slug> (same [slug] route, resolved before articles).
 // updatedDate is not populated in any current term file; use stable fallback.
 const glossaryRoutes: MetadataRoute.Sitemap = glossaryTerms.map((term) => ({
  url: `${siteUrl}/${term.slug}`,
  lastModified: term.updatedDate
   ? new Date(term.updatedDate)
   : CONTENT_FALLBACK_DATE,
  changeFrequency: 'monthly' as const,
  priority: 0.6,
 }));

 // Glossary category index pages live at /glossary/<category-slug>.
 const glossaryCategoryRoutes: MetadataRoute.Sitemap = categorySlugs.map((category) => ({
  url: `${siteUrl}/glossary/${category}`,
  lastModified: CONTENT_FALLBACK_DATE,
  changeFrequency: 'monthly' as const,
  priority: 0.5,
 }));

 // pSEO resource pages live at /<slug> (root level).
 const resourceRoutes: MetadataRoute.Sitemap = resourcePages.map((page) => ({
  url: `${siteUrl}/${page.seo.canonicalSlug}`,
  lastModified: new Date(page.meta.generatedAt),
  changeFrequency: 'monthly' as const,
  priority: 0.7,
 }));

 const learnCategoryRoutes: MetadataRoute.Sitemap = learnCategories.map((category) => ({
  url: siteUrl + getCoursePath(category.slug),
  lastModified: CONTENT_FALLBACK_DATE,
  changeFrequency: 'monthly' as const,
  priority: 0.8,
 }));

 const learnLessonRoutes: MetadataRoute.Sitemap = [];
 for (const category of learnCategories) {
  const lessons = getLessons(category.slug);
  for (const lesson of lessons) {
   learnLessonRoutes.push({
    url: siteUrl + getLessonPath(category.slug, lesson.slug),
    lastModified: CONTENT_FALLBACK_DATE,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
   });
  }
 }

  const jobsWithSlugs = await getAllJobsWithSlugs();
  const jobRoutes: MetadataRoute.Sitemap = jobsWithSlugs
    .map(({ job, slug }) => ({
      url: `${siteUrl}/${slug}`,
      lastModified: new Date(job.date),
      changeFrequency: 'daily' as const,
      priority: 0.8,
    }));

  // Event detail pages live at /<event-slug> (root). Only upcoming events —
  // expired ones should fall out of the index, not consume crawl budget.
  const today = new Date().toISOString().slice(0, 10);
  const eventRoutes: MetadataRoute.Sitemap = eventsList
    .filter((event) => (event.endDate || event.startDate || '') >= today)
    .map((event) => {
      const start = new Date(event.startDate);
      return {
        url: `${siteUrl}/${getEventSlug(event)}`,
        lastModified: Number.isNaN(start.getTime()) ? new Date() : start,
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      };
    });

  const popupRoutes: MetadataRoute.Sitemap = getPopupSlugs().map((slug) => ({
    url: `${siteUrl}/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }));

  const cbdcRoutes: MetadataRoute.Sitemap = getAllCbdcSlugs().map((slug) => ({
    url: `${siteUrl}/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  const grantRoutes: MetadataRoute.Sitemap = getGrantsSync().map((grant) => ({
    url: `${siteUrl}/${grant.id}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.6,
  }));

  const apiRoutes: MetadataRoute.Sitemap = getFreeCryptoApisSync().map((api) => ({
    url: `${siteUrl}/${api.slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.6,
  }));

  const investors = await getInvestors();
  const investorRoutes: MetadataRoute.Sitemap = investors
    .filter((inv) => inv.description.length >= 160 && inv.investmentCount >= 3)
    .map((inv) => ({
      url: `${siteUrl}/${inv.slug}`,
      lastModified: CONTENT_FALLBACK_DATE,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    }));

  const kols = await getKols();
  const kolRoutes: MetadataRoute.Sitemap = kols
    .filter((kol) => kol.description.length >= 160)
    .map((kol) => ({
      url: `${siteUrl}/${kol.slug}`,
      lastModified: CONTENT_FALLBACK_DATE,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    }));

  return uniqueRoutes([
    { url: `${siteUrl}/citizenship`, lastModified: '2026-10-13', changeFrequency: 'monthly', priority: 0.6 },
    ...nomadRoutes().map(route => ({ url: `${siteUrl}${route.path}`, lastModified: route.lastModified, changeFrequency: 'monthly' as const, priority: 0.6 })),
    ...staticRoutes,
    ...glossaryCategoryRoutes,
    ...glossaryRoutes,
    ...articleRoutes,
    ...companyRoutes,
    ...investorRoutes,
    ...kolRoutes,
    ...jobRoutes,
    ...eventRoutes,
    ...resourceRoutes,
    ...learnCategoryRoutes,
    ...learnLessonRoutes,
    ...popupRoutes,
    ...cbdcRoutes,
    ...grantRoutes,
    ...apiRoutes,
  ]);
}
