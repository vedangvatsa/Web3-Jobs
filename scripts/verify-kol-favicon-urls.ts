#!/usr/bin/env tsx
/**
 * HEAD-check KOL avatar URLs. With --apply, re-run mirror for failed slugs only.
 *
 *   npx tsx scripts/verify-kol-favicon-urls.ts [--apply] [--json-out=content/kol-avatar-load-audit.json]
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const jsonOut = process.argv.find((a) => a.startsWith('--json-out='))?.split('=')[1] ?? 'content/kol-avatar-load-audit.json';
const apply = process.argv.includes('--apply');

const audit = spawnSync('npx', ['tsx', 'scripts/audit-kol-avatar-load.ts', `--json-out=${jsonOut}`], {
  cwd: process.cwd(),
  encoding: 'utf8',
  stdio: 'inherit',
});

if (!apply) {
  process.exit(audit.status ?? 0);
}

const reportPath = path.join(process.cwd(), jsonOut);
if (!fs.existsSync(reportPath)) process.exit(audit.status ?? 1);
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8')) as {
  sampleFailures?: Array<{ slug: string }>;
  failures?: number;
};
const slugs = (report.sampleFailures ?? []).map((f) => f.slug);
if (slugs.length === 0) {
  console.log('No failures to remirror.');
  process.exit(0);
}

for (const slug of slugs) {
  console.log(`Remirror ${slug}...`);
  const r = spawnSync('npx', ['tsx', 'scripts/mirror-kol-avatars.ts', '--apply', `--slug=${slug}`], {
    cwd: process.cwd(),
    stdio: 'inherit',
  });
  if (r.status !== 0) console.warn(`mirror failed for ${slug}`);
}

process.exit(audit.status ?? 0);