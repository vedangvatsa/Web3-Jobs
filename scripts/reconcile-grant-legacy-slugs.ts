/**
 * Point every legacy slug at a live one-word canonical grant id (drop orphans).
 * Usage: npx tsx scripts/reconcile-grant-legacy-slugs.ts [--apply]
 */
import fs from 'node:fs';
import { reconcileGrantLegacyTargets } from './shorten-grant-canonical-slugs';

const APPLY = process.argv.includes('--apply');
const grantsPath = 'content/grants/grants.json';
const legacyPath = 'content/grants/legacy-slugs.json';

const grants = JSON.parse(fs.readFileSync(grantsPath, 'utf8')) as Array<{ id: string }>;
const legacy = JSON.parse(fs.readFileSync(legacyPath, 'utf8')) as Record<string, string>;
const { fixed, dropped } = reconcileGrantLegacyTargets(grants, legacy, new Map());
console.log(`Legacy reconcile: ${fixed} updated, ${dropped} dropped`);
if (APPLY) {
  const sorted = Object.fromEntries(Object.entries(legacy).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(legacyPath, `${JSON.stringify(sorted, null, 2)}\n`);
}