#!/usr/bin/env tsx
import fs from 'node:fs';
import { fetchWikipediaPortraitUrl, sleep } from './lib/kol-wikipedia-portrait';
import { kolAvatarUrl, type Web3Kol } from '../src/lib/kol';

const gaps = JSON.parse(fs.readFileSync('content/kol-avatar-gaps.json', 'utf8')).gaps as Array<{ slug: string; name: string }>;
const sources = JSON.parse(fs.readFileSync('content/kols-import-sources.json', 'utf8')) as Record<
  string,
  { primaryOrganization?: string }
>;
const famous = new Set(['montel williams', 'jerry woodall', 'tata harper']);

async function main() {
  const hits: Array<{ slug: string; imageUrl: string; sourceUrl: string }> = [];
  for (const g of gaps) {
    const org = sources[g.slug]?.primaryOrganization;
    const isFamous = famous.has(g.name.toLowerCase());
    const r = await fetchWikipediaPortraitUrl(g.name, org, { requireOrgMatch: !isFamous });
    await sleep(450);
    if (r) hits.push({ slug: g.slug, ...r });
  }
  console.log(JSON.stringify(hits, null, 2));
}

main();