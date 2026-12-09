#!/usr/bin/env tsx
/**
 * Fast KOL backfill: GET unavatar (no HEAD) for rows missing `/logo/kols/*` on disk.
 *
 *   npx tsx scripts/bulk-fetch-kol-unavatar.ts [--apply] [--concurrency=10]
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  kolLocalAvatarPublicPath,
  linkedInVanitySlug,
  resolveKolLocalAvatarPublicPath,
  type Web3Kol,
} from '../src/lib/kol';
import { downloadImageBuffer, saveKolAvatarWebp } from './lib/kol-avatar-mirror';

const KOLS_PATH = path.join(process.cwd(), 'content/kols.json');
const RUNTIME_PATH = path.join(process.cwd(), 'content/kols-runtime.json');
const OUT_DIR = path.join(process.cwd(), 'public/logo/kols');
const apply = process.argv.includes('--apply');
const linkedinOnly = process.argv.includes('--linkedin-only');
const delayMsArg = process.argv.find((a) => a.startsWith('--delay-ms='));
const delayMs = delayMsArg ? parseInt(delayMsArg.split('=')[1], 10) : 0;
const concurrencyArg = process.argv.find((a) => a.startsWith('--concurrency='));
const concurrency = Math.max(1, Math.min(16, concurrencyArg ? parseInt(concurrencyArg.split('=')[1], 10) : 10));

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function unavatarUrl(kol: Web3Kol): string | null {
  const stored = kol.faviconUrl?.trim();
  if (stored?.includes('unavatar.io')) return stored;
  const handle = kol.xHandle.replace(/^@/, '').trim();
  if (handle) return `https://unavatar.io/x/${encodeURIComponent(handle)}`;
  const li = linkedInVanitySlug(kol.socialLinks?.linkedin);
  if (li) return `https://unavatar.io/linkedin/${encodeURIComponent(li)}`;
  return null;
}

async function runPool<T>(items: T[], worker: (item: T) => Promise<void>, poolSize: number) {
  let next = 0;
  await Promise.all(
    Array.from({ length: poolSize }, async () => {
      while (next < items.length) {
        const i = next++;
        await worker(items[i]);
      }
    }),
  );
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  let targets = kols.filter((k) => !resolveKolLocalAvatarPublicPath(k.slug));
  if (linkedinOnly) {
    targets = targets.filter((k) => !k.xHandle.replace(/^@/, '').trim());
  }
  let ok = 0;
  let fail = 0;

  await runPool(
    targets,
    async (kol) => {
      if (delayMs > 0) await sleep(delayMs);
      const url = unavatarUrl(kol);
      if (!url) {
        fail += 1;
        return;
      }
      const outPath = path.join(OUT_DIR, `${kol.slug}.webp`);
      const buf = await downloadImageBuffer(url);
      if (!buf || !(await saveKolAvatarWebp(outPath, buf))) {
        fail += 1;
        return;
      }
      kol.faviconUrl = kolLocalAvatarPublicPath(kol.slug);
      ok += 1;
    },
    concurrency,
  );

  console.log(JSON.stringify({ targets: targets.length, ok, fail, concurrency, apply }, null, 2));
  if (apply) {
    fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kols, null, 2)}\n`);
    fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  }
}

main();