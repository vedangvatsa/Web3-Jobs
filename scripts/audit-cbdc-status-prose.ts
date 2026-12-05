/**
 * Find CBDC rows where tracker status disagrees with researched overview prose.
 * Run: npx tsx scripts/audit-cbdc-status-prose.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import { buildCbdcOverviewMarkdown } from '../src/lib/cbdc-display';
import { stripCbdcOverviewMarkdown } from '../src/lib/cbdc-overview-format';

const catalog = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'content/cbdc-catalog.json'), 'utf-8')
) as CbdcProfile[];

const NO_ISSUANCE =
  /\bno plan to issue\b|\bno current issuance plan\b|\bno decision (?:has )?(?:yet )?been made to issue\b|\bhas no plan to issue\b/i;
const PILOT_WORD = /\bpilot programme\b|\bpilot program\b|\bruns? a pilot\b|\bpilot phase\b|\btechnical pilot\b/i;
const LIVE_CLAIM =
  /\b(is now live|nationwide launch|launched for (?:all|retail|household)|in circulation for (?:all|retail))\b/i;
const WHOLESALE_ONLY =
  /\bnot a (?:household|shopper|consumer) wallet\b|market infrastructure, not a shopper\b/i;
const INSTRUCT =
  /\bbefore you cite\b|\bconfirm the current programme\b|\bthis overview is compiled\b|\bdo not cite\b|\boverview must\b|\bthis page\b|\bthis row\b|\bwhen writing\b/i;

type Issue = { slug: string; kind: string; status: string; type?: string; detail: string };

const issues: Issue[] = [];

for (const row of catalog) {
  const prose = stripCbdcOverviewMarkdown(buildCbdcOverviewMarkdown(row)).toLowerCase();
  const status = row.status || '';

  if (NO_ISSUANCE.test(prose) && (status === 'Pilot' || status === 'Launched')) {
    issues.push({
      slug: row.slug,
      kind: 'no-issuance-vs-status',
      status,
      type: row.type,
      detail: prose.match(NO_ISSUANCE)![0],
    });
  }
  if (status === 'Launched' && (NO_ISSUANCE.test(prose) || WHOLESALE_ONLY.test(prose))) {
    issues.push({ slug: row.slug, kind: 'launched-vs-denial', status, type: row.type, detail: 'overview denies retail launch' });
  }
  if (status === 'Research' && LIVE_CLAIM.test(prose) && !NO_ISSUANCE.test(prose)) {
    issues.push({ slug: row.slug, kind: 'research-vs-live-claim', status, type: row.type, detail: 'live retail language' });
  }
  if (status === 'Pilot' && row.type === 'Retail' && WHOLESALE_ONLY.test(prose)) {
    issues.push({ slug: row.slug, kind: 'retail-pilot-wholesale-prose', status, type: row.type, detail: 'wholesale-only narrative' });
  }
  if (status === 'Cancelled' && LIVE_CLAIM.test(prose)) {
    issues.push({ slug: row.slug, kind: 'cancelled-vs-live', status, type: row.type, detail: 'live launch language' });
  }

  const blob = [row.goals, row.description].filter(Boolean).join('\n');
  if (INSTRUCT.test(blob)) {
    issues.push({ slug: row.slug, kind: 'stored-instruction-leak', status, type: row.type, detail: 'goals or description' });
  }
}

const pilotNoIssuance = catalog
  .filter((row) => row.status === 'Pilot' && NO_ISSUANCE.test(stripCbdcOverviewMarkdown(buildCbdcOverviewMarkdown(row))))
  .map((row) => ({
    slug: row.slug,
    type: row.type,
    mentionsPilot: PILOT_WORD.test(stripCbdcOverviewMarkdown(buildCbdcOverviewMarkdown(row)).toLowerCase()),
  }));

if (issues.length === 0) {
  console.log('CBDC status/prose audit OK (no mismatches in catalog prose checks).');
} else {
  console.error(`CBDC status/prose audit: ${issues.length} issue(s):`);
  for (const i of issues.sort((a, b) => a.slug.localeCompare(b.slug))) {
    console.error(`  [${i.kind}] ${i.slug} status=${i.status} type=${i.type ?? '?'} — ${i.detail}`);
  }
  process.exit(1);
}

if (pilotNoIssuance.length) {
  console.log(`Note: ${pilotNoIssuance.length} Pilot row(s) also mention no issuance (review labels):`);
  for (const p of pilotNoIssuance) console.log(`  ${p.slug} (${p.type}, mentionsPilot=${p.mentionsPilot})`);
}