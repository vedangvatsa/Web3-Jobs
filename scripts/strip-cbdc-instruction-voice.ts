/**
 * Rewrite leftover CMS/instruction voice in researched intros, then reformat catalog.
 *   npx tsx scripts/strip-cbdc-instruction-voice.ts --apply
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import { formatCbdcOverviewMarkdown } from '../src/lib/cbdc-overview-format';

const ROOT = process.cwd();
const MANUAL_PATH = path.join(ROOT, 'content/cbdc-manual-intros.json');
const CATALOG_PATH = path.join(ROOT, 'content/cbdc-catalog.json');
const apply = process.argv.includes('--apply');

const REPLACES: [string, string][] = [
  [
    'Cite it as an exploratory sandbox.',
    'It is an exploratory sandbox.',
  ],
  [
    'Treat this as a horizon study, not a wallet launch.',
    'It is a horizon study, not a wallet launch.',
  ],
  [
    'A reader should not treat FedNow as a CBDC, or treat Hamilton as a production currency.',
    'FedNow is not a CBDC, and Hamilton is not a production currency.',
  ],
  [
    'Treat tracker status labels with care and read PBOC and municipal disclosures for the current operational picture.',
    'Secondary status labels can lag. PBOC and municipal disclosures are the current operational picture.',
  ],
  [
    'Readers should still separate the retail Digital Tenge from wholesale or cross-border tenge experiments, which appear as distinct tracker rows.',
    'The retail Digital Tenge is separate from wholesale or cross-border tenge experiments.',
  ],
  [
    'Treat Samara as a research PoC, not a product brand.',
    'Samara is a research proof of concept, not a product brand.',
  ],
  [
    '(a separate tracker row)',
    '(a separate wholesale programme)',
  ],
  [
    'Treat official statements as intent, and look for technical papers, wallet providers, and legal texts before calling it a working programme.',
    'Official statements are intent until technical papers, wallet providers, and legal texts show a working programme.',
  ],
  [
    'Treat state media launch language as a claim, and look for wallet rules, holding limits, and bank-integration circulars.',
    'State media launch language is a claim until wallet rules, holding limits, and bank-integration circulars exist.',
  ],
  [
    "An 'E-ringgit' tracker row that still says research should not be read as a delayed copy of e-CNY.",
    'An e-ringgit still labelled research is not a delayed copy of e-CNY.',
  ],
  [
    'Cite Agila if the question is interbank DLT.',
    'Agila is the remaining interbank DLT experiment.',
  ],
  [
    'Cite the paper as a concept study.',
    'The paper is a concept study.',
  ],
  [
    "the catalog's 'Diigital Lek' spelling is a source typo",
    "an earlier 'Diigital Lek' spelling was a source typo",
  ],
  [
    'Treat this as central-bank staff analysis.',
    'This is central-bank staff analysis.',
  ],
  [
    'Cite BCP educational material, not a launch.',
    'BCP educational material is the public record, not a launch.',
  ],
  [
    'keep the country in research.',
    'Morocco stays in research.',
  ],
  [
    'Cite the paper, not a launch.',
    'The results paper is the public record, not a launch.',
  ],
  [
    'The Bank of Japan row is the Tokyo side of the same project.',
    'The Bank of Japan side is the Tokyo half of the same project.',
  ],
  [
    'Cite the joint reports.',
    'The joint reports are the public record.',
  ],
  [
    'which is why tracker slugs split.',
    'which is why the two programmes are listed separately.',
  ],
  [
    'Those remarks sit in a tracker as research. They should not be read as a live project.',
    'Those remarks are still labelled research. They are not a live project.',
  ],
  [
    'and later cross-border uses (a separate wholesale programme)',
    'and later cross-border uses (a separate cross-border programme)',
  ],
];

const manuals = JSON.parse(fs.readFileSync(MANUAL_PATH, 'utf-8')) as Record<string, string>;
let changed = 0;
for (const [slug, text] of Object.entries(manuals)) {
  let next = text;
  for (const [from, to] of REPLACES) {
    if (next.includes(from)) next = next.split(from).join(to);
  }
  if (next !== text) {
    manuals[slug] = next;
    changed++;
  }
}

const leftovers: string[] = [];
const leftoverRe =
  /\bDo not |\bCite (it|the|Agila|BCP|this)\b|\bReaders should\b|\bTreat (this|tracker|Samara|official|state)\b|\btracker row\b|\btracker slugs\b|\bsit in a tracker\b|\bcatalog's\b/;
for (const [slug, text] of Object.entries(manuals)) {
  if (leftoverRe.test(text)) leftovers.push(slug);
}

console.log(`Would rewrite ${changed} manuals; leftover instruction voice in ${leftovers.length}`);
if (leftovers.length) console.log(leftovers.join(', '));

if (apply) {
  fs.writeFileSync(MANUAL_PATH, JSON.stringify(manuals, null, 2) + '\n');
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8')) as CbdcProfile[];
  const nextCatalog = catalog.map((row) => ({
    ...row,
    goals: formatCbdcOverviewMarkdown({
      ...row,
      goals: manuals[row.slug] || row.goals,
    }),
  }));
  fs.writeFileSync(CATALOG_PATH, JSON.stringify(nextCatalog, null, 2) + '\n');
  console.log(`Rewrote ${changed} manuals and ${nextCatalog.length} catalog rows`);
}
