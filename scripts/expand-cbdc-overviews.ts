/**
 * Persist formatted overviews into content/cbdc-catalog.json. Do not pad to a word count.
 *
 *   npx tsx scripts/expand-cbdc-overviews.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import { synthesizeCatalogGoals } from '../src/lib/cbdc-display';
import {
  CBDC_HARD_MIN_WORDS,
  CBDC_MIN_OVERVIEW_WORDS,
  cbdcOverviewWordCount,
  formatCbdcOverviewMarkdown,
  stripCbdcOverviewMarkdown,
  stripTemplateSectionsFromGoals,
} from '../src/lib/cbdc-overview-format';

const CATALOG_PATH = path.join(process.cwd(), 'content', 'cbdc-catalog.json');
const apply = process.argv.includes('--apply');

function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8')) as CbdcProfile[];
  let updated = 0;
  let belowMin = 0;

  const next = catalog.map((row) => {
    let introOnly = stripTemplateSectionsFromGoals(row.goals || '');
    let formatted = formatCbdcOverviewMarkdown({ ...row, goals: introOnly });
    let words = cbdcOverviewWordCount(stripCbdcOverviewMarkdown(formatted));
    if (words < CBDC_MIN_OVERVIEW_WORDS) {
      introOnly = stripTemplateSectionsFromGoals(synthesizeCatalogGoals(row));
      formatted = formatCbdcOverviewMarkdown({ ...row, goals: introOnly });
      words = cbdcOverviewWordCount(stripCbdcOverviewMarkdown(formatted));
    }
    if (words < CBDC_HARD_MIN_WORDS) belowMin++;
    if (formatted !== (row.goals || '').trim()) updated++;
    return { ...row, goals: formatted };
  });

  if (belowMin > 0) {
    console.error(`Still below ${CBDC_HARD_MIN_WORDS} words: ${belowMin} rows`);
    process.exit(1);
  }

  if (apply) {
    fs.writeFileSync(CATALOG_PATH, JSON.stringify(next, null, 2));
    console.log(`Expanded ${updated}/${catalog.length} CBDC overviews (min ${CBDC_MIN_OVERVIEW_WORDS} words)`);
  } else {
    console.log(`Dry run: would update ${updated}/${catalog.length} rows`);
  }
}

main();