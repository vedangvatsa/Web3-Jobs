/**
 * Remove duplicate URL grant rows and retarget legacy slugs.
 * Usage: npx tsx scripts/apply-grant-duplicate-merge.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import type { GrantProgram } from '../src/types';
import type { RemovedGrantListing } from './verify-grant-liveness';

const APPLY = process.argv.includes('--apply');

const MERGES: Array<{ remove: string; keep: string }> = [
  { remove: 'aptofndgpx', keep: 'aptoseaucr' },
  { remove: 'ethefndesp', keep: 'ethaudsubx' },
  { remove: 'stelcommfund', keep: 'stelcommlaun' },
];

const GRANTS_PATH = path.join(process.cwd(), 'content/grants/grants.json');
const LEGACY_PATH = path.join(process.cwd(), 'content/grants/legacy-slugs.json');
const REMOVED_PATH = path.join(process.cwd(), 'content/grants/removed-grants.json');
const COPYEDIT_PATH = path.join(process.cwd(), 'content/grants/copyedit-status.json');

function main() {
  const grants: GrantProgram[] = JSON.parse(fs.readFileSync(GRANTS_PATH, 'utf8'));
  const legacy: Record<string, string> = JSON.parse(fs.readFileSync(LEGACY_PATH, 'utf8'));
  const removed: Record<string, RemovedGrantListing> = fs.existsSync(REMOVED_PATH)
    ? JSON.parse(fs.readFileSync(REMOVED_PATH, 'utf8'))
    : {};
  const copyedit: Record<string, unknown> = fs.existsSync(COPYEDIT_PATH)
    ? JSON.parse(fs.readFileSync(COPYEDIT_PATH, 'utf8'))
    : {};

  const removeSet = new Set(MERGES.map((m) => m.remove));
  const keepByRemove = new Map(MERGES.map((m) => [m.remove, m.keep]));

  const toRemove = grants.filter((g) => removeSet.has(g.id));
  if (toRemove.length !== MERGES.length) {
    throw new Error(`Expected ${MERGES.length} grants to remove, found ${toRemove.length}`);
  }

  let legacyUpdates = 0;
  for (const [slug, target] of Object.entries(legacy)) {
    const keep = keepByRemove.get(target);
    if (keep && target !== keep) {
      legacy[slug] = keep;
      legacyUpdates++;
    }
  }
  for (const { remove, keep } of MERGES) {
    if (legacy[remove] !== keep) {
      legacy[remove] = keep;
      legacyUpdates++;
    }
  }

  const kept = grants.filter((g) => !removeSet.has(g.id));
  const removedAt = new Date().toISOString();
  for (const g of toRemove) {
    const keep = keepByRemove.get(g.id)!;
    removed[g.id] = {
      removedAt,
      reason: 'stale-url',
      url: g.url,
      name: `${g.name} (merged into ${keep})`,
      grant: g,
    };
    delete copyedit[g.id];
  }

  console.log(`Remove ${toRemove.map((g) => g.id).join(', ')}`);
  console.log(`Keep grants: ${kept.length} (was ${grants.length})`);
  console.log(`Legacy retargets: ${legacyUpdates}`);

  if (!APPLY) {
    console.log('Dry run. Pass --apply to write files.');
    return;
  }

  fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(kept, null, 2)}\n`);
  const sortedLegacy = Object.fromEntries(Object.entries(legacy).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(LEGACY_PATH, `${JSON.stringify(sortedLegacy, null, 2)}\n`);
  fs.writeFileSync(REMOVED_PATH, `${JSON.stringify(removed, null, 2)}\n`);
  if (fs.existsSync(COPYEDIT_PATH)) {
    fs.writeFileSync(COPYEDIT_PATH, `${JSON.stringify(copyedit, null, 2)}\n`);
  }
  console.log('Wrote grants, legacy-slugs, removed-grants, copyedit-status');
}

main();