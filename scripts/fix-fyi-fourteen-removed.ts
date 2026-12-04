/**
 * Fix 14 FYI programs that pointed at removed grant ids: alias 9 to existing live pages, import 5 new.
 *
 * Usage: npx tsx scripts/fix-fyi-fourteen-removed.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const apply = process.argv.includes('--apply');
const LEGACY_PATH = path.join(process.cwd(), 'content', 'grants', 'legacy-slugs.json');
const REMOVED_PATH = path.join(process.cwd(), 'content', 'grants', 'removed-grants.json');

/** FYI slug → live canonical grant id already in grants.json */
const ALIAS_TO_LIVE: Record<string, string> = {
  'mixpanel-for-startups': 'mixpstu',
  'mixpanel-startups': 'mixpstu',
  // canonical ids are one-word; legacy FYI slugs keep mapping via legacy-slugs.json after shorten pass
  'chargebee-for-startups': 'chgbstu',
  'chargebee-startups': 'chgbstu',
  'elevenlabs-startup-grants': 'elevenstu',
  'mongodb-for-startups': 'mongostu',
  'mongodb-startups': 'mongostu',
  'oyster-for-startups': 'oysterstu',
  'oyster-startups': 'oysterstu',
  'render-startup-program': 'renderstu',
  'sentry-for-startups': 'sentrystu',
  'sentry-startups': 'sentrystu',
  'vanta-for-startups': 'vantastu',
  'vanta-startups': 'vantastu',
  'vercel-for-startups': 'vercelstu',
  'vercel-startups': 'vercelstu',
};

const IMPORT_SLUGS = [
  'pulumi-for-startups',
  'runpod-startup-program',
  'adobe-for-startups',
  'naver-cloud-greenhouse',
  'solidworks-for-startups',
];

const REMOVED_IDS_SUPERSEDED = new Set([
  'mixpanel-startups',
  'chargebee-startups',
  'elevenlabs-grants',
  'mongodb-startups',
  'oyster-startups',
  'render-startup',
  'sentry-startups',
  'vanta-startups',
  'vercel-startups',
  'pulumi-startups',
  'runpod-startup',
]);

function main(): void {
  const grants = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/grants/grants.json'), 'utf-8')) as {
    id: string;
  }[];
  const live = new Set(grants.map((g) => g.id));
  const legacy = JSON.parse(fs.readFileSync(LEGACY_PATH, 'utf-8')) as Record<string, string>;

  for (const [fyi, id] of Object.entries(ALIAS_TO_LIVE)) {
    if (!live.has(id)) {
      console.error(`Missing live grant for alias ${fyi} -> ${id}`);
      process.exit(1);
    }
    legacy[fyi] = id;
    console.log(`alias ${fyi} -> ${id}`);
  }

  if (apply) {
    const sorted = Object.fromEntries(Object.entries(legacy).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(LEGACY_PATH, `${JSON.stringify(sorted, null, 2)}\n`);

    if (fs.existsSync(REMOVED_PATH)) {
      const removed = JSON.parse(fs.readFileSync(REMOVED_PATH, 'utf-8')) as Record<string, unknown>;
      let pruned = 0;
      for (const id of REMOVED_IDS_SUPERSEDED) {
        if (id in removed) {
          delete removed[id];
          pruned++;
        }
      }
      fs.writeFileSync(REMOVED_PATH, `${JSON.stringify(removed, null, 2)}\n`);
      console.log(`Pruned ${pruned} superseded entries from removed-grants.json`);
    }

    for (const slug of IMPORT_SLUGS) {
      delete legacy[slug];
      delete legacy[slug.replace(/-for-startups$/, '-startups')];
    }
    const sortedPre = Object.fromEntries(Object.entries(legacy).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(LEGACY_PATH, `${JSON.stringify(sortedPre, null, 2)}\n`);

    const slugArg = IMPORT_SLUGS.join(',');
    execSync(`npx tsx scripts/import-startupcredits-from-fyi.ts --apply --slug=${slugArg}`, {
      stdio: 'inherit',
      cwd: process.cwd(),
    });
    execSync('npx tsx scripts/verify-grant-liveness.ts --apply', { stdio: 'inherit' });
    execSync('npx tsx scripts/enrich-grants-from-sources.ts --apply --refresh --thin-only --min-words=120 --concurrency=4', {
      stdio: 'inherit',
    });
    try {
      execSync('npx tsx scripts/repair-thin-fyi-grants.ts --apply', { stdio: 'inherit' });
    } catch {
      /* optional */
    }
    execSync('npx tsx scripts/fix-startupcredits-import-artifacts.ts --apply', { stdio: 'inherit' });
    execSync('npx tsx scripts/fix-grant-grammar.ts --apply', { stdio: 'inherit' });
    execSync('npx tsx scripts/apply-grant-full-editorial-polish.ts --apply', { stdio: 'inherit' });
    execSync('npx tsx scripts/generate-slug-types.ts', { stdio: 'inherit' });
    execSync('npm run test:grants', { stdio: 'inherit' });
    execSync('npm run audit:startupcredits -- --cache-only', { stdio: 'inherit' });
  } else {
    console.log('\nDry run. Pass --apply to write aliases, import 5 programs, and run quality gates.');
    console.log('Import slugs:', IMPORT_SLUGS.join(', '));
  }
}

main();