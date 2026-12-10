#!/usr/bin/env tsx
/**
 * Mirror KOL portraits to public/logo/kols/{slug}.png and set faviconUrl to the local path.
 * Prefers X profile images (vxtwitter/fxtwitter → pbs.twimg.com), then Wikipedia/Wikidata.
 * Unavatar is only used when --allow-unavatar is passed (often rate-limited).
 *
 *   npx tsx scripts/mirror-kol-avatars.ts [--apply] [--skip-existing] [--limit=N] [--slug=x]
 *     [--allow-unavatar] [--unavatar-first] [--concurrency=6]
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Web3Kol } from '../src/lib/kol';
import { getKolImportSource, kolLocalAvatarPublicPath, resolveKolLocalAvatarPublicPath } from '../src/lib/kol';
import {
  downloadImageBuffer,
  isKnownBadKolAvatarBuffer,
  resolveMirrorImageUrl,
  saveKolAvatarPng,
  type MirrorSource,
} from './lib/kol-avatar-mirror';
import { isKolGeneratedLetterPlaceholder } from './lib/kol-avatar-quality';

const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const RUNTIME_PATH = path.join(ROOT, 'content/kols-runtime.json');
const OUT_DIR = path.join(ROOT, 'public/logo/kols');

const apply = process.argv.includes('--apply');
const skipExisting = process.argv.includes('--skip-existing');
const allowUnavatar = process.argv.includes('--allow-unavatar');
const unavatarFirst = process.argv.includes('--unavatar-first');
const limitArg = process.argv.find((a) => a.startsWith('--limit='));
const limit = limitArg ? parseInt(limitArg.split('=')[1], 10) : undefined;
const slugArg = process.argv.find((a) => a.startsWith('--slug='))?.split('=')[1];
const slugsArg = process.argv.find((a) => a.startsWith('--slugs='))?.split('=')[1];
const slugFilter = new Set(
  [slugArg, ...(slugsArg ? slugsArg.split(/[,\s]+/).filter(Boolean) : [])].filter(Boolean) as string[],
);
const missingOnly = process.argv.includes('--missing-only');
const replacePlaceholders = process.argv.includes('--replace-placeholders');
const xOnly = process.argv.includes('--x-only');
const concurrencyArg = process.argv.find((a) => a.startsWith('--concurrency='));
const concurrency = Math.max(1, Math.min(12, concurrencyArg ? parseInt(concurrencyArg.split('=')[1], 10) : 4));

async function mirrorOne(
  kol: Web3Kol,
  stats: Record<MirrorSource | 'failed', number>,
  failures: Array<{ slug: string; name: string }>,
): Promise<void> {
    const outPath = path.join(OUT_DIR, `${kol.slug}.png`);
  const publicPath = kolLocalAvatarPublicPath(kol.slug);

  if (skipExisting) {
    const existing = resolveKolLocalAvatarPublicPath(kol.slug);
    if (existing) {
      const file = path.join(OUT_DIR, `${kol.slug}.png`);
      const isPlaceholder =
        replacePlaceholders && (await isKolGeneratedLetterPlaceholder(kol.slug, kol.name, file));
      if (!isPlaceholder) {
        kol.faviconUrl = existing;
        stats.existing_file += 1;
        return;
      }
    }
  }

  const importOrg = getKolImportSource(kol.slug)?.primaryOrganization;
  const resolved = await resolveMirrorImageUrl(kol, { allowUnavatar, unavatarFirst, importOrg, xOnly });
  if (!resolved) {
    stats.failed += 1;
    failures.push({ slug: kol.slug, name: kol.name });
    return;
  }

  const buf = await downloadImageBuffer(resolved.imageUrl);
  if (!buf || isKnownBadKolAvatarBuffer(buf)) {
    stats.failed += 1;
    failures.push({ slug: kol.slug, name: kol.name });
    return;
  }
  if (!(await saveKolAvatarPng(outPath, buf))) {
    stats.failed += 1;
    failures.push({ slug: kol.slug, name: kol.name });
    return;
  }

  kol.faviconUrl = publicPath;
  stats[resolved.source] += 1;
  process.stdout.write(`${kol.slug}\t${resolved.source}\n`);
}

async function runPool<T>(items: T[], worker: (item: T) => Promise<void>, poolSize: number): Promise<void> {
  let next = 0;
  async function runWorker() {
    while (next < items.length) {
      const i = next++;
      await worker(items[i]);
    }
  }
  await Promise.all(Array.from({ length: poolSize }, () => runWorker()));
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  let targets = slugFilter.size ? kols.filter((k) => slugFilter.has(k.slug)) : kols;
  if (missingOnly) {
    targets = targets.filter((k) => !resolveKolLocalAvatarPublicPath(k.slug));
  }
  if (xOnly) {
    targets = targets.filter((k) => k.xHandle.replace(/^@/, '').trim() || k.socialLinks?.twitter);
  }
  if (limit) targets = targets.slice(0, limit);

  const stats: Record<MirrorSource | 'failed', number> = {
    existing_file: 0,
    x_profile: 0,
    linkedin_og: 0,
    wikipedia: 0,
    wikidata: 0,
    unavatar_stored: 0,
    failed: 0,
  };

  const failures: Array<{ slug: string; name: string }> = [];

  await runPool(targets, (kol) => mirrorOne(kol, stats, failures), concurrency);

  const report = {
    attempted: targets.length,
    concurrency,
    stats,
    failures: failures.slice(0, 40),
    failureCount: failures.length,
    apply,
  };
  console.log(JSON.stringify(report, null, 2));

  if (apply) {
    fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kols, null, 2)}\n`);
    fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kols, null, 2)}\n`);
    console.log('Wrote kols.json, kols-runtime.json');
  } else {
    console.log('Dry run — pass --apply to persist JSON (avatar files are still written to disk).');
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});