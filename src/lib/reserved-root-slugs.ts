/**
 * Node-only occupancy list for job slug minting.
 * Do not import from Client Components — this module uses `fs`.
 */
import fs from 'fs';
import path from 'path';
import { getAllResourcePages } from '@/lib/pseo/resources';
import { getPopupSlugs } from '@/lib/popups';
import { learnRoutes } from '@/lib/learn-routes';
import nomadCities from '../../content/nomads/cities.json';
import nomadToolPaths from '../../content/nomads/tool-paths.json';
import nomadLegacyRoutes from '../../content/nomads/legacy-routes.json';
import { tombstoneSlugs } from '../../scripts/lib/event-retention.mjs';
import investorsRuntimeJson from '../../content/investors-runtime.json';
import kolsRuntimeJson from '../../content/kols-runtime.json';

/** App Router paths that must never be used as job slugs. */
export const RESERVED_APP_ROUTE_SLUGS: readonly string[] = [
  'top100',
  'jobs',
  'blog',
  'glossary',
  'companies',
  'investors',
  'kol',
  'community',
  'learn',
  'news',
  'developers',
  'api-docs',
  'docs',
  'auth',
  'api-policy',
  'resources',
  'citizenship',
  'events',
  'contact',
  'privacy',
  'ask',
  'mcp',
  'developer',
  'dev',
  'about',
  'popups',
  ...Object.values(nomadToolPaths).map(href => href.slice(1)),
  ...Object.keys(nomadLegacyRoutes).map(href => href.slice(1)),
  ...nomadCities.map(city => city.slug),
];

const NON_ARTICLE_MARKDOWN = new Set(['AGENTS.md', 'README.md']);

/** Historical share URLs block new minting without evicting their current owner. */
export function loadPublishedRootSlugsSync(): Set<string> {
  const directory = path.join(process.cwd(), 'public/preview');
  if (!fs.existsSync(directory)) return new Set();
  return new Set(fs.readdirSync(directory).filter(name => name.endsWith('.html')).map(name => name.slice(0, -5).toLowerCase()));
}

function markdownSlugsInDir(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.md') && !NON_ARTICLE_MARKDOWN.has(name))
    .map((name) => name.replace(/\.md$/, '').toLowerCase());
}

function companySlugsFromDisk(): string[] {
  const dir = path.join(process.cwd(), 'content', 'companies');
  const overrideFile = path.join(process.cwd(), 'content/company-profile-overrides.json');
  const verified = fs.existsSync(overrideFile) ? JSON.parse(fs.readFileSync(overrideFile, 'utf8')) as Record<string, { verified?: boolean; published?: boolean }> : {};
  return [...markdownSlugsInDir(dir), ...Object.entries(verified).filter(([, row]) => row.verified && row.published).map(([slug]) => slug)];
}

function hyphenSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’'"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-');
}

function companySlugsFromJobsCache(): string[] {
  const cachePath = path.join(process.cwd(), 'content', 'jobs-cache.json');
  if (!fs.existsSync(cachePath)) return [];
  try {
    const jobs = JSON.parse(fs.readFileSync(cachePath, 'utf-8')) as Array<{ company?: string }>;
    if (!Array.isArray(jobs)) return [];
    const slugs = new Set<string>();
    for (const job of jobs) {
      const slug = hyphenSlug(job.company || '');
      if (slug) slugs.add(slug);
    }
    return [...slugs];
  } catch {
    return [];
  }
}

function appRouteSlugsFromDisk(): string[] {
  const appDir = path.join(process.cwd(), 'src', 'app');
  if (!fs.existsSync(appDir)) return [];
  return fs
    .readdirSync(appDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => !name.startsWith('[') && !name.startsWith('_') && name !== 'api')
    .map((name) => name.toLowerCase());
}

/** Extra company URLs resolved by getCompanyBySlug beyond the hyphenated name. */
const COMPANY_ROOT_ALIASES: readonly string[] = [
  'arbitrum',
  'offchain-labs',
  'arbitrum-offchain-labs',
  'aztec',
  'aztec-labs',
  'aztec-labs-privacy-l2',
  'symbiotic',
  'symbiotic-restaking',
  'wynd-labs',
  'wynd-network',
  'grass-wynd-labs-depin',
  'helius',
  'helius-solana-infra',
  'liminal',
  'liminal-custody',
  'liminal-custody-tech',
  'strategy',
  'microstrategy',
  'pwc',
  'pricewaterhousecoopers',
  'franklin-templeton',
  'franklintempleton',
  'ritual',
  'ritual-ai-web3',
  'ritual-net',
  'nomic-foundation',
  'nomic',
  'nomicfoundation',
  'optimism',
  'op-labs',
  'oplabs',
];

function eventSlugsFromCache(): string[] {
  const slugs = new Set<string>();
  const tombstonePath = path.join(process.cwd(), 'content/event-tombstones.json');
  if (fs.existsSync(tombstonePath)) for (const slug of tombstoneSlugs(JSON.parse(fs.readFileSync(tombstonePath, 'utf8')))) slugs.add(slug);
  for (const relative of ['content/events-runtime.json', 'content/event-slug-history.json', 'content/events/sources/events-cache.json']) {
    const file = path.join(process.cwd(), relative);
    if (!fs.existsSync(file)) continue;
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    const events = Array.isArray(parsed) ? parsed : Object.values(parsed);
    for (const event of events as Array<{ slug?: string; name?: string; aliases?: string[] }>) {
      const candidates = [event.slug || '', ...(event.aliases || [])];
      for (const value of candidates) {
        const slug = value.toLowerCase().trim();
        if (/^[a-z0-9][a-z0-9_-]*$/.test(slug)) slugs.add(slug);
      }
    }
  }
  return [...slugs];
}

/**
 * Root slugs owned by site content (not jobs).
 * Job minting never assigns these, and any existing job sitting on one is reminted.
 */
export function loadReservedRootSlugsSync(): Set<string> {
  const reserved = new Set<string>();

  for (const slug of RESERVED_APP_ROUTE_SLUGS) {
    reserved.add(slug.toLowerCase());
  }
  for (const slug of appRouteSlugsFromDisk()) {
    reserved.add(slug);
  }

  for (const slug of markdownSlugsInDir(path.join(process.cwd(), 'content', 'articles'))) {
    reserved.add(slug);
  }
  for (const slug of markdownSlugsInDir(path.join(process.cwd(), 'content', 'glossary'))) {
    reserved.add(slug);
  }
  for (const slug of companySlugsFromDisk()) {
    reserved.add(slug);
  }
  for (const slug of companySlugsFromJobsCache()) {
    reserved.add(slug);
  }
  for (const slug of COMPANY_ROOT_ALIASES) {
    reserved.add(slug);
  }
  for (const slug of getPopupSlugs()) {
    reserved.add(slug.toLowerCase());
  }
  for (const page of getAllResourcePages()) {
    reserved.add(page.seo.canonicalSlug.toLowerCase());
  }
  for (const slug of eventSlugsFromCache()) {
    reserved.add(slug);
  }
  for (const route of learnRoutes) reserved.add(route.slug);
  for (const inv of investorsRuntimeJson as Array<{ slug?: string }>) {
    if (inv.slug) reserved.add(inv.slug.toLowerCase());
  }
  for (const kol of kolsRuntimeJson as Array<{ slug?: string }>) {
    if (kol.slug) reserved.add(kol.slug.toLowerCase());
  }

  return reserved;
}
