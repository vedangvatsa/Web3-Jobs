import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import {
  buildCbdcOverview,
  buildCbdcOverviewMarkdown,
  getCbdcDisplayCurrency,
  isGenericCbdcCurrencyName,
  isPollutedCbdcOverview,
  CBDC_MIN_OVERVIEW_WORDS,
  cbdcOverviewWordCount,
} from '../src/lib/cbdc-display';
import { parseCbdcOverviewBlocks, stripCbdcOverviewMarkdown } from '../src/lib/cbdc-overview-format';
import { assertCleanCbdcProse } from '../src/lib/cbdc-prose-sanitize';

const catalog = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'content/cbdc-catalog.json'), 'utf-8')
) as CbdcProfile[];

let thinGoals = 0;
let genericNames = 0;

for (const row of catalog) {
  assert.ok(row.slug, `missing slug for id ${row.id}`);
  assert.ok(row.country, `missing country for ${row.slug}`);
  assert.ok(row.centralBank, `missing central bank for ${row.slug}`);

  const markdown = buildCbdcOverviewMarkdown(row);
  const plain = buildCbdcOverview(row);
  const words = cbdcOverviewWordCount(stripCbdcOverviewMarkdown(markdown));

  assert.ok(words >= CBDC_MIN_OVERVIEW_WORDS, `${row.slug}: ${words} words (need ${CBDC_MIN_OVERVIEW_WORDS})`);
  assert.ok(plain.length >= 80, `${row.slug}: plain overview too short`);
  assert.ok(!isPollutedCbdcOverview(row.goals || ''), `${row.slug}: polluted stored goals`);

  const { introParagraphs, sections } = parseCbdcOverviewBlocks(markdown);
  assert.ok(
    introParagraphs.length + sections.length >= 2,
    `${row.slug}: expected formatted sections`
  );
  assert.ok(sections.length >= 1, `${row.slug}: missing ## section headings`);

  if (cbdcOverviewWordCount(stripCbdcOverviewMarkdown(row.goals || '')) < 35) thinGoals++;
  if (isGenericCbdcCurrencyName(row.digitalCurrency)) genericNames++;

  const display = getCbdcDisplayCurrency(row);
  assert.ok(!isGenericCbdcCurrencyName(display), `${row.slug}: display name still generic`);

  assertCleanCbdcProse(markdown, row.slug);
  assertCleanCbdcProse(row.goals || '', row.slug);
}

assert.equal(genericNames, 0, `generic digitalCurrency rows: ${genericNames}`);

console.log(
  `CBDC catalog quality OK (${catalog.length} rows, min ${CBDC_MIN_OVERVIEW_WORDS} words, thin stored goals: ${thinGoals})`
);