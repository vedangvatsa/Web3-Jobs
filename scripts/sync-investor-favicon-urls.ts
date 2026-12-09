#!/usr/bin/env tsx
/**
 * Persist resolved local `/logo/*` faviconUrl on every investor row (no remote URLs when a local path exists).
 *
 *   npx tsx scripts/sync-investor-favicon-urls.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveCompanyLogo } from '../src/lib/company-logo';
import {
  investorLocalFaviconPublicPath,
  investorLocalFaviconFilePath,
  type Web3Investor,
} from '../src/lib/investors';

const INVESTORS_PATH = path.join(process.cwd(), 'content/investors-runtime.json');
const apply = process.argv.includes('--apply');

const INVESTOR_COMPANY_SLUG_OVERRIDES: Record<string, string> = {
  polychain: 'polychain-capital',
  'polygon-studios': 'polygon',
  'dcg-expeditions': 'dcg',
  htx: 'htx',
  'blockchange-vc': 'blockchange',
};

function logoKey(inv: Web3Investor): string {
  return inv.companySlug || INVESTOR_COMPANY_SLUG_OVERRIDES[inv.slug] || inv.slug;
}

function resolvedLocal(inv: Web3Investor): string | null {
  const localFile = investorLocalFaviconFilePath(inv.slug);
  if (fs.existsSync(localFile) && fs.statSync(localFile).size > 80) {
    return investorLocalFaviconPublicPath(inv.slug);
  }
  const company = resolveCompanyLogo(logoKey(inv));
  if (company) return company;
  const stored = inv.faviconUrl?.trim();
  if (stored?.startsWith('/logo/')) {
    const file = path.join(process.cwd(), 'public', stored.replace(/^\//, ''));
    if (fs.existsSync(file) && fs.statSync(file).size > 80) return stored;
  }
  return null;
}

function main() {
  const investors = JSON.parse(fs.readFileSync(INVESTORS_PATH, 'utf8')) as Web3Investor[];
  let updates = 0;
  let stillRemote = 0;

  for (const inv of investors) {
    const next = resolvedLocal(inv);
    if (!next) {
      if (inv.faviconUrl?.startsWith('http')) stillRemote += 1;
      continue;
    }
    if (inv.faviconUrl !== next) {
      inv.faviconUrl = next;
      updates += 1;
    }
  }

  if (apply) {
    fs.writeFileSync(INVESTORS_PATH, `${JSON.stringify(investors, null, 2)}\n`);
  }

  console.log(JSON.stringify({ total: investors.length, updates, stillRemote, apply }, null, 2));
}

main();