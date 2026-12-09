#!/usr/bin/env tsx
/**
 * Expand grant card `description` fields to ≥50 meaningful words (description only).
 * Full stored body (description + sections) 150-word floor is unchanged.
 *
 * Usage: npx tsx scripts/expand-grant-card-descriptions.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import type { GrantProgram } from '../src/types';
import { countGrantDescriptionWords } from '../src/lib/grant-editorial';
import {
  expandGrantDescription,
  grantDescriptionNeedsExpansion,
  GRANT_DESCRIPTION_MIN_WORDS,
} from './lib/grant-description-enrich';

const GRANTS_PATH = path.join(process.cwd(), 'content/grants/grants.json');
const apply = process.argv.includes('--apply');

const grants: GrantProgram[] = JSON.parse(fs.readFileSync(GRANTS_PATH, 'utf-8'));

let beforeGe50 = 0;
let touched = 0;
const samples: string[] = [];

for (const grant of grants) {
  const w = countGrantDescriptionWords(grant.description || '');
  if (w >= GRANT_DESCRIPTION_MIN_WORDS) beforeGe50++;
}

for (const grant of grants) {
  if (!grantDescriptionNeedsExpansion(grant)) continue;
  const prev = grant.description;
  grant.description = expandGrantDescription(grant);
  touched++;
  if (samples.length < 5) {
    samples.push(`${grant.id}: ${countGrantDescriptionWords(prev)}w → ${countGrantDescriptionWords(grant.description)}w`);
  }
}

let afterGe50 = 0;
const stillShort: string[] = [];
for (const grant of grants) {
  const w = countGrantDescriptionWords(grant.description || '');
  if (w >= GRANT_DESCRIPTION_MIN_WORDS) afterGe50++;
  else stillShort.push(`${grant.id}(${w})`);
}

console.log(`Description ≥${GRANT_DESCRIPTION_MIN_WORDS}w: before ${beforeGe50}/${grants.length}, after ${afterGe50}/${grants.length}`);
console.log(`Updated ${touched} grant descriptions.`);
if (samples.length) console.log('Samples:', samples.join('; '));
if (stillShort.length) {
  console.warn('Still short:', stillShort.slice(0, 20).join(', '));
}

if (apply) {
  fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(grants, null, 2)}\n`);
  console.log('Wrote grants.json');
} else {
  console.log('Dry run — pass --apply to write.');
}