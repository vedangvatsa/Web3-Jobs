/**
 * One-off deep audit: meta leaks, boilerplate on page, word counts, pollution.
 * Run: npx tsx scripts/audit-cbdc-leaks.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import {
  buildCbdcOverview,
  buildCbdcOverviewMarkdown,
  isPollutedCbdcOverview,
} from '../src/lib/cbdc-display';
import {
  CBDC_HARD_MIN_WORDS,
  CBDC_MIN_OVERVIEW_WORDS,
  cbdcOverviewWordCount,
  isCbdcTemplateBoilerplate,
  parseCbdcOverviewBlocks,
  stripCbdcOverviewMarkdown,
} from '../src/lib/cbdc-overview-format';
import { CBDC_META_LEAK_PATTERN } from '../src/lib/cbdc-reader-prose';
import { assertCleanCbdcProse } from '../src/lib/cbdc-prose-sanitize';

const catalog = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'content/cbdc-catalog.json'), 'utf-8')
) as CbdcProfile[];

import { isCbdcScrapeGarbage } from '../src/lib/cbdc-prose-sanitize';

const TRACKER_VOICE =
  /\b(public tracker data lists|the public tracker lists|the tracker describes|the tracker notes)\b/i;

type Issue = { slug: string; kind: string; detail: string };
const issues: Issue[] = [];

function checkText(slug: string, label: string, text: string) {
  if (!text?.trim()) return;
  try {
    assertCleanCbdcProse(text, slug);
  } catch (e) {
    issues.push({ slug, kind: 'assertClean', detail: `${label}: ${(e as Error).message}` });
  }
  if (CBDC_META_LEAK_PATTERN.test(text)) {
    issues.push({
      slug,
      kind: 'meta-leak',
      detail: `${label}: ${text.match(CBDC_META_LEAK_PATTERN)?.[0]}`,
    });
  }
  if (isCbdcScrapeGarbage(text)) {
    issues.push({ slug, kind: 'scrape-garbage', detail: `${label}: scrape chrome in copy` });
  }
}

let minWords = 99999;
let below200 = 0;
let below250 = 0;
let thinSchema = 0;
let trackerVoiceRendered = 0;
let polluted = 0;

for (const row of catalog) {
  const rendered = buildCbdcOverviewMarkdown(row);
  const schema = buildCbdcOverview(row);
  const stored = row.goals || '';
  const desc = row.description || '';

  const words = cbdcOverviewWordCount(stripCbdcOverviewMarkdown(rendered));
  minWords = Math.min(minWords, words);
  if (words < CBDC_HARD_MIN_WORDS) below200++;
  if (words < CBDC_MIN_OVERVIEW_WORDS) below250++;

  checkText(row.slug, 'rendered', rendered);
  checkText(row.slug, 'stored', stored);
  checkText(row.slug, 'schema', schema);
  if (desc) checkText(row.slug, 'description-field', desc);

  if (TRACKER_VOICE.test(rendered)) trackerVoiceRendered++;
  if (TRACKER_VOICE.test(schema)) {
    issues.push({ slug: row.slug, kind: 'tracker-voice-schema', detail: schema.slice(0, 140) });
  }
  if (isPollutedCbdcOverview(stored)) polluted++;

  const { introParagraphs, sections } = parseCbdcOverviewBlocks(rendered);
  for (const p of [...introParagraphs, ...sections.flatMap((s) => s.paragraphs)]) {
    if (isCbdcTemplateBoilerplate(p)) {
      issues.push({ slug: row.slug, kind: 'boilerplate-visible', detail: p.slice(0, 120) });
    }
  }

  if (cbdcOverviewWordCount(schema) < 80) thinSchema++;
  if (introParagraphs.some((p) => isCbdcScrapeGarbage(p))) {
    issues.push({ slug: row.slug, kind: 'junk-intro', detail: introParagraphs[0]?.slice(0, 120) || '' });
  }
}

console.log('=== CBDC deep audit ===');
console.log('profiles', catalog.length);
console.log('rendered words: min', minWords, 'below200', below200, 'below250', below250);
console.log('polluted stored goals', polluted);
console.log('tracker-voice paragraphs in rendered', trackerVoiceRendered);
console.log('thin JSON-LD schema text (<80w)', thinSchema);
console.log('total issues', issues.length);

if (issues.length > 0) {
  const byKind: Record<string, number> = {};
  for (const i of issues) byKind[i.kind] = (byKind[i.kind] || 0) + 1;
  console.log('by kind', byKind);
  for (const i of issues.slice(0, 40)) console.log(JSON.stringify(i));
  process.exit(1);
}

console.log('OK: no meta leaks, no visible boilerplate, prose rules pass');