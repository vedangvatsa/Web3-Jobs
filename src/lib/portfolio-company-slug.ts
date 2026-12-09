import * as fs from 'fs';
import * as path from 'path';
import slugTypesJson from '../../content/slug-types.json';
import portfolioAliasesJson from '../../content/portfolio-company-aliases.json';
import { getCompanySlug } from './job-slugs';
import { COMPANY_RICH_ABOUT } from './company-profiles';
import { COMPANY_WEBSITE_OVERRIDES } from './companies';

export type PortfolioSlugMatchKind = 'stored' | 'alias' | 'slugify' | 'none';

export interface PortfolioSlugResolution {
  slug: string | null;
  kind: PortfolioSlugMatchKind;
}

const portfolioAliases: Record<string, string> = portfolioAliasesJson as Record<string, string>;

function normPortfolioNameKey(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, ' ');
}

let employerSlugSet: Set<string> | null = null;

export function loadLinkableEmployerSlugs(): Set<string> {
  if (employerSlugSet) return employerSlugSet;

  const slugs = new Set<string>();
  const data = slugTypesJson as { companies?: string[] };
  for (const slug of data.companies ?? []) {
    slugs.add(slug.toLowerCase().trim());
  }

  const companiesPath = path.join(process.cwd(), 'content', 'companies-runtime.json');
  if (fs.existsSync(companiesPath)) {
    const companies = JSON.parse(fs.readFileSync(companiesPath, 'utf8')) as Record<
      string,
      { slug?: string; name?: string }
    >;
    for (const key of Object.keys(companies)) {
      slugs.add(key.toLowerCase().trim());
      const rowSlug = (companies[key].slug || key).toLowerCase().trim();
      slugs.add(rowSlug);
      if (companies[key].name) {
        slugs.add(getCompanySlug(companies[key].name!));
      }
    }
  }

  const jobsPath = path.join(process.cwd(), 'content', 'jobs-runtime.json');
  if (fs.existsSync(jobsPath)) {
    const jobs = JSON.parse(fs.readFileSync(jobsPath, 'utf8')) as Array<{ company?: string }>;
    if (Array.isArray(jobs)) {
      for (const job of jobs) {
        if (!job.company) continue;
        slugs.add(getCompanySlug(job.company));
      }
    }
  }

  for (const slug of Object.keys(COMPANY_RICH_ABOUT)) {
    slugs.add(slug.toLowerCase().trim());
  }
  for (const slug of Object.keys(COMPANY_WEBSITE_OVERRIDES)) {
    slugs.add(slug.toLowerCase().trim());
  }
  for (const slug of Object.values(portfolioAliases)) {
    slugs.add(slug.toLowerCase().trim());
  }

  employerSlugSet = slugs;
  return slugs;
}

export function isLinkableEmployerSlug(slug: string): boolean {
  const norm = slug.toLowerCase().trim();
  if (!norm) return false;
  return loadLinkableEmployerSlugs().has(norm);
}

export function resolvePortfolioCompanySlugDetails(item: {
  name: string;
  companySlug?: string;
}): PortfolioSlugResolution {
  const employerSlugs = loadLinkableEmployerSlugs();

  const stored = item.companySlug?.toLowerCase().trim();
  if (stored && employerSlugs.has(stored)) {
    return { slug: stored, kind: 'stored' };
  }

  const name = item.name.trim();
  if (!name) {
    return { slug: null, kind: 'none' };
  }

  const aliasSlug = portfolioAliases[normPortfolioNameKey(name)]?.toLowerCase().trim();
  if (aliasSlug && employerSlugs.has(aliasSlug)) {
    return { slug: aliasSlug, kind: 'alias' };
  }

  const slugified = getCompanySlug(name);
  if (employerSlugs.has(slugified)) {
    return { slug: slugified, kind: 'slugify' };
  }

  return { slug: null, kind: 'none' };
}

/** Slug for `/{slug}` when this portfolio name maps to a site employer page. */
export function resolvePortfolioCompanySlug(item: {
  name: string;
  companySlug?: string;
}): string | null {
  return resolvePortfolioCompanySlugDetails(item).slug;
}