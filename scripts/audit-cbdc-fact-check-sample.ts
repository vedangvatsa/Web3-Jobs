/**
 * Sample automated fact alignment: key phrases from rendered overview vs Jina fetch of primary URL.
 * Does not gate CI (network + heuristics). For editorial queue triage.
 *
 *   npm run audit:cbdc-facts
 *   npx tsx scripts/audit-cbdc-fact-check-sample.ts --slug=singapore-cbdc
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import { buildCbdcOverviewMarkdown } from '../src/lib/cbdc-display';
import { stripCbdcOverviewMarkdown } from '../src/lib/cbdc-overview-format';
import { firstCbdcHttpsUrl } from '../src/lib/cbdc-source';
import { grantFetchUserAgent } from './lib/grant-page-extract';

const SAMPLE_SLUGS = [
  'singapore-cbdc',
  'bolivia',
  'e-naira',
  'e-cny',
  'wholesale-euro',
  'digital-euro',
  'digital-rupee',
  'dirham',
  'digital-ruble',
  'e-krona',
  'digital-loonie',
  'sand-dollar',
  'mbridge',
  'honduras',
  'digital-lari',
] as const;

const CATALOG_PATH = path.join(process.cwd(), 'content/cbdc-catalog.json');
const args = process.argv.slice(2);
const slugArg = args.find((a) => a.startsWith('--slug='));
const onlySlug = slugArg?.split('=')[1]?.trim();

function extractCheckPhrases(plain: string): string[] {
  const sentences = plain
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 40);
  const phrases: string[] = [];
  for (const s of sentences.slice(0, 8)) {
    const digits = s.match(/\b20\d{2}\b|\b\d{1,3}(?:,\d{3})+\b/g);
    const proper = s.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3}\b/g);
    if (digits?.[0]) phrases.push(digits[0]);
    if (proper?.[0] && proper[0].length >= 6) phrases.push(proper[0]);
    const words = s
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 8);
    if (words[0]) phrases.push(words[0]);
  }
  return [...new Set(phrases)].slice(0, 5);
}

async function fetchSourceText(url: string): Promise<string | null> {
  try {
    if (/\.pdf(?:$|[?#])/i.test(url)) {
      const res = await fetch(`https://r.jina.ai/${url}`, {
        headers: { accept: 'text/plain', 'user-agent': grantFetchUserAgent() },
        signal: AbortSignal.timeout(90_000),
      });
      if (res.ok) {
        const text = await res.text();
        if (text.length >= 200) return text;
      }
    }
    const res = await fetch(`https://r.jina.ai/${url}`, {
      headers: { accept: 'text/plain', 'user-agent': grantFetchUserAgent() },
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text.length >= 200 ? text : null;
  } catch {
    return null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

type Verdict = 'MATCH' | 'PARTIAL' | 'UNVERIFIABLE' | 'SKIPPED';

async function auditRow(row: CbdcProfile): Promise<{ slug: string; verdict: Verdict; detail: string }> {
  const url = firstCbdcHttpsUrl(row.announcementLink, row.whitepaperLink);
  if (!url) return { slug: row.slug, verdict: 'SKIPPED', detail: 'no https source' };

  const plain = stripCbdcOverviewMarkdown(buildCbdcOverviewMarkdown(row));
  const phrases = extractCheckPhrases(plain);
  if (phrases.length === 0) {
    return { slug: row.slug, verdict: 'UNVERIFIABLE', detail: 'no phrases extracted' };
  }

  const source = await fetchSourceText(url);
  if (!source) {
    return { slug: row.slug, verdict: 'UNVERIFIABLE', detail: 'source fetch failed' };
  }

  const hay = source.toLowerCase();
  const hits = phrases.filter((p) => hay.includes(p.toLowerCase()));
  if (hits.length >= Math.min(3, phrases.length)) {
    return { slug: row.slug, verdict: 'MATCH', detail: `${hits.length}/${phrases.length} phrases` };
  }
  if (hits.length >= 1) {
    return { slug: row.slug, verdict: 'PARTIAL', detail: `${hits.length}/${phrases.length}: ${hits.join(', ')}` };
  }
  return { slug: row.slug, verdict: 'UNVERIFIABLE', detail: `0/${phrases.length} in source` };
}

async function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8')) as CbdcProfile[];
  const bySlug = new Map(catalog.map((r) => [r.slug, r]));
  const slugs = onlySlug ? [onlySlug] : [...SAMPLE_SLUGS];
  const results: Awaited<ReturnType<typeof auditRow>>[] = [];

  for (const slug of slugs) {
    const row = bySlug.get(slug);
    if (!row) {
      results.push({ slug, verdict: 'SKIPPED', detail: 'not in catalog' });
      continue;
    }
    results.push(await auditRow(row));
    await sleep(600);
  }

  console.log('slug\tverdict\tdetail');
  for (const r of results) console.log(`${r.slug}\t${r.verdict}\t${r.detail}`);

  const match = results.filter((r) => r.verdict === 'MATCH').length;
  console.log(`\nSample: ${match}/${results.length} MATCH (heuristic only; not human fact-check).`);
}

main();