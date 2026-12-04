/**
 * Move grant ids from removed-grants.json back into grants.json (published).
 * Usage: npx tsx scripts/restore-removed-grants.ts --apply --id=adob-stu,navecldgree
 */
import fs from 'node:fs';
import path from 'node:path';
import type { GrantProgram } from '../src/types';

const GRANTS_PATH = path.join(process.cwd(), 'content', 'grants', 'grants.json');
const REMOVED_PATH = path.join(process.cwd(), 'content', 'grants', 'removed-grants.json');
const apply = process.argv.includes('--apply');
const idArg = process.argv.find((a) => a.startsWith('--id='));
const ids = idArg
  ? idArg
      .split('=')
      .slice(1)
      .join('=')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  : [];

if (ids.length === 0) {
  console.error('Pass --id=id1,id2');
  process.exit(1);
}

const grants = JSON.parse(fs.readFileSync(GRANTS_PATH, 'utf-8')) as GrantProgram[];
const removed = JSON.parse(fs.readFileSync(REMOVED_PATH, 'utf-8')) as Record<
  string,
  { grant: GrantProgram }
>;
const live = new Set(grants.map((g) => g.id));

for (const id of ids) {
  if (live.has(id)) {
    console.log('already published:', id);
    continue;
  }
  const entry = removed[id];
  if (!entry?.grant) {
    console.error('not in removed:', id);
    process.exit(1);
  }
  grants.push(entry.grant);
  delete removed[id];
  console.log('restore:', id);
}

if (!apply) {
  console.log('Dry run. Pass --apply to write.');
  process.exit(0);
}

grants.sort((a, b) => a.id.localeCompare(b.id));
fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(grants, null, 2)}\n`);
fs.writeFileSync(REMOVED_PATH, `${JSON.stringify(removed, null, 2)}\n`);