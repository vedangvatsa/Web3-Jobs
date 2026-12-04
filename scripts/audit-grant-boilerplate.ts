#!/usr/bin/env tsx
/**
 * Find grant pages that pass word floors but rely on generic import/editorial padding.
 * Usage: npx tsx scripts/audit-grant-boilerplate.ts [--json]
 */
import fs from 'node:fs';
import path from 'node:path';
import grants from '../content/grants/grants.json';
import legacy from '../content/grants/legacy-slugs.json';
import type { GrantProgram } from '../src/types';
import { countStoredGrantWords } from '../src/lib/grant-editorial';

const outJson = process.argv.includes('--json');
const REPORT = path.join(process.cwd(), '.cache/grant-boilerplate-audit.json');

const BOILERPLATE_PATTERNS: Array<{ id: string; re: RegExp; weight: number }> = [
  {
    id: 'fyi-operator-page',
    re: /Eligibility, credit caps, and partner referral rules are published on the operator(?:'s|’s) official program page/i,
    weight: 3,
  },
  {
    id: 'see-official-page',
    re: /See the official program page linked above/i,
    weight: 3,
  },
  {
    id: 'review-eligibility-channel',
    re: /Review eligibility on the official program page linked above, then submit using the application channel the operator publishes/i,
    weight: 3,
  },
  {
    id: 'startupcredits-fyi-logo',
    re: /startupcredits\.fyi\/logos\//i,
    weight: 2,
  },
  {
    id: 'curated-only',
    re: /"method":\s*"curated-official-summary"/i,
    weight: 0,
  },
];

const fyiBacked = new Set<string>();
for (const [slug, target] of Object.entries(legacy as Record<string, string>)) {
  if (slug.includes('startupcredits') || slug.includes('-for-startups') || slug.includes('-startup')) {
    fyiBacked.add(target);
  }
}
for (const g of grants as GrantProgram[]) {
  if (g.descriptionSource?.method === 'curated-official-summary' && (g.tags || []).includes('Startups')) {
    fyiBacked.add(g.id);
  }
}

function bodyText(g: GrantProgram): string {
  const parts = [g.description || '', g.amount || ''];
  for (const s of g.sections || []) {
    parts.push(s.heading, ...(s.paragraphs || []), ...(s.bullets || []));
  }
  return parts.join('\n');
}

type Row = {
  id: string;
  name: string;
  words: number;
  boilerplateScore: number;
  hits: string[];
  fyiStyle: boolean;
  nearFloor: boolean;
};

const rows: Row[] = [];
for (const grant of grants as GrantProgram[]) {
  const blob = bodyText(grant);
  const words = countStoredGrantWords(grant);
  const hits: string[] = [];
  let boilerplateScore = 0;
  for (const p of BOILERPLATE_PATTERNS) {
    if (p.weight === 0) continue;
    if (p.re.test(blob)) {
      hits.push(p.id);
      boilerplateScore += p.weight;
    }
  }
  const uniqueParas = new Set((grant.sections || []).flatMap((s) => s.paragraphs || []));
  if (uniqueParas.size <= 3 && words < 200) boilerplateScore += 2;

  rows.push({
    id: grant.id,
    name: grant.name,
    words,
    boilerplateScore,
    hits,
    fyiStyle: fyiBacked.has(grant.id),
    nearFloor: words <= 160,
  });
}

const flagged = rows
  .filter((r) => r.boilerplateScore >= 3 || (r.nearFloor && r.boilerplateScore >= 2))
  .sort((a, b) => a.words - b.words || b.boilerplateScore - a.boilerplateScore);

const report = {
  generatedAt: new Date().toISOString(),
  totalGrants: rows.length,
  flaggedCount: flagged.length,
  nearFloor150to160: rows.filter((r) => r.words >= 150 && r.words <= 160).length,
  withOperatorBoilerplate: rows.filter((r) => r.hits.includes('fyi-operator-page')).length,
  flagged: flagged.slice(0, 120),
  topPriority: flagged.filter((r) => r.words <= 155).slice(0, 40).map((r) => r.id),
};

fs.mkdirSync(path.dirname(REPORT), { recursive: true });
fs.writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);

if (outJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Grant boilerplate audit (${report.totalGrants} published)`);
  console.log(`  Flagged (generic padding / near floor): ${report.flaggedCount}`);
  console.log(`  150–160 word band: ${report.nearFloor150to160}`);
  console.log(`  Operator-page filler paragraph: ${report.withOperatorBoilerplate}`);
  console.log(`  Report: ${REPORT}`);
  console.log('\nTop priority ids (≤155 words + boilerplate):');
  console.log(report.topPriority.join(', ') || '(none)');
}