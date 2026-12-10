import * as fs from 'fs';
import * as path from 'path';
import type { CompanySocialLinks } from './company-socials';
import { FAVICON_FIRST_SLUGS, resolveCompanyLogo } from './company-logo';
import { isKnownBadInvestorFaviconFile } from './investor-favicon-quality';

export interface InvestorPortfolioCompany {
  name: string;
  companySlug?: string;
}

export interface InvestorCoInvestor {
  slug: string;
  name: string;
  deals: number;
}

export interface Web3Investor {
  slug: string;
  name: string;
  website: string;
  investorType: string;
  shortDescription: string;
  description: string;
  location: string;
  foundedDate: string;
  investmentCount: number;
  leadInvestmentCount: number;
  portfolioCount: number;
  exitsCount: number;
  fundsCount: number;
  totalFundingUsd: number;
  /** Crunchbase bulk export column "Investor Rank" (global investor prominence; lower is higher). */
  investorRank: number;
  faviconUrl?: string;
  socialLinks: CompanySocialLinks;
  companySlug?: string;
  portfolioCompanies?: InvestorPortfolioCompany[];
  focusSectors?: string[];
  investmentStages?: string[];
  coInvestors?: InvestorCoInvestor[];
}

export interface InvestorSummary {
  slug: string;
  name: string;
  investorType: string;
  shortDescription: string;
  location: string;
  investmentCount: number;
}

/** Self-hosted investor favicons under `/logo/investors/{slug}.png`. */
export const INVESTOR_LOCAL_FAVICON_DIR = '/logo/investors';

/** Investor slug → company catalog slug when the VC shares a job-board employer logo. */
const INVESTOR_COMPANY_SLUG_OVERRIDES: Record<string, string> = {
  polychain: 'polychain-capital',
  'polygon-studios': 'polygon',
  'dcg-expeditions': 'dcg',
  htx: 'htx',
  'blockchange-vc': 'blockchange',
};

/** Job-board employer slug when this investor hires under a mapped company profile. */
export function resolveInvestorEmployerSlug(
  investor: Pick<Web3Investor, 'slug' | 'companySlug'>,
): string | undefined {
  return investor.companySlug || INVESTOR_COMPANY_SLUG_OVERRIDES[investor.slug];
}

export function resolveInvestorLogoKey(investor: Pick<Web3Investor, 'slug' | 'companySlug'>): string {
  return resolveInvestorEmployerSlug(investor) || investor.slug;
}

export function investorLocalFaviconPublicPath(slug: string): string {
  return `${INVESTOR_LOCAL_FAVICON_DIR}/${slug}.png`;
}

export function investorLocalFaviconFilePath(slug: string): string {
  return path.join(process.cwd(), 'public', 'logo', 'investors', `${slug}.png`);
}

function investorLocalFaviconFileOk(slug: string): boolean {
  try {
    const file = investorLocalFaviconFilePath(slug);
    if (!fs.existsSync(file) || fs.statSync(file).size <= 80) return false;
    return !isKnownBadInvestorFaviconFile(file);
  } catch {
    return false;
  }
}

function investorPublicLogoFileOk(publicPath: string): boolean {
  try {
    if (!publicPath.startsWith('/logo/')) return false;
    const file = path.join(process.cwd(), 'public', publicPath.replace(/^\//, ''));
    if (!fs.existsSync(file) || fs.statSync(file).size <= 80) return false;
    if (publicPath.startsWith(`${INVESTOR_LOCAL_FAVICON_DIR}/`) && isKnownBadInvestorFaviconFile(file)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Investor card image: local investor PNG, shared company logo, committed `/logo/*` path,
 * then stored remote favicon (migration fallback only).
 */
function remoteFaviconForWebsite(website: string): string | null {
  try {
    const host = new URL(website.startsWith('http') ? website : `https://${website}`)
      .hostname.replace(/^www\./i, '');
    return `https://icons.duckduckgo.com/ip3/${host}.ico`;
  } catch {
    return null;
  }
}

export function resolveInvestorFaviconUrl(
  investor: Pick<Web3Investor, 'slug' | 'faviconUrl' | 'companySlug'> & Partial<Pick<Web3Investor, 'website'>>,
): string | null {
  if (investorLocalFaviconFileOk(investor.slug)) {
    return investorLocalFaviconPublicPath(investor.slug);
  }
  const logoKey = resolveInvestorLogoKey(investor);
  const companyLogo = resolveCompanyLogo(logoKey);
  if (companyLogo && investorPublicLogoFileOk(companyLogo)) return companyLogo;
  const stored = investor.faviconUrl?.trim();
  if (stored?.startsWith('/logo/') && investorPublicLogoFileOk(stored)) return stored;
  if (stored?.startsWith('http')) return stored;
  if (investor.website) return remoteFaviconForWebsite(investor.website);
  return null;
}

export function buildInvestorLogoEntry(
  investor: Pick<Web3Investor, 'slug' | 'faviconUrl' | 'companySlug'> & Partial<Pick<Web3Investor, 'website'>>,
): { logo: string | null; favicon: string | null } {
  const logoKey = resolveInvestorLogoKey(investor);
  const rawLogo = resolveCompanyLogo(logoKey);
  const rawFavicon = resolveInvestorFaviconUrl(investor);
  const preferFavicon = FAVICON_FIRST_SLUGS.has(logoKey) && !!rawFavicon;
  const primary = preferFavicon ? rawFavicon : (rawLogo ?? rawFavicon);
  const secondary =
    primary && rawFavicon && rawLogo && rawFavicon !== rawLogo
      ? preferFavicon
        ? rawLogo
        : rawFavicon
      : null;
  return { logo: primary, favicon: secondary };
}

let cachedInvestors: Web3Investor[] | null = null;
let cachedInvestorBySlug: Map<string, Web3Investor> | null = null;

function loadInvestorsSync(): Web3Investor[] {
  if (cachedInvestors) return cachedInvestors;
  const filePath = path.join(process.cwd(), 'content', 'investors-runtime.json');
  if (!fs.existsSync(filePath)) {
    cachedInvestors = [];
    cachedInvestorBySlug = new Map();
    return cachedInvestors;
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Web3Investor[];
  cachedInvestors = Array.isArray(parsed) ? parsed : [];
  cachedInvestorBySlug = new Map(cachedInvestors.map((inv) => [inv.slug, inv]));
  return cachedInvestors;
}

export async function getInvestors(): Promise<Web3Investor[]> {
  return loadInvestorsSync();
}

export async function getInvestorBySlug(slug: string): Promise<Web3Investor | undefined> {
  loadInvestorsSync();
  return cachedInvestorBySlug?.get(slug.toLowerCase());
}

export function formatUsdCompact(amount: number): string | null {
  if (!amount || amount <= 0) return null;
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (amount >= 1_000) return `$${Math.round(amount / 1_000)}K`;
  return `$${amount.toLocaleString('en-US')}`;
}
