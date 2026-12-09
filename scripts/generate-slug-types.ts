/**
 * Builds content/slug-types.json from runtime catalogs. Root /<slug> collections
 * must stay aligned with src/lib/sitemap-build.ts — see scripts/lib/root-slug-collections.ts.
 */
import * as fs from 'fs';
import * as path from 'path';
import { SLUG_TYPES_ROOT_KEYS } from './lib/root-slug-collections';
import type { Web3Event } from '../src/lib/events';
import type { ResourcePage } from '../src/types/pseo';
import type { Job } from '../src/types';
import { getPopupSlugs } from '../src/lib/popups';
import { learnRoutes } from '../src/lib/learn-routes';
import nomadCities from '../content/nomads/cities.json';
import { appRootPageSlugs, publicRootFiles } from './lib/public-page-files';
import nextConfig from '../next.config.mjs';

const OUT_FILE = path.join(process.cwd(), 'content', 'slug-types.json');

async function main() {
  const eventsFile = path.join(process.cwd(), 'content', 'events-runtime.json');
  const events: Web3Event[] = fs.existsSync(eventsFile)
    ? JSON.parse(fs.readFileSync(eventsFile, 'utf-8'))
    : [];

  const eventSlugs = new Set<string>();
  const LEGACY_SLUG_ALIASES: Record<string, string> = {
    pbw: 'signal-week',
    'paris-blockchain-week': 'signal-week',
    icbti: 'waset-icbt',
  };

  events.forEach((e) => {
    if (e.slug) eventSlugs.add(e.slug.toLowerCase().trim());
    for (const alias of e.aliases || []) eventSlugs.add(alias.toLowerCase().trim());
    if (e.id) {
      const id = e.id.toLowerCase().trim();
      eventSlugs.add(id);
      eventSlugs.add(id.replace(/^(premier|side)-/, ''));
    }
  });
  Object.keys(LEGACY_SLUG_ALIASES).forEach((k) => eventSlugs.add(k));

  const companyProfilesFile = path.join(process.cwd(), 'content', 'company-profiles-runtime.json');
  const companyProfiles = fs.existsSync(companyProfilesFile)
    ? JSON.parse(fs.readFileSync(companyProfilesFile, 'utf-8'))
    : {};
  const companySlugs = new Set<string>(Object.keys(companyProfiles).map((s) => s.toLowerCase().trim()));
  const companiesRuntimeFile = path.join(process.cwd(), 'content', 'companies-runtime.json');
  if (fs.existsSync(companiesRuntimeFile)) {
    const companies = JSON.parse(fs.readFileSync(companiesRuntimeFile, 'utf8')) as Record<string, unknown>;
    for (const slug of Object.keys(companies)) companySlugs.add(slug.toLowerCase().trim());
  }

  const glossaryRuntimeFile = path.join(process.cwd(), 'content', 'glossary-runtime.json');
  const glossarySlugs = new Set<string>();
  if (fs.existsSync(glossaryRuntimeFile)) {
    const glossaryTerms = JSON.parse(fs.readFileSync(glossaryRuntimeFile, 'utf8')) as { slug?: string }[];
    if (Array.isArray(glossaryTerms)) {
      for (const term of glossaryTerms) {
        if (term.slug) glossarySlugs.add(term.slug.toLowerCase().trim());
      }
    }
  }

  const pseoFile = path.join(process.cwd(), 'content', 'pseo-resources-runtime.json');
  const pseoResources: ResourcePage[] = fs.existsSync(pseoFile)
    ? JSON.parse(fs.readFileSync(pseoFile, 'utf-8'))
    : [];
  const resourceSlugs = new Set<string>(pseoResources.map((r) => r.seo.canonicalSlug.toLowerCase().trim()));

  const articlesDir = path.join(process.cwd(), 'content', 'articles');
  const articleFiles = fs.existsSync(articlesDir)
    ? fs.readdirSync(articlesDir).filter((f) => f.endsWith('.md'))
    : [];
  const articleSlugs = new Set<string>(articleFiles.map((f) => f.replace('.md', '').toLowerCase().trim()));

  const popupSlugs = new Set<string>(getPopupSlugs().map((slug) => slug.toLowerCase().trim()));

  const grantsFile = path.join(process.cwd(), 'content', 'grants', 'grants.json');
  const grantsData = fs.existsSync(grantsFile)
    ? JSON.parse(fs.readFileSync(grantsFile, 'utf-8'))
    : [];
  const grantSlugs = new Set<string>();
  if (Array.isArray(grantsData)) {
    for (const g of grantsData) {
      if (g.id) grantSlugs.add(g.id.toLowerCase().trim());
    }
  }

  const apisFile = path.join(process.cwd(), 'content', 'crypto-apis', 'listings.json');
  const apisData = fs.existsSync(apisFile)
    ? JSON.parse(fs.readFileSync(apisFile, 'utf-8'))
    : { listings: [] };
  const apiSlugs = new Set<string>();
  if (Array.isArray(apisData?.listings)) {
    for (const a of apisData.listings) {
      if (a.slug) apiSlugs.add(a.slug.toLowerCase().trim());
    }
  }

  const cbdcsFile = path.join(process.cwd(), 'content', 'cbdc-catalog.json');
  const cbdcsData = fs.existsSync(cbdcsFile)
    ? JSON.parse(fs.readFileSync(cbdcsFile, 'utf-8'))
    : [];
  const cbdcSlugs = new Set<string>();
  if (Array.isArray(cbdcsData)) {
    for (const c of cbdcsData) {
      if (c.slug) cbdcSlugs.add(c.slug.toLowerCase().trim());
      if (Array.isArray(c.aliases)) {
        for (const alias of c.aliases) {
          cbdcSlugs.add(alias.toLowerCase().trim());
        }
      }
    }
  }

  const grantsMetaFile = path.join(process.cwd(), 'content', 'grants-meta.json');
  fs.writeFileSync(
    grantsMetaFile,
  `{"total":${Array.isArray(grantsData) ? grantsData.length : 0}}\n`,
  );

  const staticPageSlugs = new Set(appRootPageSlugs().map(slug => slug.toLowerCase()));
  const pageSlugs = new Set([
    ...staticPageSlugs,
    ...nomadCities.map(city => city.slug),
    ...learnRoutes.map(route => route.slug),
  ]);
  const rootAliases = new Set((await nextConfig.redirects()).map(redirect => redirect.source.replace(/\/:suffix\*$/, ''))
    .filter(source => /^\/[^/:*()]+$/.test(source)).map(source => source.slice(1).toLowerCase()));
  const investorsRuntimeFile = path.join(process.cwd(), 'content', 'investors-runtime.json');
  const investorSlugs = new Set<string>();
  if (fs.existsSync(investorsRuntimeFile)) {
    const investors = JSON.parse(fs.readFileSync(investorsRuntimeFile, 'utf8')) as { slug?: string }[];
    if (Array.isArray(investors)) {
      for (const investor of investors) {
        if (investor.slug) investorSlugs.add(investor.slug.toLowerCase().trim());
      }
    }
  }

  const kolsRuntimeFile = path.join(process.cwd(), 'content', 'kols-runtime.json');
  const kolSlugs = new Set<string>();
  if (fs.existsSync(kolsRuntimeFile)) {
    const kols = JSON.parse(fs.readFileSync(kolsRuntimeFile, 'utf8')) as { slug?: string }[];
    if (Array.isArray(kols)) {
      for (const kol of kols) {
        if (kol.slug) kolSlugs.add(kol.slug.toLowerCase().trim());
      }
    }
  }

  const jobs: Job[] = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/jobs-runtime.json'), 'utf8'));
  const legacyJobs: Record<string, unknown> = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/legacy-slugs-archive.json'), 'utf8'));
  const legacyJobSlugs = new Set(Object.keys(legacyJobs).map((slug) => slug.toLowerCase().trim()));
  const jobSlugs = new Set([
    ...jobs.map((job) => job.slug?.toLowerCase().trim()).filter((slug): slug is string => Boolean(slug)),
    ...legacyJobSlugs,
  ].filter((slug) => !staticPageSlugs.has(slug) && !eventSlugs.has(slug)
    && !companySlugs.has(slug) && !popupSlugs.has(slug) && !investorSlugs.has(slug) && !kolSlugs.has(slug)
    && (legacyJobSlugs.has(slug) || (!glossarySlugs.has(slug) && !resourceSlugs.has(slug) && !articleSlugs.has(slug)))));

  const out = {
    events: Array.from(eventSlugs).filter(slug => !pageSlugs.has(slug)),
    companies: Array.from(companySlugs),
    glossary: Array.from(glossarySlugs),
    resources: Array.from(resourceSlugs),
    articles: Array.from(articleSlugs),
    popups: Array.from(popupSlugs),
    grants: Array.from(grantSlugs).sort(),
    apis: Array.from(apiSlugs).sort(),
    cbdcs: Array.from(cbdcSlugs).sort(),
    investors: Array.from(investorSlugs).sort(),
    kols: Array.from(kolSlugs).sort(),
    jobs: Array.from(jobSlugs).sort(),
    staticPages: Array.from(staticPageSlugs).sort(),
    pages: Array.from(pageSlugs).sort(),
    publicFiles: publicRootFiles().map(file => path.basename(file)),
    aliases: Array.from(rootAliases).sort(),
  };

  for (const key of SLUG_TYPES_ROOT_KEYS) {
    if (!(key in out) || !Array.isArray((out as Record<string, unknown>)[key])) {
      throw new Error(`generate-slug-types: missing root collection "${key}" (update root-slug-collections.ts)`);
    }
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify(out));
  console.log(`[generate-slug-types] Wrote slug index to ${OUT_FILE}`);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
