/**
 * Root-level /<slug> collections that appear in the sitemap and must be indexed in
 * content/slug-types.json (via scripts/generate-slug-types.ts) so middleware and
 * check-sitemap-slugs can resolve them.
 */
export type RootSlugCollection = {
  /** Key written to content/slug-types.json */
  slugTypesKey: string;
  /** Spread variable in buildSitemapRoutes() uniqueRoutes() — src/lib/sitemap-build.ts */
  sitemapRoutesVar: string;
  /** Set variable populated in scripts/generate-slug-types.ts */
  generatorSet: string;
  /** Primary runtime inputs for the generator (prebuild / docs) */
  runtimeSources: readonly string[];
};

export const ROOT_SLUG_COLLECTIONS: readonly RootSlugCollection[] = [
  {
    slugTypesKey: 'articles',
    sitemapRoutesVar: 'articleRoutes',
    generatorSet: 'articleSlugs',
    runtimeSources: ['content/articles/*.md'],
  },
  {
    slugTypesKey: 'companies',
    sitemapRoutesVar: 'companyRoutes',
    generatorSet: 'companySlugs',
    runtimeSources: ['content/company-profiles-runtime.json', 'content/companies-runtime.json'],
  },
  {
    slugTypesKey: 'glossary',
    sitemapRoutesVar: 'glossaryRoutes',
    generatorSet: 'glossarySlugs',
    runtimeSources: ['content/glossary-runtime.json'],
  },
  {
    slugTypesKey: 'resources',
    sitemapRoutesVar: 'resourceRoutes',
    generatorSet: 'resourceSlugs',
    runtimeSources: ['content/pseo-resources-runtime.json'],
  },
  {
    slugTypesKey: 'jobs',
    sitemapRoutesVar: 'jobRoutes',
    generatorSet: 'jobSlugs',
    runtimeSources: ['content/jobs-runtime.json', 'content/legacy-slugs-archive.json'],
  },
  {
    slugTypesKey: 'events',
    sitemapRoutesVar: 'eventRoutes',
    generatorSet: 'eventSlugs',
    runtimeSources: ['content/events-runtime.json'],
  },
  {
    slugTypesKey: 'popups',
    sitemapRoutesVar: 'popupRoutes',
    generatorSet: 'popupSlugs',
    runtimeSources: ['src/lib/popups.ts'],
  },
  {
    slugTypesKey: 'cbdcs',
    sitemapRoutesVar: 'cbdcRoutes',
    generatorSet: 'cbdcSlugs',
    runtimeSources: ['content/cbdc-catalog.json'],
  },
  {
    slugTypesKey: 'grants',
    sitemapRoutesVar: 'grantRoutes',
    generatorSet: 'grantSlugs',
    runtimeSources: ['content/grants/grants.json'],
  },
  {
    slugTypesKey: 'apis',
    sitemapRoutesVar: 'apiRoutes',
    generatorSet: 'apiSlugs',
    runtimeSources: ['content/crypto-apis/listings.json'],
  },
  {
    slugTypesKey: 'investors',
    sitemapRoutesVar: 'investorRoutes',
    generatorSet: 'investorSlugs',
    runtimeSources: ['content/investors-runtime.json'],
  },
  {
    slugTypesKey: 'kols',
    sitemapRoutesVar: 'kolRoutes',
    generatorSet: 'kolSlugs',
    runtimeSources: ['content/kols-runtime.json'],
  },
] as const;

export const SLUG_TYPES_ROOT_KEYS = ROOT_SLUG_COLLECTIONS.map(c => c.slugTypesKey);