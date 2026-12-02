/**
 * Merge researched intros into cbdc-manual-intros.json and rewrite catalog goals.
 *
 *   npx tsx scripts/apply-cbdc-research-intros.ts --apply
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import { formatCbdcOverviewMarkdown } from '../src/lib/cbdc-overview-format';
import { sanitizeCbdcProse } from '../src/lib/cbdc-prose-sanitize';

const ROOT = process.cwd();
const MANUAL_PATH = path.join(ROOT, 'content/cbdc-manual-intros.json');
const CATALOG_PATH = path.join(ROOT, 'content/cbdc-catalog.json');
const apply = process.argv.includes('--apply');

const manuals = JSON.parse(fs.readFileSync(MANUAL_PATH, 'utf-8')) as Record<string, string>;
const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8')) as CbdcProfile[];

const merged = { ...manuals };
for (const [slug, text] of Object.entries(merged)) {
  merged[slug] = text
    .split(/\n\n+/)
    .map((p) => sanitizeCbdcProse(p.trim()))
    .filter(Boolean)
    .join('\n\n');
}

function mergeIntro(_row: CbdcProfile, intro: string): string {
  return intro
    .split(/\n\n+/)
    .map((p) => sanitizeCbdcProse(p.trim()))
    .filter(Boolean)
    .join('\n\n');
}

const nextCatalog = catalog.map((row) => {
  const patched =
    row.slug === 'digital-lek' && /diigital/i.test(row.digitalCurrency)
      ? { ...row, digitalCurrency: 'Digital Lek' }
      : row;
  const intro = merged[patched.slug];
  if (!intro) return { ...patched, goals: formatCbdcOverviewMarkdown(patched) };
  return { ...patched, goals: mergeIntro(patched, intro) };
});

const missing = nextCatalog.filter((r) => !merged[r.slug]).map((r) => r.slug);

if (apply) {
  fs.writeFileSync(MANUAL_PATH, JSON.stringify(merged, null, 2) + '\n');
  fs.writeFileSync(CATALOG_PATH, JSON.stringify(nextCatalog, null, 2) + '\n');
  console.log(
    `Wrote ${Object.keys(merged).length} manuals; catalog ${nextCatalog.length}; missing manuals: ${missing.length}`
  );
  if (missing.length) console.log(missing.join(', '));
} else {
  console.log(`Dry run: ${Object.keys(merged).length} manuals, ${missing.length} catalog rows still without`);
}
