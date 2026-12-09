import * as fs from 'fs';
import * as path from 'path';
import type { CompanySocialLinks } from './company-socials';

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
