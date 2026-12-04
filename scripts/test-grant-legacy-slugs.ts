import fs from 'node:fs';
import path from 'node:path';

const legacyPath = path.join(process.cwd(), 'content/grants/legacy-slugs.json');
const grantsPath = path.join(process.cwd(), 'content/grants/grants.json');

const legacy = JSON.parse(fs.readFileSync(legacyPath, 'utf8')) as Record<string, string>;
const grants = JSON.parse(fs.readFileSync(grantsPath, 'utf8')) as Array<{ id: string }>;
const live = new Set(grants.map((g) => g.id));

const oneWord = /^[a-z0-9]{2,12}$/;

for (const [from, to] of Object.entries(legacy)) {
  if (!oneWord.test(to)) {
    throw new Error(`Grant legacy target /${to} must be a single short slug (no hyphens); got legacy map from /${from}`);
  }
  if (!live.has(to)) {
    throw new Error(`Grant legacy /${from} → /${to} but no published grant has id ${to}`);
  }
}

console.log(`✓ ${Object.keys(legacy).length} grant legacy slugs point at live one-word canonical ids`);