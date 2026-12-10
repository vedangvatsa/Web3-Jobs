#!/usr/bin/env tsx
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {
  investorLocalFaviconPublicPath,
  resolveInvestorFaviconUrl,
  type Web3Investor,
} from '../src/lib/investors';
import { isKnownBadInvestorFaviconFile } from '../src/lib/investor-favicon-quality';

const MIN = 80;
const OUT = path.join(process.cwd(), 'public/logo/investors');
const INVESTORS_PATH = path.join(process.cwd(), 'content/investors-runtime.json');

function candidates(inv: Web3Investor): string[] {
  const out: string[] = [];
  const push = (u?: string | null) => {
    if (u && !out.includes(u)) out.push(u);
  };
  if (inv.faviconUrl?.startsWith('http')) push(inv.faviconUrl);
  if (inv.website) {
    let host = '';
    try {
      host = new URL(inv.website.startsWith('http') ? inv.website : `https://${inv.website}`)
        .hostname.replace(/^www\./i, '');
    } catch {
      /* ignore */
    }
    if (host) {
      push(`https://${host}/favicon.png`);
      push(`https://${host}/favicon.ico`);
      push(`https://www.google.com/s2/favicons?domain=${host}&sz=128`);
      push(`https://icons.duckduckgo.com/ip3/${host}.ico`);
      push(
        `https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${host}&size=128`,
      );
    }
  }
  return out;
}

async function download(url: string, dest: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(10_000),
      headers: { 'User-Agent': 'HashtagWeb3-LogoBot/1.0' },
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

function isMissing(inv: Web3Investor): boolean {
  const r = resolveInvestorFaviconUrl(inv);
  if (!r?.startsWith('/logo/')) return true;
  const file = path.join(process.cwd(), 'public', r.replace(/^\//, ''));
  if (!fs.existsSync(file) || fs.statSync(file).size < MIN) return true;
  if (r.startsWith('/logo/investors/') && isKnownBadInvestorFaviconFile(file)) return true;
  return false;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const invs = JSON.parse(fs.readFileSync(INVESTORS_PATH, 'utf8')) as Web3Investor[];
  const missing = invs.filter(isMissing);
  let ok = 0;
  let fail = 0;
  let jsonUpdates = 0;

  for (const inv of missing) {
    const dest = path.join(OUT, `${inv.slug}.png`);
    let saved = false;
    for (const url of candidates(inv)) {
      if (await download(url, dest)) {
        saved = true;
        break;
      }
    }
    if (saved) {
      inv.faviconUrl = investorLocalFaviconPublicPath(inv.slug);
      jsonUpdates += 1;
      ok += 1;
    } else {
      fail += 1;
    }
  }

  fs.writeFileSync(INVESTORS_PATH, `${JSON.stringify(invs, null, 2)}\n`);
  console.log(JSON.stringify({ missing: missing.length, ok, fail, jsonUpdates }, null, 2));
}

main();