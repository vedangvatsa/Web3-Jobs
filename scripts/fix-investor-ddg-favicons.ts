/**
 * Replace DuckDuckGo ip3 favicon URLs on investors with Google gstatic (site favicon pattern).
 * DDG often returns an 8-byte placeholder when no favicon is cached.
 *
 * Usage: npx tsx scripts/fix-investor-ddg-favicons.ts
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(process.cwd(), 'content', 'investors-runtime.json');

type Investor = {
  slug: string;
  website?: string;
  companySlug?: string;
  faviconUrl?: string;
};

function faviconUrlForWebsite(website: string): string | null {
  try {
    const host = new URL(website.startsWith('http') ? website : `https://${website}`)
      .hostname.replace(/^www\./i, '');
    const targetHost = host.includes('franklintempleton.com') ? 'careers.franklintempleton.com' : host;
    return `https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${targetHost}&size=128`;
  } catch {
    return null;
  }
}

const INVESTOR_COMPANY_SLUG_OVERRIDES: Record<string, string> = {
  'franklin-templeton-vc': 'franklin-templeton',
};

function main() {
  const investors = JSON.parse(fs.readFileSync(ROOT, 'utf8')) as Investor[];
  let faviconUpdates = 0;
  let companySlugUpdates = 0;

  for (const inv of investors) {
    const overrideSlug = INVESTOR_COMPANY_SLUG_OVERRIDES[inv.slug];
    if (overrideSlug && inv.companySlug !== overrideSlug) {
      inv.companySlug = overrideSlug;
      companySlugUpdates += 1;
    }

    if (!inv.faviconUrl?.includes('icons.duckduckgo.com/ip3/')) continue;
    const next = inv.website ? faviconUrlForWebsite(inv.website) : null;
    if (!next || next === inv.faviconUrl) continue;
    inv.faviconUrl = next;
    faviconUpdates += 1;
  }

  fs.writeFileSync(ROOT, `${JSON.stringify(investors, null, 2)}\n`);
  console.log(`Updated ${faviconUpdates} faviconUrl(s), ${companySlugUpdates} companySlug(s).`);
}

main();