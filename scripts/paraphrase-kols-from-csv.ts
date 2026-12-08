#!/usr/bin/env tsx
/**
 * Rebuild KOL descriptions from crunchbase_people_global.csv with fact-only paraphrases.
 * Thin wrapper: runs import-crunchbase-people-kols.ts with --apply.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ROOT = process.cwd();
const importScript = path.join(ROOT, 'scripts/import-crunchbase-people-kols.ts');

function arg(n: string, f?: string) {
  const eq = process.argv.find((a) => a.startsWith(`--${n}=`));
  if (eq) return eq.slice(n.length + 3);
  const i = process.argv.indexOf(`--${n}`);
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1];
  return f;
}

const csvPath = arg('csv', `${process.env.HOME}/Downloads/crunchbase_people_global.csv`);
const extra = process.argv.filter((a) => a.startsWith('--limit') || a === process.argv[process.argv.indexOf('--limit') + 1]);
const args = [importScript, '--csv', csvPath!, '--apply', ...extra.filter((a) => a !== '--csv')];

const proc = spawnSync('npx', ['tsx', ...args], { stdio: 'inherit', cwd: ROOT, shell: false });
process.exit(proc.status ?? 1);