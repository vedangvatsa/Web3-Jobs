import fs from 'node:fs';
import { getCompanySlug } from '../../src/lib/job-slugs';
import { atsBoardKey } from '../../src/lib/ats-board-identity';
import { configuredAtsBoards } from './ats-source-inventory';

export function normEmployerKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b(?:inc|llc|ltd|labs|lab|foundation|technologies|technology|network|protocol|jobs|careers|limited|the|team|group|dao|ventures|capital|digital|finance)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function employerWebsiteDomain(url: string): string {
  if (!url || url.trim() === '-' || !url.trim()) return '';
  let u = url.trim();
  if (!u.startsWith('http')) u = `https://${u}`;
  try {
    const host = new URL(u).hostname.toLowerCase();
    return host.startsWith('www.') ? host.slice(4) : host;
  } catch {
    return '';
  }
}

export function loadExistingEmployerInventory(): {
  companySlugs: Set<string>;
  normKeys: Set<string>;
  employerDomains: Set<string>;
  configuredAts: Set<string>;
  configuredCompanies: Set<string>;
} {
  const companies = JSON.parse(fs.readFileSync('content/companies-runtime.json', 'utf8')) as Record<
    string,
    { slug?: string; name?: string; website?: string }
  >;
  const jobs = JSON.parse(fs.readFileSync('content/jobs-runtime.json', 'utf8')) as Array<{ company?: string }>;

  const companySlugs = new Set<string>(Object.keys(companies));
  const normKeys = new Set<string>();
  const employerDomains = new Set<string>();
  const configuredAts = new Set<string>();
  const configuredCompanies = new Set<string>();

  for (const slug of companySlugs) {
    normKeys.add(normEmployerKey(slug));
    const row = companies[slug];
    const siteDomain = row?.website ? employerWebsiteDomain(row.website) : '';
    if (siteDomain) employerDomains.add(siteDomain);
    if (row?.name) {
      normKeys.add(normEmployerKey(row.name));
      companySlugs.add(getCompanySlug(row.name));
      normKeys.add(normEmployerKey(getCompanySlug(row.name)));
    }
  }

  for (const job of jobs) {
    if (!job.company) continue;
    const s = getCompanySlug(job.company);
    companySlugs.add(s);
    normKeys.add(normEmployerKey(s));
    normKeys.add(normEmployerKey(job.company));
  }

  for (const board of configuredAtsBoards()) {
    configuredAts.add(atsBoardKey(board.provider, board.board).toLowerCase());
    configuredCompanies.add(getCompanySlug(board.company));
    normKeys.add(normEmployerKey(board.company));
  }

  return { companySlugs, normKeys, employerDomains, configuredAts, configuredCompanies };
}

export function employerAlreadyListed(
  name: string,
  inventory: ReturnType<typeof loadExistingEmployerInventory>,
  domain?: string,
): {
  skip: boolean;
  reason?: string;
} {
  const slug = getCompanySlug(name);
  if (inventory.companySlugs.has(slug)) return { skip: true, reason: 'company-page-slug' };
  if (inventory.configuredCompanies.has(slug)) return { skip: true, reason: 'ats-already-configured' };
  const nk = normEmployerKey(name);
  if (nk && inventory.normKeys.has(nk)) return { skip: true, reason: 'normalized-name-match' };
  const d = (domain || '').toLowerCase();
  if (d && inventory.employerDomains.has(d)) return { skip: true, reason: 'website-domain-match' };
  return { skip: false };
}