import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import { buildCbdcOverviewMarkdown } from '../src/lib/cbdc-display';
import {
  isCbdcTemplateBoilerplate,
  parseCbdcOverviewBlocks,
} from '../src/lib/cbdc-overview-format';
import { CBDC_META_LEAK_PATTERN } from '../src/lib/cbdc-reader-prose';

const catalog = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'content/cbdc-catalog.json'), 'utf-8')
) as CbdcProfile[];

const SNIPPETS: [string, RegExp][] = [
  ['listing shows', /\bthe listing shows\b/i],
  ['sources and verification', /sources and verification/i],
  ['tracker shows', /\bthe tracker shows\b/i],
  ['in tracker data', /\bin tracker data\b/i],
  ['catalog status', /\bcatalog status\b/i],
  ['public architecture summaries', /public architecture summaries/i],
  ['issuers have described conventional ledger', /issuers have described the programme around a conventional ledger/i],
  ['public disclosures currently describe', /public central-bank disclosures currently describe/i],
  ['typically target household wallets', /typically target household wallets/i],
  ['would supervise issuance, settlement rules', /would supervise issuance, settlement rules/i],
  ['households and merchants would interact', /households and merchants would interact/i],
  ['policymakers usually weigh offline', /policymakers usually weigh offline resilience/i],
  ['not interchangeable with private stablecoins', /not interchangeable with private stablecoins/i],
  ['remains central-bank money', /remains central-bank money/i],
  ['dates back at least to', /dates back at least to/i],
  ['currently classified in the', /currently classified in the/i],
  ['oversees .+ as a .+ central-bank digital currency initiative', /oversees .+ as a .+ central-bank digital currency initiative/i],
  ['in retail deployment models, consumers and merchants', /in retail deployment models, consumers and merchants/i],
  ['participating financial institutions settle wholesale', /participating financial institutions settle wholesale/i],
  ['architecture relies on a conventional central-bank ledger stack', /architecture relies on a conventional central-bank ledger stack/i],
  ['distributed-ledger technology underpins the core settlement', /distributed-ledger technology underpins the core settlement/i],
  ['for retail usage, distribution follows a two-tier model', /for retail usage, distribution follows a two-tier model/i],
  ['at the wholesale tier, access is restricted', /at the wholesale tier, access is restricted/i],
  ['would set issuance limits, intermediary onboarding', /would set issuance limits, intermediary onboarding/i],
  ['design choices on wallet privacy, programmable settlement', /design choices on wallet privacy, programmable settlement/i],
  ['has placed .+ in public materials since about', /has placed .+ in public materials since about/i],
  ['the ledger approach is described as', /the ledger approach is described as/i],
  ['the published focus is domestic', /the published focus is domestic/i],
  ['readers should', /\breaders should\b/i],
  ['do not cite', /\bdo not cite\b/i],
  ['do not list', /\bdo not list\b/i],
  ['do not merge', /\bdo not merge\b/i],
  ['do not describe', /\bdo not describe\b/i],
  ['do not file', /\bdo not file\b/i],
  ['tracker row', /\btracker row\b/i],
  ['tracker slugs', /\btracker slugs\b/i],
  ['sit in a tracker', /\bsit in a tracker\b/i],
  ['classified as a programme', /is classified as a .+ programme in the .+ stage/i],
  ['justify itself next to', /still has to justify itself next to/i],
  ['missing payment app', /not a missing payment app/i],
  ['programme facts heading', /## Programme facts\b/i],
  ['what would have to be true', /## What would have to be true\b/i],
  ['cite it as', /\bCite it as\b/],
  ['cite the paper', /\bCite the paper\b/],
  ['cite Agila', /\bCite Agila\b/],
  ['readers should', /\bReaders should\b/],
  ['treat this as', /\bTreat this as\b/],
  ['treat tracker', /\bTreat tracker\b/],
  ['unverified ledger padding', /Public notes call the ledger/i],
  ['unverified tech padding', /Named components include/i],
  ['invented operating model', /Two-Tier Supervised Intermediation/i],
  ['blanket not a deposit', /It is not a bank deposit and not a crypto token/i],
];

type Hit = { slug: string; where: string; snippet: string; sample: string };
const hits: Hit[] = [];
const boilerParas: { slug: string; heading: string; sample: string }[] = [];

const snippetCounts = new Map<string, number>();

for (const row of catalog) {
  const rendered = buildCbdcOverviewMarkdown(row);
  const stored = row.goals || '';
  for (const [name, re] of SNIPPETS) {
    for (const [where, text] of [
      ['rendered', rendered],
      ['stored', stored],
    ] as const) {
      if (re.test(text)) {
        snippetCounts.set(name, (snippetCounts.get(name) || 0) + (where === 'rendered' ? 1 : 0));
        if (where === 'rendered') {
          hits.push({
            slug: row.slug,
            where,
            snippet: name,
            sample: (text.match(re)?.[0] || '').slice(0, 80),
          });
        }
      }
    }
    re.lastIndex = 0;
  }
  if (CBDC_META_LEAK_PATTERN.test(rendered)) {
    hits.push({
      slug: row.slug,
      where: 'rendered',
      snippet: 'META_LEAK',
      sample: String(rendered.match(CBDC_META_LEAK_PATTERN)?.[0]),
    });
  }
  const { introParagraphs, sections } = parseCbdcOverviewBlocks(rendered);
  for (const p of introParagraphs) {
    if (isCbdcTemplateBoilerplate(p)) {
      boilerParas.push({ slug: row.slug, heading: 'INTRO', sample: p.slice(0, 100) });
    }
  }
  for (const s of sections) {
    for (const p of s.paragraphs) {
      if (isCbdcTemplateBoilerplate(p)) {
        boilerParas.push({ slug: row.slug, heading: s.heading, sample: p.slice(0, 100) });
      }
    }
  }
}

console.log('profiles', catalog.length);
console.log('\n=== snippet hits (rendered, unique slugs per snippet) ===');
const bySnippet = new Map<string, Set<string>>();
for (const h of hits) {
  if (!bySnippet.has(h.snippet)) bySnippet.set(h.snippet, new Set());
  bySnippet.get(h.snippet)!.add(h.slug);
}
[...bySnippet.entries()]
  .sort((a, b) => b[1].size - a[1].size)
  .forEach(([name, slugs]) => {
    console.log(`${String(slugs.size).padStart(3)}  ${name}`);
    if (slugs.size <= 8) console.log('     ', [...slugs].join(', '));
  });

console.log('\n=== isCbdcTemplateBoilerplate paragraphs on page ===');
console.log('count', boilerParas.length);
boilerParas.slice(0, 20).forEach((b) => console.log(b.slug, b.heading, b.sample));
