#!/usr/bin/env tsx
/** One-off / manual: fetch investor PNGs for specific slugs from website favicons. */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { investorLocalFaviconPublicPath, type Web3Investor } from '../src/lib/investors';
import { isKnownBadInvestorFaviconFile } from '../src/lib/investor-favicon-quality';
import { fetchLinkedInOgImageUrl } from './lib/kol-avatar-mirror';

const INVESTORS_PATH = path.join(process.cwd(), 'content/investors-runtime.json');
const OUT = path.join(process.cwd(), 'public/logo/investors');

const slugs = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const apply = process.argv.includes('--apply');

function hostsFor(inv: Web3Investor): string[] {
  const hosts: string[] = [];
  if (inv.website) {
    try {
      hosts.push(
        new URL(inv.website.startsWith('http') ? inv.website : `https://${inv.website}`).hostname.replace(
          /^www\./i,
          '',
        ),
      );
    } catch {
      /* ignore */
    }
    try {
      hosts.push(new URL(inv.website.startsWith('http') ? inv.website : `https://${inv.website}`).hostname);
    } catch {
      /* ignore */
    }
  }
  return [...new Set(hosts.filter(Boolean))];
}

function candidateUrls(hosts: string[]): string[] {
  const urls: string[] = [];
  for (const host of hosts) {
    for (const p of ['/apple-touch-icon.png', '/favicon-32x32.png', '/favicon.png', '/favicon.ico']) {
      urls.push(`https://${host}${p}`);
    }
    urls.push(
      `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${host}&size=128`,
    );
  }
  return urls;
}

async function downloadPng(url: string, dest: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'HashtagWeb3-LogoBot/1.0' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 80) return false;
    await sharp(buf)
      .resize(128, 128, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .png()
      .toFile(dest);
    return fs.existsSync(dest) && fs.statSync(dest).size > 80 && !isKnownBadInvestorFaviconFile(dest);
  } catch {
    return false;
  }
}

async function main() {
  const invs = JSON.parse(fs.readFileSync(INVESTORS_PATH, 'utf8')) as Web3Investor[];
  const targets = invs.filter((i) => (slugs.length ? slugs.includes(i.slug) : false));
  for (const inv of targets) {
    const dest = path.join(OUT, `${inv.slug}.png`);
    let saved = false;
    for (const url of candidateUrls(hostsFor(inv))) {
      if (await downloadPng(url, dest)) {
        saved = true;
        console.log('ok', inv.slug, url);
        break;
      }
    }
    if (!saved && inv.socialLinks?.linkedin) {
      const liOg = await fetchLinkedInOgImageUrl(inv.socialLinks.linkedin);
      if (liOg && (await downloadPng(liOg, dest))) {
        saved = true;
        console.log('ok', inv.slug, 'linkedin', liOg);
      }
    }
    if (saved && apply) {
      inv.faviconUrl = investorLocalFaviconPublicPath(inv.slug);
    } else if (!saved) {
      console.warn('fail', inv.slug);
    }
  }
  if (apply) {
    fs.writeFileSync(INVESTORS_PATH, `${JSON.stringify(invs, null, 2)}\n`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});