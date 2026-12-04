#!/usr/bin/env tsx
/** Strip repeated editorial padding lines and re-pad to 150 words without duplicates. */
import fs from 'node:fs';
import path from 'node:path';
import type { GrantProgram } from '../src/types';
import { countStoredGrantWords } from '../src/lib/grant-editorial';
import { normalizeGrantWordPadding } from './lib/grant-word-padding';

const APPLY = process.argv.includes('--apply');
const GRANTS_PATH = path.join(process.cwd(), 'content/grants/grants.json');

const grants = JSON.parse(fs.readFileSync(GRANTS_PATH, 'utf-8')) as GrantProgram[];
let touched = 0;
for (const g of grants) {
  const before = JSON.stringify(g.sections);
  normalizeGrantWordPadding(g);
  if (JSON.stringify(g.sections) !== before) touched += 1;
}

const thin = grants.filter((g) => countStoredGrantWords(g) < 150);
console.log(`Normalized padding on ${touched} grants; below 150 words: ${thin.length}`);
if (thin.length) console.log('Still under 150:', thin.slice(0, 15).map((g) => g.id).join(', '));

if (APPLY) {
  fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(grants, null, 2)}\n`);
}