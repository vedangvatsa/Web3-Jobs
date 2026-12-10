#!/usr/bin/env tsx
/**
 * Batch refresh KOL portraits + investor favicons (local-first). Run before deploy when cards show initials.
 *
 *   npm run refresh:kol-investor-logos
 */
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();

function run(cmd: string, args: string[]) {
  console.log(`\n> ${cmd} ${args.join(' ')}\n`);
  const res = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', shell: false });
  if (res.status !== 0) {
    throw new Error(`${cmd} exited ${res.status}`);
  }
}

function main() {
  run('npx', [
    'tsx',
    'scripts/mirror-kol-avatars.ts',
    '--apply',
    '--skip-existing',
    '--replace-placeholders',
    '--allow-unavatar',
    '--unavatar-first',
    '--concurrency=6',
  ]);
  run('npx', [
    'tsx',
    'scripts/mirror-kol-avatars.ts',
    '--apply',
    '--missing-only',
    '--allow-unavatar',
    '--concurrency=3',
  ]);
  run('npx', ['tsx', 'scripts/bulk-fetch-kol-unavatar.ts', '--apply', '--concurrency=8']);
  run('npx', ['tsx', 'scripts/sync-kol-local-favicon-urls.ts', '--apply']);
  run('npx', ['tsx', 'scripts/normalize-kol-avatars-to-png.ts', '--apply']);
  run('npx', ['tsx', 'scripts/ensure-investor-favicons.ts', '--apply', '--skip-existing', '--replace-known-bad']);
  run('npx', ['tsx', 'scripts/refetch-bad-investor-favicons.ts', '--apply']);
  run('npx', ['tsx', 'scripts/retry-missing-investor-favicons.ts']);
  run('npx', ['tsx', 'scripts/sync-investor-favicon-urls.ts', '--apply']);
  run('npx', ['tsx', 'scripts/generate-kol-placeholder-avatars.ts', '--apply']);
  run('npx', ['tsx', 'scripts/audit-kol-investor-logos.ts']);
}

try {
  main();
} catch (e) {
  console.error(e);
  process.exit(1);
}