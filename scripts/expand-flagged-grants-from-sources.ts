#!/usr/bin/env tsx
/**
 * Expand boilerplate-flagged grants from official URLs (batched enrich) + FYI FAQ fallback.
 * Usage: npx tsx scripts/expand-flagged-grants-from-sources.ts [--apply] [--limit=N]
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
const limitArg = process.argv.find((a) => a.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.split('=')[1]) : undefined;
const GRANTS_PATH = path.join(process.cwd(), 'content/grants/grants.json');
const LEGACY_PATH = path.join(process.cwd(), 'content/grants/legacy-slugs.json');
const AUDIT_PATH = path.join(process.cwd(), '.cache/grant-boilerplate-audit.json');
const BATCH = 20;

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function main(): void {
  if (!fs.existsSync(AUDIT_PATH)) {
    execSync('npx tsx scripts/audit-grant-boilerplate.ts', { stdio: 'inherit' });
  }
  const beforeAudit = JSON.parse(fs.readFileSync(AUDIT_PATH, 'utf-8')) as { flaggedCount: number };
  const audit = JSON.parse(fs.readFileSync(AUDIT_PATH, 'utf-8')) as {
    flagged: Array<{ id: string; words: number }>;
    topPriority?: string[];
  };
  let ids = audit.flagged
    .sort((a, b) => a.words - b.words)
    .map((r) => r.id);
  if (limit) ids = ids.slice(0, limit);
  console.log(`Expanding ${ids.length} flagged grants (audit had ${beforeAudit.flaggedCount} flagged)`);

  if (!APPLY) {
    console.log('Dry run. Pass --apply to fetch official pages and write grants.json');
    console.log('First batch:', ids.slice(0, BATCH).join(','));
    return;
  }

  for (const batch of chunk(ids, BATCH)) {
    const slugList = batch.join(',');
    console.log(`\n=== enrich batch (${batch.length}): ${batch.slice(0, 5).join(', ')}...`);
    try {
      execSync(
        `npx tsx scripts/enrich-grants-from-sources.ts --apply --refresh --force-replace --concurrency=4 --id=${slugList}`,
        { stdio: 'inherit', cwd: process.cwd() },
      );
    } catch {
      console.warn('batch had failures; continuing');
    }
  }

  const grants = JSON.parse(fs.readFileSync(GRANTS_PATH, 'utf-8')) as GrantProgram[];
  const legacy = JSON.parse(fs.readFileSync(LEGACY_PATH, 'utf-8')) as Record<string, string>;
  const idSet = new Set(ids);
  let fyiFixed = 0;
  const merged = grants.map((g) => {
    if (!idSet.has(g.id)) return g;
  const needsFyi =
      grantHasGenericBoilerplate(g) || countStoredGrantWords(g) < 165;
    if (!needsFyi) return g;
    const fyiSlug = fyiSlugForGrantId(g.id, legacy);
    if (!fyiSlug || !findFyiMarkdownPath(fyiSlug)) return g;
    fyiFixed += 1;
    const next = rebuildGrantFromFyi(g, fyiSlug);
    console.log(`fyi fill ${g.id}: ${countStoredGrantWords(g)} -> ${countStoredGrantWords(next)}`);
    return next;
  });
  fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(merged, null, 2)}\n`);

  execSync('npx tsx scripts/fix-grant-duplicate-sections.ts --apply', { stdio: 'inherit' });
  execSync('npx tsx scripts/normalize-grant-word-padding.ts --apply', { stdio: 'inherit' });
  execSync('npx tsx scripts/apply-grant-full-editorial-polish.ts --apply', { stdio: 'inherit' });
  execSync('npx tsx scripts/fix-grant-grammar.ts --apply', { stdio: 'inherit' });
  execSync('npx tsx scripts/audit-grant-boilerplate.ts', { stdio: 'inherit' });
  execSync('npm run test:grants', { stdio: 'inherit' });
  const after = JSON.parse(fs.readFileSync(AUDIT_PATH, 'utf-8')) as { flaggedCount: number };
  console.log(`\nFYI backfill: ${fyiFixed}. Boilerplate flagged: ${beforeAudit.flaggedCount} -> ${after.flaggedCount}`);
}

main();