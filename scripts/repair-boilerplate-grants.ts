/**
 * Rebuild audit-flagged grants: FYI FAQ copy when cached, then optional source enrich pass.
 *
 * Usage:
 *   npx tsx scripts/repair-boilerplate-grants.ts [--apply] [--skip-enrich]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import type { GrantProgram } from '../src/types';
import { countStoredGrantWords } from '../src/lib/grant-editorial';
import {
  findFyiMarkdownPath,
  fyiSlugForGrantId,
  grantHasGenericBoilerplate,
  rebuildGrantFromFyi,
} from './lib/fyi-grant-rebuild';

const APPLY = process.argv.includes('--apply');
const SKIP_ENRICH = process.argv.includes('--skip-enrich');
const GRANTS_PATH = path.join(process.cwd(), 'content/grants/grants.json');
const LEGACY_PATH = path.join(process.cwd(), 'content/grants/legacy-slugs.json');
const AUDIT_PATH = path.join(process.cwd(), '.cache/grant-boilerplate-audit.json');

function main(): void {
  if (!fs.existsSync(AUDIT_PATH)) {
    console.error('Run: npx tsx scripts/audit-grant-boilerplate.ts');
    process.exit(1);
  }
  const audit = JSON.parse(fs.readFileSync(AUDIT_PATH, 'utf-8')) as {
    flagged: Array<{ id: string }>;
  };
  const flaggedIds = new Set(audit.flagged.map((r) => r.id));
  const grants = JSON.parse(fs.readFileSync(GRANTS_PATH, 'utf-8')) as GrantProgram[];
  const legacy = JSON.parse(fs.readFileSync(LEGACY_PATH, 'utf-8')) as Record<string, string>;

  let fyiRebuilt = 0;
  const updated = grants.map((g) => {
    if (!flaggedIds.has(g.id)) return g;
    const before = countStoredGrantWords(g);
    const fyiSlug = fyiSlugForGrantId(g.id, legacy);
    if (!fyiSlug || !findFyiMarkdownPath(fyiSlug)) return g;
    const next = rebuildGrantFromFyi(g, fyiSlug);
    fyiRebuilt += 1;
    console.log(`fyi ${g.id}: ${before} -> ${countStoredGrantWords(next)} words`);
    return next;
  });

  console.log(`FYI rebuild: ${fyiRebuilt} / ${flaggedIds.size} flagged`);

  if (APPLY) {
    fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(updated, null, 2)}\n`);
  }

  if (!APPLY || SKIP_ENRICH) {
    console.log(APPLY ? 'Skipped enrich (--skip-enrich)' : 'Dry run; pass --apply');
    return;
  }

  execSync(
    'npx tsx scripts/enrich-grants-from-sources.ts --apply --refresh --boilerplate-flagged --force-replace --concurrency=4',
    { stdio: 'inherit', cwd: process.cwd() },
  );
  execSync('npx tsx scripts/apply-grant-full-editorial-polish.ts --apply', { stdio: 'inherit' });
  execSync('npx tsx scripts/fix-grant-grammar.ts --apply', { stdio: 'inherit' });
  execSync('npx tsx scripts/audit-grant-boilerplate.ts', { stdio: 'inherit' });
  execSync('npm run test:grants', { stdio: 'inherit' });
}

main();