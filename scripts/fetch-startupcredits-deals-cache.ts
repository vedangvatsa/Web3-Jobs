/**
 * Download startupcredits.fyi deals.json for the application pack (not grants import).
 *
 * Usage:
 *   npx tsx scripts/fetch-startupcredits-deals-cache.ts
 *   npm run fetch:startupcredits-deals
 *   npx tsx scripts/fetch-startupcredits-deals-cache.ts --json
 */
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.join(process.cwd(), '.cache', 'startupcredits-deals.json');
const URL = 'https://startupcredits.fyi/deals.json';
const jsonOut = process.argv.includes('--json');

type Deal = {
  slug: string;
  program: string;
  valueUsd: number;
  requiresPartner?: boolean;
  category?: string;
  url?: string;
};

async function main(): Promise<void> {
  const res = await fetch(URL, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${URL}`);
  }
  const json = (await res.json()) as { generatedAt?: string; updatedAt?: string; deals: Deal[] };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, `${JSON.stringify(json, null, 2)}\n`, 'utf8');
  const deals = Array.isArray(json.deals) ? json.deals : [];
  const direct = deals
    .filter((d) => !d.requiresPartner && d.category !== 'perk-bundles')
    .sort((a, b) => b.valueUsd - a.valueUsd);
  const generatedAt = json.generatedAt ?? json.updatedAt ?? null;
  const summary = {
    cachePath: OUT,
    cachedAt: new Date().toISOString().slice(0, 10),
    sourceGeneratedAt: generatedAt,
    totalDeals: deals.length,
    directApplyCount: direct.length,
    topDirect: direct.slice(0, 10).map((d) => ({
      slug: d.slug,
      valueUsd: d.valueUsd,
      url: d.url,
    })),
  };

  if (jsonOut) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }
  console.log(`Wrote ${OUT}`);
  console.log(`deals: ${summary.totalDeals}, direct (no partner): ${summary.directApplyCount}`);
  if (generatedAt) console.log(`catalog timestamp: ${generatedAt}`);
  console.log('top direct apply:');
  for (const row of summary.topDirect) {
    console.log(`  ${row.valueUsd.toLocaleString('en-US')}  ${row.slug}  ${row.url ?? ''}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});