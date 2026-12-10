#!/usr/bin/env tsx
/**
 * Replace known-bad investor PNGs (gstatic generic globe) using site + clearbit + s2 sources.
 *
 *   npx tsx scripts/refetch-bad-investor-favicons.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { resolveCompanyLogo } from '../src/lib/company-logo';
import { isKnownBadInvestorFaviconFile } from '../src/lib/investor-favicon-quality';
import {
  investorLocalFaviconPublicPath,
  resolveInvestorLogoKey,
  type Web3Investor,
} from '../src/lib/investors';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'public/logo/investors');
const INVESTORS_PATH = path.join(ROOT, 'content/investors-runtime.json');
const APPLY = process.argv.includes('--apply');
const MIN = 80;
const CONCURRENCY = 8;

function candidates(inv: Web3Investor): string[] {
  const out: string[] = [];
  const push = (u?: string | null) => {
    if (u && !out.includes(u)) out.push(u);
  };
  if (inv.website) {
    try {
      const url = new URL(inv.website.startsWith('http') ? inv.website : `https://${inv.website}`);
      const host = url.hostname.replace(/^www\./i, '');
      push(`https://${host}/apple-touch-icon.png`);
      push(`https://${host}/favicon.svg`);
      push(`https://${host}/favicon.png`);
      push(`https://${host}/favicon.ico`);
      push(`https://icons.duckduckgo.com/ip3/${host}.ico`);
      push(`https://www.google.com/s2/favicons?domain=${host}&sz=128`);
      push(`https://logo.clearbit.com/${host}`);
    } catch {
      /* ignore */
    }
  }
  return out;
}

async function downloadToInvestorPng(url: string, dest: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(12_000),
      headers: { 'User-Agent': 'HashtagWeb3-LogoBot/1.0' },
      redirect: 'follow',
    });
    if (!res.ok && res.status !== 404) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < MIN) return false;
    await sharp(buf)
      .resize(128, 128, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .png()
      .toFile(dest);
    if (fs.statSync(dest).size < MIN) return false;
    if (isKnownBadInvestorFaviconFile(dest)) {
      fs.unlinkSync(dest);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function refetchSlug(slug: string, inv: Web3Investor): Promise<'company' | 'mirrored' | 'failed'> {
  const company = resolveCompanyLogo(resolveInvestorLogoKey(inv));
  if (company) {
    if (APPLY) inv.faviconUrl = company;
    const local = path.join(OUT, `${slug}.png`);
    if (fs.existsSync(local)) fs.unlinkSync(local);
    return 'company';
  }
  const dest = path.join(OUT, `${slug}.png`);
  if (fs.existsSync(dest)) fs.unlinkSync(dest);
  for (const url of candidates(inv)) {
    if (await downloadToInvestorPng(url, dest)) {
      if (APPLY) inv.faviconUrl = investorLocalFaviconPublicPath(slug);
      return 'mirrored';
    }
  }
  return 'failed';
}

async function main() {
  const invs = JSON.parse(fs.readFileSync(INVESTORS_PATH, 'utf8')) as Web3Investor[];
  const bySlug = new Map(invs.map((i) => [i.slug, i]));
  const badSlugs: string[] = [];
  const seen = new Set<string>();
  for (const f of fs.readdirSync(OUT)) {
    if (!f.endsWith('.png')) continue;
    const file = path.join(OUT, f);
    if (!isKnownBadInvestorFaviconFile(file)) continue;
    const slug = f.replace(/\.png$/, '');
    if (!seen.has(slug)) {
      seen.add(slug);
      badSlugs.push(slug);
    }
  }

  let company = 0;
  let mirrored = 0;
  let failed = 0;
  let idx = 0;

  async function worker() {
    while (idx < badSlugs.length) {
      const i = idx++;
      const slug = badSlugs[i];
      const inv = bySlug.get(slug);
      if (!inv) {
        failed += 1;
        continue;
      }
      const result = await refetchSlug(slug, inv);
      if (result === 'company') company += 1;
      else if (result === 'mirrored') mirrored += 1;
      else failed += 1;
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, badSlugs.length || 1) }, () => worker()));

  if (APPLY) fs.writeFileSync(INVESTORS_PATH, `${JSON.stringify(invs, null, 2)}\n`);

  console.log(
    JSON.stringify({ badSlugs: badSlugs.length, company, mirrored, failed, apply: APPLY }, null, 2),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});