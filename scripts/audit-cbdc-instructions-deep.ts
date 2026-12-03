/**
 * Deep instruction-leak scan: every sentence in rendered CBDC overviews + manual intros.
 * Run: npx tsx scripts/audit-cbdc-instructions-deep.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import { buildCbdcOverviewMarkdown } from '../src/lib/cbdc-display';
import { stripCbdcOverviewMarkdown, parseCbdcOverviewBlocks } from '../src/lib/cbdc-overview-format';
import { findCbdcEditorialInstructions } from '../src/lib/cbdc-editorial-instructions';
import { CBDC_META_LEAK_PATTERN } from '../src/lib/cbdc-reader-prose';

const DEEP_SENTENCE_PATTERNS: { label: string; re: RegExp }[] = [
  { label: 'imperative-compare', re: /(?:^|\.\s+)Compare\b/i },
  { label: 'imperative-pair', re: /\bPair (?:this|it) with\b/i },
  { label: 'imperative-distinguish', re: /\bDistinguish between\b/i },
  { label: 'imperative-remember', re: /\bRemember (?:that|to)\b/i },
  { label: 'imperative-ensure', re: /(?:^|\.\s+)Ensure (?:that|you)\b/i },
  { label: 'imperative-do-not', re: /\bDo not (?:cite|list|conflate|mix|confuse|file)\b/i },
  { label: 'note-for-writer', re: /\bNote that (?:this|the|we)\b/i },
  { label: 'writer-you', re: /\b(?:^|\. )You should\b/i },
  { label: 'catalogue-voice', re: /\b(?:^|\. )We (?:list|treat|classify|label)\b/i },
  { label: 'hashtag-site', re: /\bhashtagweb3\b/i },
  { label: 'slug-mention', re: /\b(?:this|the) slug\b/i },
  { label: 'status-label-meta', re: /\b(?:right|honest|reader|correct) label\b/i },
  { label: 'cite-as-instruction', re: /\bcite (?:this|it|them) as\b/i },
  { label: 'count-as-instruction', re: /\bshould not be counted\b/i },
  { label: 'not-merely-exist', re: /\bnot merely exist\b/i },
  { label: 'has-to-beat-that', re: /\bhas to beat that\b/i },
  { label: 'policy-heading-not-wallet', re: /\bpolicy heading, not a wallet\b/i },
  { label: 'mislabel-as', re: /\bmislabel .+ as\b/i },
  { label: 'file-under', re: /\bfile (?:this|it) (?:under|as)\b/i },
  { label: 'use-the-linked', re: /\buse the linked\b/i },
  { label: 'editorial-guide', re: /\beditorial guide\b/i },
  { label: 'cms-field', re: /\b(?:catalog|tracker) (?:field|row|slug)\b/i },
  { label: 'treat-imperative', re: /(?:^|\. )Treat [A-Za-z][\w-]+ as\b/i },
  { label: 'look-for', re: /\bLook for (?:a|the)\b/i },
  { label: 'watch-for', re: /\bWatch for (?:a|the)\b/i },
  { label: 'before-treating', re: /\bbefore treating\b/i },
  { label: 'meta-leak', re: CBDC_META_LEAK_PATTERN },
  { label: 'instruction-pack', re: /./i }, // placeholder replaced below
];

// Remove placeholder; editorial pack checked separately
DEEP_SENTENCE_PATTERNS.pop();

function sentences(text: string): string[] {
  return stripCbdcOverviewMarkdown(text)
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16);
}

type Hit = { slug: string; source: string; label: string; sentence: string };

const hits: Hit[] = [];

function scanSentences(slug: string, source: string, text: string) {
  for (const sentence of sentences(text)) {
    const editorial = findCbdcEditorialInstructions(sentence);
    if (editorial) {
      hits.push({ slug, source, label: 'editorial-instruction-pack', sentence: sentence.slice(0, 220) });
      continue;
    }
    for (const { label, re } of DEEP_SENTENCE_PATTERNS) {
      re.lastIndex = 0;
      if (re.test(sentence)) {
        hits.push({ slug, source, label, sentence: sentence.slice(0, 220) });
        break;
      }
    }
  }
}

const catalog = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'content/cbdc-catalog.json'), 'utf-8')
) as CbdcProfile[];

for (const row of catalog) {
  const markdown = buildCbdcOverviewMarkdown(row);
  scanSentences(row.slug, 'rendered', markdown);
  const { introParagraphs, sections } = parseCbdcOverviewBlocks(markdown);
  for (const p of introParagraphs) scanSentences(row.slug, 'intro-only', p);
  for (const s of sections) {
    for (const p of s.paragraphs) scanSentences(row.slug, `section:${s.heading}`, p);
  }
  if (row.goals) scanSentences(row.slug, 'stored-goals', row.goals);
  if (row.description) scanSentences(row.slug, 'description', row.description);
}

const manual = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'content/cbdc-manual-intros.json'), 'utf-8')
) as Record<string, string>;
for (const [slug, intro] of Object.entries(manual)) {
  scanSentences(slug, 'manual-intro', intro);
}

const bySlug = new Map<string, Hit[]>();
for (const hit of hits) {
  const list = bySlug.get(hit.slug) || [];
  list.push(hit);
  bySlug.set(hit.slug, list);
}

if (bySlug.size === 0) {
  console.log(
    `Deep scan clean: ${catalog.length} CBDC pages, ${DEEP_SENTENCE_PATTERNS.length + 1} sentence rules, manual intros included.`
  );
  process.exit(0);
}

console.error(`Deep scan found ${bySlug.size} slug(s) with possible instruction leaks:\n`);
for (const [slug, list] of [...bySlug.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  console.error(`## ${slug}`);
  for (const hit of list) {
    console.error(`  [${hit.source}] ${hit.label}`);
    console.error(`    ${hit.sentence}`);
  }
  console.error('');
}
process.exit(1);