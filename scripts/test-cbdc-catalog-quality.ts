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
  cbdcOverviewWordCount,
} from '../src/lib/cbdc-display';
import {
  CBDC_HARD_MIN_WORDS,
  CBDC_MIN_OVERVIEW_WORDS as CBDC_TARGET_WORDS,
  isCbdcTemplateBoilerplate,
  parseCbdcOverviewBlocks,
  stripCbdcOverviewMarkdown,
} from '../src/lib/cbdc-overview-format';
import {
  assertCleanCbdcProse,
  isCbdcScrapeGarbage,
  isCbdcStoredParagraphJunk,
} from '../src/lib/cbdc-prose-sanitize';
import { CBDC_META_LEAK_PATTERN } from '../src/lib/cbdc-reader-prose';

const catalog = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'content/cbdc-catalog.json'), 'utf-8')
) as CbdcProfile[];

let thinGoals = 0;
let genericNames = 0;
let thinResearchIntro = 0;

for (const row of catalog) {
  assert.ok(row.slug, `missing slug for id ${row.id}`);
  assert.ok(row.country, `missing country for ${row.slug}`);
  assert.ok(row.centralBank, `missing central bank for ${row.slug}`);

  const markdown = buildCbdcOverviewMarkdown(row);
  const plain = buildCbdcOverview(row);
  const words = cbdcOverviewWordCount(stripCbdcOverviewMarkdown(markdown));

  assert.ok(
    words >= CBDC_HARD_MIN_WORDS,
    `${row.slug}: ${words} words (hard minimum ${CBDC_HARD_MIN_WORDS})`
  );
  assert.ok(words >= CBDC_TARGET_WORDS, `${row.slug}: ${words} words (target ${CBDC_TARGET_WORDS})`);
  assert.ok(plain.length >= 80, `${row.slug}: plain overview too short`);
  assert.ok(!isPollutedCbdcOverview(row.goals || ''), `${row.slug}: polluted stored goals`);

  const { introParagraphs, sections } = parseCbdcOverviewBlocks(markdown);
  const researchIntroWords = cbdcOverviewWordCount(
    introParagraphs.filter((p) => !isCbdcTemplateBoilerplate(p)).join(' ')
  );
  const hasTrackerSummary =
    Boolean(row.description?.trim()) && cbdcOverviewWordCount(row.description) >= 40;
  if (researchIntroWords < 30 && !row.goalsEnrichedOn && !hasTrackerSummary) {
    assert.fail(
      `${row.slug}: intro has ${researchIntroWords} researched words (need 30+, URL enrichment, or tracker description).`
    );
  }
  if (researchIntroWords < 80 && !row.goalsEnrichedOn && !hasTrackerSummary) {
    thinResearchIntro++;
  }
  assert.ok(
    introParagraphs.length + sections.length >= 2,
    `${row.slug}: expected formatted sections`
  );
  assert.ok(sections.length >= 1, `${row.slug}: missing ## section headings`);
  assert.ok(
    introParagraphs.every((p) => !isCbdcTemplateBoilerplate(p)),
    `${row.slug}: template boilerplate in intro`
  );
  assert.ok(
    !isCbdcScrapeGarbage(markdown),
    `${row.slug}: scrape junk (cookies, CAPTCHA, or fetch warnings) in rendered overview`
  );
  assert.ok(
    !CBDC_META_LEAK_PATTERN.test(markdown),
    `${row.slug}: CMS or tracker-instruction phrasing in rendered overview`
  );
  for (const section of sections) {
    assert.ok(
      section.heading !== 'Sources and verification',
      `${row.slug}: removed template section still present`
    );
    assert.ok(
      !section.paragraphs.some((p) => CBDC_META_LEAK_PATTERN.test(p)),
      `${row.slug}: meta leak in section ${section.heading}`
    );
  }

  if (cbdcOverviewWordCount(stripCbdcOverviewMarkdown(row.goals || '')) < 35) thinGoals++;
  if (isGenericCbdcCurrencyName(row.digitalCurrency)) genericNames++;

  const display = getCbdcDisplayCurrency(row);
  assert.ok(!isGenericCbdcCurrencyName(display), `${row.slug}: display name still generic`);

  assertCleanCbdcProse(markdown, row.slug);
  assertCleanCbdcProse(row.goals || '', row.slug);

  const storedBlocks = parseCbdcOverviewBlocks(row.goals || '');
  const storedParas = [
    ...storedBlocks.introParagraphs,
    ...storedBlocks.sections.flatMap((s) => s.paragraphs),
  ];
  assert.ok(
    storedParas.every((p) => !isCbdcStoredParagraphJunk(p)),
    `${row.slug}: scrape or site-chrome paragraph still in stored goals`
  );
}

assert.equal(genericNames, 0, `generic digitalCurrency rows: ${genericNames}`);

if (thinResearchIntro > 0) {
  console.warn(
    `Warning: ${thinResearchIntro} profiles have <80 words of non-template intro (run enrich:cbdcs -- --apply --refresh)`
  );
}

console.log(
  `CBDC catalog quality OK (${catalog.length} rows, floor ${CBDC_HARD_MIN_WORDS}, target ${CBDC_TARGET_WORDS} words, thin stored goals: ${thinGoals})`
);