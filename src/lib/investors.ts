import * as fs from 'fs';
import * as path from 'path';
import type { CompanySocialLinks } from './company-socials';
import { resolveCompanyLogo } from './company-logo';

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

function investorLogoKey(investor: Pick<Web3Investor, 'slug' | 'companySlug'>): string {
  return resolveInvestorEmployerSlug(investor) || investor.slug;
}

export function investorLocalFaviconPublicPath(slug: string): string {
  return `${INVESTOR_LOCAL_FAVICON_DIR}/${slug}.png`;
}

export function investorLocalFaviconFilePath(slug: string): string {
  return path.join(process.cwd(), 'public', 'logo', 'investors', `${slug}.png`);
}

function investorHasLocalFaviconFile(slug: string): boolean {
  try {
    const file = investorLocalFaviconFilePath(slug);
    return fs.existsSync(file) && fs.statSync(file).size > 80;
  } catch {
    return false;
  }
}

function investorPublicLogoFileOk(publicPath: string): boolean {
  try {
    if (!publicPath.startsWith('/logo/')) return false;
    const file = path.join(process.cwd(), 'public', publicPath.replace(/^\//, ''));
    return fs.existsSync(file) && fs.statSync(file).size > 80;
  } catch {
    return false;
  }
}

/**
 * Investor card image: local investor PNG, shared company logo, committed `/logo/*` path,
 * then stored remote favicon (migration fallback only).
 */
export function resolveInvestorFaviconUrl(
  investor: Pick<Web3Investor, 'slug' | 'faviconUrl' | 'companySlug'>,
): string | null {
  if (investorHasLocalFaviconFile(investor.slug)) {
    return investorLocalFaviconPublicPath(investor.slug);
  }
  const logoKey = investorLogoKey(investor);
  const companyLogo = resolveCompanyLogo(logoKey);
  if (companyLogo) return companyLogo;
  const stored = investor.faviconUrl?.trim();
  if (stored?.startsWith('/logo/') && investorPublicLogoFileOk(stored)) return stored;
  return stored || null;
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
