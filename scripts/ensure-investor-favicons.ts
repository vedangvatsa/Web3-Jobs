/**
 * Ensure every investor has a committed `/logo/*` faviconUrl:
 * 1. Reuse `resolveCompanyLogo(companySlug || slug)` when available
 * 2. Else mirror to `public/logo/investors/{slug}.png` from gstatic (or current remote faviconUrl)
 *
 *   npx tsx scripts/ensure-investor-favicons.ts [--dry-run] [--skip-existing] [--limit=N] [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveCompanyLogo } from '../src/lib/company-logo';
import { investorLocalFaviconPublicPath } from '../src/lib/investors';
import { isKnownBadInvestorFaviconFile } from '../src/lib/investor-favicon-quality';

const ROOT = process.cwd();
const INVESTORS_PATH = path.join(ROOT, 'content/investors-runtime.json');
const OUT_DIR = path.join(ROOT, 'public/logo/investors');

const DRY_RUN = process.argv.includes('--dry-run');
const APPLY_JSON = process.argv.includes('--apply');
const SKIP_EXISTING = process.argv.includes('--skip-existing');
const REPLACE_KNOWN_BAD = process.argv.includes('--replace-known-bad');
const limitArg = process.argv.find((a) => a.startsWith('--limit='));
const limit = limitArg ? parseInt(limitArg.split('=')[1], 10) : undefined;

const MIN_BYTES = 80;

type Investor = { slug: string; faviconUrl?: string; website?: string; companySlug?: string };

const INVESTOR_COMPANY_SLUG_OVERRIDES: Record<string, string> = {
  polychain: 'polychain-capital',
  'polygon-studios': 'polygon',
  'dcg-expeditions': 'dcg',
  htx: 'htx',
  'blockchange-vc': 'blockchange',
};

function investorLogoKey(inv: Investor): string {
  return inv.companySlug || INVESTOR_COMPANY_SLUG_OVERRIDES[inv.slug] || inv.slug;
}

function remoteFaviconForWebsite(website: string): string | null {
  try {
    const host = new URL(website.startsWith('http') ? website : `https://${website}`)
      .hostname.replace(/^www\./i, '');
    const targetHost = host.includes('franklintempleton.com') ? 'careers.franklintempleton.com' : host;
    return `https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${targetHost}&size=128`;
  } catch {
    return null;
  }
}

function faviconCandidates(inv: Investor): string[] {
  const out: string[] = [];
  const push = (u: string | null | undefined) => {
    if (u && !out.includes(u)) out.push(u);
  };
  push(inv.faviconUrl?.trim().startsWith('http') ? inv.faviconUrl.trim() : null);
  if (inv.website) {
    try {
      const host = new URL(inv.website.startsWith('http') ? inv.website : `https://${inv.website}`)
        .hostname.replace(/^www\./i, '');
      push(`https://${host}/apple-touch-icon.png`);
      push(`https://${host}/favicon.png`);
      push(`https://${host}/favicon.ico`);
      push(`https://icons.duckduckgo.com/ip3/${host}.ico`);
      push(`https://www.google.com/s2/favicons?domain=${host}&sz=128`);
      push(`https://logo.clearbit.com/${host}`);
    } catch {
      /* ignore */
    }
    push(remoteFaviconForWebsite(inv.website));
  }
  return out;
}

async function downloadToPng128(url: string, dest: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'HashtagWeb3-LogoBot/1.0' },
      redirect: 'follow',
    });
    if (!res.ok && res.status !== 404) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength < MIN_BYTES) return false;
    const sharp = (await import('sharp')).default;
    await sharp(buf)
      .resize(128, 128, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .png()
      .toFile(dest);
    if (fs.statSync(dest).size < MIN_BYTES) return false;
    if (isKnownBadInvestorFaviconFile(dest)) {
      fs.unlinkSync(dest);
      return false;
    }
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

async function mirrorInvestorPng(inv: Investor, dest: string): Promise<boolean> {
  for (const url of faviconCandidates(inv)) {
    if (await downloadToPng128(url, dest)) return true;
  }
  return false;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const investors = JSON.parse(fs.readFileSync(INVESTORS_PATH, 'utf8')) as Investor[];
  let targets = investors.filter((i) => i.slug);
  if (limit) targets = targets.slice(0, limit);

  let companyReuse = 0;
  let skipped = 0;
  let fetched = 0;
  let failed = 0;
  let jsonUpdates = 0;

  for (const inv of targets) {
    const logoKey = investorLogoKey(inv);
    const companyLogo = resolveCompanyLogo(logoKey);
    if (companyLogo) {
      if (APPLY_JSON && inv.faviconUrl !== companyLogo) {
        if (!DRY_RUN) inv.faviconUrl = companyLogo;
        jsonUpdates += 1;
      }
      companyReuse += 1;
      continue;
    }

    const dest = path.join(OUT_DIR, `${inv.slug}.png`);
    const publicPath = investorLocalFaviconPublicPath(inv.slug);
    const destNeedsReplace =
      fs.existsSync(dest) &&
      (fs.statSync(dest).size <= MIN_BYTES || (REPLACE_KNOWN_BAD && isKnownBadInvestorFaviconFile(dest)));
    if (destNeedsReplace && !DRY_RUN) {
      try {
        fs.unlinkSync(dest);
      } catch {
        /* ignore */
      }
    }
    if (SKIP_EXISTING && fs.existsSync(dest) && fs.statSync(dest).size > MIN_BYTES && !isKnownBadInvestorFaviconFile(dest)) {
      skipped += 1;
      if (APPLY_JSON && inv.faviconUrl !== publicPath) {
        if (!DRY_RUN) inv.faviconUrl = publicPath;
        jsonUpdates += 1;
      }
      continue;
    }

    if (DRY_RUN) {
      console.log(`${inv.slug}\tcandidates\t${faviconCandidates(inv).join(' | ')}`);
      continue;
    }

    if (await mirrorInvestorPng(inv, dest)) {
      fetched += 1;
      if (APPLY_JSON && inv.faviconUrl !== publicPath) {
        inv.faviconUrl = publicPath;
        jsonUpdates += 1;
      }
    } else {
      failed += 1;
      console.warn(`failed\t${inv.slug}`);
    }
  }

  if (APPLY_JSON && !DRY_RUN) {
    fs.writeFileSync(INVESTORS_PATH, `${JSON.stringify(investors, null, 2)}\n`);
  }

  console.log(
    JSON.stringify(
      {
        attempted: targets.length,
        companyReuse,
        skipped,
        fetched,
        failed,
        jsonUpdates,
        dryRun: DRY_RUN,
        applyJson: APPLY_JSON,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});