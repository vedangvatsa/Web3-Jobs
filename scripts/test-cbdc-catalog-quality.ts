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
  isCbdcGeneratedPadding,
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
import { firstCbdcHttpsUrl, hasCbdcHttpsSource } from '../src/lib/cbdc-source';

const catalog = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'content/cbdc-catalog.json'), 'utf-8')
) as CbdcProfile[];

let thinGoals = 0;
let genericNames = 0;

for (const row of catalog) {
  assert.ok(row.slug, `missing slug for id ${row.id}`);
  assert.ok(row.country, `missing country for ${row.slug}`);
  assert.ok(row.centralBank, `missing central bank for ${row.slug}`);
  assert.ok(
    hasCbdcHttpsSource(row.announcementLink, row.whitepaperLink),
    `${row.slug}: missing https announcementLink or whitepaperLink`
  );

  const markdown = buildCbdcOverviewMarkdown(row);
  const plain = buildCbdcOverview(row);
  const words = cbdcOverviewWordCount(stripCbdcOverviewMarkdown(markdown));

  assert.ok(
    words >= CBDC_HARD_MIN_WORDS,
    `${row.slug}: ${words} words (hard minimum ${CBDC_HARD_MIN_WORDS})`
  );
  assert.ok(words >= CBDC_TARGET_WORDS, `${row.slug}: ${words} words (need ${CBDC_TARGET_WORDS})`);
  assert.ok(plain.length >= 80, `${row.slug}: plain overview too short`);
  assert.ok(!isPollutedCbdcOverview(row.goals || ''), `${row.slug}: polluted stored goals`);

  const { introParagraphs, sections } = parseCbdcOverviewBlocks(markdown);
  const researchIntroWords = cbdcOverviewWordCount(
    introParagraphs
      .filter((p) => !isCbdcTemplateBoilerplate(p) && !isCbdcGeneratedPadding(p))
      .join(' ')
  );
  if (researchIntroWords < 40) {
    assert.fail(
      `${row.slug}: intro has ${researchIntroWords} researched words (need 40+ of non-template analysis).`
    );
  }
  assert.ok(
    introParagraphs.length >= 2 || sections.length >= 1,
    `${row.slug}: expected more than one block of researched copy`
  );

  const leftoverClone = [
    [/would be .+ central-bank money if issued/i, 'if-issued-clone'],
    [/Official disclosures since \d{4} remain the baseline/i, 'official-disclosures-baseline-clone'],
    [/That usually means .+ already covered the payment job/i, 'usually-means-clone'],
    [/is classified as a .+ programme in the .+ stage/i, 'classified-as-programme'],
    [/still has to justify itself next to/i, 'justify-itself-clone'],
    [/not a missing payment app/i, 'missing-payment-app-clone'],
    [/## Programme facts\b/i, 'programme-facts-heading'],
    [/## What would have to be true\b/i, 'what-would-have-to-be-true-heading'],
    [/\bdo not cite\b/i, 'do-not-cite'],
    [/\bdo not list\b/i, 'do-not-list'],
    [/\bdo not file\b/i, 'do-not-file'],
    [/\btracker row\b/i, 'tracker-row'],
    [/\btracker slugs\b/i, 'tracker-slugs'],
    [/\bsit in a tracker\b/i, 'sit-in-a-tracker'],
    [/\bhas placed .+ in public materials since about/i, 'placed-in-public-materials'],
    [/not merely add another wallet/i, 'missing-wallet-clone'],
    [/\bannouncement link on this page\b/i, 'announcement-link-on-this-page'],
    [/\bshould be cited\b/i, 'should-be-cited'],
    [/\bshould be read\b/i, 'should-be-read'],
    [/\bthis page should\b/i, 'this-page-should'],
    [/\bcopy-paste\b/i, 'copy-paste-meta'],
    [/\bstudy club\b/i, 'study-club-meta'],
    [/\bpilot club\b/i, 'pilot-club-meta'],
    [/\bdesign notes need\b/i, 'design-notes-need'],
    [/\bthis page\b/i, 'this-page-meta'],
    [/\bthis row\b/i, 'this-row-meta'],
    [/\btreat this row\b/i, 'treat-this-row'],
    [/\bpair this (?:page|row)\b/i, 'pair-this'],
    [/\bbelong on the\b/i, 'belong-on-the'],
    [/\bstatus on this page\b/i, 'status-on-this-page'],
    [/\bthis page stays\b/i, 'this-page-stays'],
    [/\bkeep this row\b/i, 'keep-this-row'],
    [/\bshould be sourced\b/i, 'should-be-sourced'],
    [/\banyone listing\b/i, 'anyone-listing'],
    [/\bshould not be read\b/i, 'should-not-be-read'],
    [/\bstale secondary table\b/i, 'stale-secondary-table'],
    [/\bwhen writing about\b/i, 'when-writing-about'],
    [/\bbelongs on the\b/i, 'belongs-on-the-page'],
    [/\bread it as a\b/i, 'read-it-as'],
    [/\bin the catalog are the tell\b/i, 'catalog-are-the-tell'],
    [/\bthis (?:retail|wholesale|umbrella) row\b/i, 'this-typed-row'],
    [/\b(?:separate|research) row\b/i, 'separate-research-row'],
    [/\bif you need ['\"]swiss cbdc['\"]\b/i, 'if-you-need-swiss'],
    [/\bshould not be counted\b/i, 'should-not-be-counted'],
    [/\bkeep the .+ row\b/i, 'keep-the-row'],
    [/\bmixing the two\b/i, 'mixing-the-two'],
  ] as const;
  for (const [re, label] of leftoverClone) {
    assert.ok(!re.test(markdown), `${row.slug}: leftover boilerplate (${label})`);
    re.lastIndex = 0;
    assert.ok(!re.test(row.goals || ''), `${row.slug}: leftover boilerplate in stored goals (${label})`);
    re.lastIndex = 0;
  }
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
  for (const sentence of stripCbdcOverviewMarkdown(markdown)
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 24)) {
    assert.ok(
      !CBDC_META_LEAK_PATTERN.test(sentence),
      `${row.slug}: editorial guidance in sentence: ${sentence.slice(0, 120)}`
    );
  }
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

  const description = (row.description || '').replace(/\s+/g, ' ').trim();
  assert.ok(description.length >= 40, `${row.slug}: missing specific description`);
  assert.ok(
    !new RegExp(
      `^${row.digitalCurrency.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} is ${row.status.toLowerCase()} .+ CBDC work in ${row.country.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`,
      'i'
    ).test(description),
    `${row.slug}: Mad Libs description restates country and status`
  );
  if (row.status === 'Launched') {
    assert.ok(
      !/\bif issued\b/i.test(markdown),
      `${row.slug}: live programme still uses hypothetical if-issued copy`
    );
  }

  if (cbdcOverviewWordCount(stripCbdcOverviewMarkdown(row.goals || '')) < 35) thinGoals++;
  if (isGenericCbdcCurrencyName(row.digitalCurrency)) genericNames++;

  const display = getCbdcDisplayCurrency(row);
  assert.ok(!isGenericCbdcCurrencyName(display), `${row.slug}: display name still generic`);

  assertCleanCbdcProse(markdown, row.slug);
  assertCleanCbdcProse(row.goals || '', row.slug);

  const unverifiedArchitecture = [
    [/Public notes call the ledger/i, 'unverified-ledger-padding'],
    [/Named components include/i, 'unverified-tech-padding'],
    [/Architecture is classed as/i, 'unverified-architecture-class'],
    [/It is not a bank deposit and not a crypto token/i, 'blanket-not-a-deposit'],
    [/Two-Tier Supervised Intermediation/i, 'invented-operating-model'],
  ] as const;
  for (const [re, label] of unverifiedArchitecture) {
    assert.ok(!re.test(markdown), `${row.slug}: unverified architecture copy (${label})`);
    re.lastIndex = 0;
  }

  for (const [re, label] of [
    [/ledger branding is secondary/i, 'ledger-branding-instruction'],
    [/unless a separate multi-cbdc project is named/i, 'multi-cbdc-writer-note'],
    [/public materials go back to \d{4}/i, 'public-materials-writer-note'],
  ] as const) {
    assert.ok(!re.test(markdown), `${row.slug}: instruction-style padding (${label})`);
    re.lastIndex = 0;
  }

  const storedBlocks = parseCbdcOverviewBlocks(row.goals || '');
  const storedParas = [
    ...storedBlocks.introParagraphs,
    ...storedBlocks.sections.flatMap((s) => s.paragraphs),
  ];
  assert.ok(
    storedParas.every((p) => !isCbdcStoredParagraphJunk(p)),
    `${row.slug}: scrape or site-chrome paragraph still in stored goals`
  );

  const sourceUrl = firstCbdcHttpsUrl(row.announcementLink, row.whitepaperLink) || '';
  if (sourceUrl) {
    assert.ok(
      /\[[^\]]+\]\(https?:\/\/[^)]+\)/.test(markdown),
      `${row.slug}: claims must include a source hyperlink`
    );
  }

  const auditAsOf = process.env.CBDC_AUDIT_AS_OF?.trim() || new Date().toISOString().slice(0, 10);
  const auditDate = new Date(`${auditAsOf}T12:00:00Z`);
  const linkBlob = [row.announcementLink, row.whitepaperLink, row.goals].filter(Boolean).join(' ');
  for (const match of linkBlob.matchAll(/web\.archive\.org\/web\/(\d{14})/g)) {
    const ts = match[1];
    const snap = new Date(
      Date.UTC(+ts.slice(0, 4), +ts.slice(4, 6) - 1, +ts.slice(6, 8))
    );
    assert.ok(
      snap.getTime() <= auditDate.getTime(),
      `${row.slug}: wayback snapshot ${ts} is after audit date ${auditAsOf}`
    );
  }

  const prose = stripCbdcOverviewMarkdown(markdown).toLowerCase();
  if (row.status === 'Cancelled') {
    assert.ok(
      !/\b(nationwide launch|is now live for (?:all|household|retail))\b/.test(prose),
      `${row.slug}: cancelled status but overview claims a live national launch`
    );
  }
  if (row.status === 'Research') {
    assert.ok(
      !/\bnationwide stage (?:opened|began|started) on\b/.test(prose),
      `${row.slug}: research status but overview describes a nationwide launch date`
    );
  }
  if (/\bno plan to issue\b|\bno current issuance plan\b/i.test(prose)) {
    assert.notEqual(
      row.status,
      'Launched',
      `${row.slug}: launched status but overview says no issuance plan`
    );
    assert.notEqual(
      row.status,
      'Pilot',
      `${row.slug}: pilot status conflicts with official no-issuance language in overview`
    );
  }
}

assert.equal(genericNames, 0, `generic digitalCurrency rows: ${genericNames}`);

console.log(
  `CBDC catalog quality OK (${catalog.length} rows, floor ${CBDC_HARD_MIN_WORDS}, target ${CBDC_TARGET_WORDS} words, thin stored goals: ${thinGoals})`
);