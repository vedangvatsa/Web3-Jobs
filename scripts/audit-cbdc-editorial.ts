/**
 * Exhaustive editorial-guidance scan for all CBDC reader copy.
 * Run: npx tsx scripts/audit-cbdc-editorial.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import { buildCbdcOverviewMarkdown } from '../src/lib/cbdc-display';
import { stripCbdcOverviewMarkdown } from '../src/lib/cbdc-overview-format';
import { CBDC_EDITORIAL_INSTRUCTION_PATTERNS } from '../src/lib/cbdc-editorial-instructions';
import { CBDC_META_LEAK_PATTERN } from '../src/lib/cbdc-reader-prose';

const catalog = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'content/cbdc-catalog.json'), 'utf-8')
) as CbdcProfile[];

/** Phrases that address authors, cataloguers, or site structure — not readers. */
const EDITORIAL_PATTERNS: { label: string; re: RegExp }[] = [
  { label: 'meta-leak-regex', re: CBDC_META_LEAK_PATTERN },
  { label: 'do-not-cite', re: /\bdo not cite\b/i },
  { label: 'do-not-list', re: /\bdo not list\b/i },
  { label: 'do-not-file', re: /\bdo not confuse\b/i },
  { label: 'do-not-conflate', re: /\bdo not conflate\b/i },
  { label: 'do-not-mix', re: /\bdo not mix\b/i },
  { label: 'when-writing', re: /\bwhen writing\b/i },
  { label: 'for-readers', re: /\bfor readers\b/i },
  { label: 'this-article', re: /\bthis article\b/i },
  { label: 'this-profile', re: /\bthis profile\b/i },
  { label: 'overview-must', re: /\boverview must\b/i },
  { label: 'editorial', re: /\beditorial guide\b/i },
  { label: 'cms-note', re: /\bcms note\b/i },
  { label: 'cataloguer', re: /\bcatalogu(?:e|ing)\b/i },
  { label: 'tracker-slug', re: /\btracker slug\b/i },
  { label: 'hashtagweb3-label', re: /\bhashtagweb3\b/i },
  { label: 'classified-programme', re: /\bis classified as a .+ programme\b/i },
  { label: 'placed-in-materials', re: /\bhas placed .+ in public materials\b/i },
  { label: 'announcement-on-page', re: /\bannouncement link on this page\b/i },
  { label: 'pair-with-page', re: /\bpair (?:it|this) with\b/i },
  { label: 'read-next-to', re: /\bread (?:it )?next to\b/i },
  { label: 'read-with-row', re: /\bread (?:it )?with the\b/i },
  { label: 'belongs-on', re: /\bbelongs? on the .+ (?:page|row)\b/i },
  { label: 'stale-table', re: /\bstale (?:secondary )?table\b/i },
  { label: 'secondary-table', re: /\bsecondary table\b/i },
  { label: 'writing-instruction', re: /\bpapers should\b/i },
  { label: 'cited-as-study-instruction', re: /\bshould be cited\b/i },
  { label: 'sourced-instruction', re: /\b(?:claims|figures) should be sourced\b/i },
  { label: 'honest-summary', re: /\bthe honest summary\b/i },
  { label: 'study-club', re: /\bstudy club\b/i },
  { label: 'pilot-club', re: /\bpilot club\b/i },
  { label: 'copy-paste', re: /\bcopy-?paste\b/i },
  { label: 'design-notes-need', re: /\bdesign notes need\b/i },
  { label: 'keep-row', re: /\bkeep (?:this )?row\b/i },
  { label: 'mark-row', re: /\bmark the row\b/i },
  { label: 'this-page-phrase', re: /\bthis page\b/i },
  { label: 'this-row-phrase', re: /\bthis row\b/i },
  { label: 'treat-row', re: /\btreat this row\b/i },
  { label: 'pair-page-row', re: /\bpair this (?:page|row)\b/i },
  { label: 'status-on-page', re: /\bstatus on this page\b/i },
  { label: 'page-stays', re: /\bthis page stays\b/i },
  { label: 'page-is-meta', re: /\bthis page is\b/i },
  { label: 'row-is-meta', re: /\bthis row is\b/i },
  { label: 'should-not-be-read', re: /\bshould not be read\b/i },
  { label: 'should-be-read-as', re: /\bshould be read as\b/i },
  { label: 'anyone-listing', re: /\banyone listing\b/i },
  { label: 'usual-error', re: /\busual error on\b/i },
  { label: 'not-on-historical', re: /\bnot on this historical\b/i },
  { label: 'belong-on-the', re: /\bbelong on the\b/i },
  { label: 'tracker-research-status', re: /\btracker research status\b/i },
  { label: 'when-writing-about', re: /\bwhen writing about\b/i },
  { label: 'retail-row-phrase', re: /\bthis (?:retail|wholesale|umbrella) row\b/i },
  { label: 'separate-row-phrase', re: /\b(?:separate|research) row\b/i },
  { label: 'read-it-as', re: /\bread it as a\b/i },
  { label: 'catalog-tell', re: /\bin the catalog\b/i },
  { label: 'if-you-need-quote', re: /\bif you need ['\"]/i },
  { label: 'keep-row-separate', re: /\bkeep the .+ row\b/i },
  { label: 'mixing-inflates', re: /\bmixing the two inflates\b/i },
  { label: 'should-not-be-counted', re: /\bshould not be counted\b/i },
  { label: 'listed-separately', re: /\blisted separately\b/i },
  { label: 'wholesale-rows-emphasise', re: /\bwholesale rows emphasise\b/i },
  ...CBDC_EDITORIAL_INSTRUCTION_PATTERNS.map((re, index) => ({
    label: `instruction-${index}`,
    re,
  })),
];

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);
}

type Hit = { slug: string; field: string; label: string; excerpt: string };

const hits: Hit[] = [];

function scan(slug: string, field: string, text: string) {
  const plain = stripCbdcOverviewMarkdown(text);
  for (const sentence of sentences(plain)) {
    for (const { label, re } of EDITORIAL_PATTERNS) {
      re.lastIndex = 0;
      if (re.test(sentence)) {
        hits.push({ slug, field, label, excerpt: sentence.slice(0, 200) });
        break;
      }
    }
  }
  for (const { label, re } of EDITORIAL_PATTERNS) {
    re.lastIndex = 0;
    if (re.test(plain) && !sentences(plain).some((s) => re.test(s))) {
      hits.push({ slug, field, label, excerpt: plain.slice(0, 200) });
    }
  }
}

for (const row of catalog) {
  const markdown = buildCbdcOverviewMarkdown(row);
  scan(row.slug, 'rendered-overview', markdown);
  if (row.description) scan(row.slug, 'description-field', row.description);
  if (row.goals) scan(row.slug, 'stored-goals', row.goals);
}

const manual = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'content/cbdc-manual-intros.json'), 'utf-8')
) as Record<string, string>;
for (const [slug, intro] of Object.entries(manual)) {
  scan(slug, 'manual-intro', intro);
}

const bySlug = new Map<string, Hit[]>();
for (const hit of hits) {
  const list = bySlug.get(hit.slug) || [];
  list.push(hit);
  bySlug.set(hit.slug, list);
}

if (bySlug.size === 0) {
  console.log(`No editorial guidance in ${catalog.length} CBDC pages (overview, goals, descriptions, manual intros).`);
  process.exit(0);
}

console.error(`Editorial guidance found on ${bySlug.size} slug(s):\n`);
for (const [slug, list] of [...bySlug.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  console.error(`## ${slug}`);
  for (const hit of list) {
    console.error(`  [${hit.field}] ${hit.label}: ${hit.excerpt}`);
  }
  console.error('');
}
process.exit(1);