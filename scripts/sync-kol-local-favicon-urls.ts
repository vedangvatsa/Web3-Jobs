/**
 * Point kols.json / kols-runtime.json faviconUrl at /logo/kols/{slug}.webp when the file exists.
 * Runtime already prefers on-disk avatars; this keeps JSON consistent for audits and OG tooling.
 *
 *   npx tsx scripts/sync-kol-local-favicon-urls.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Web3Kol } from '../src/lib/kol';
import { resolveKolLocalAvatarPublicPath } from '../src/lib/kol';

const KOLS_PATH = path.join(process.cwd(), 'content/kols.json');
const RUNTIME_PATH = path.join(process.cwd(), 'content/kols-runtime.json');
const apply = process.argv.includes('--apply');

function syncFile(filePath: string): number {
  const kols = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Web3Kol[];
  let updates = 0;
  for (const kol of kols) {
    const local = resolveKolLocalAvatarPublicPath(kol.slug);
    if (!local) continue;
    if (kol.faviconUrl === local) continue;
    kol.faviconUrl = local;
    updates += 1;
  }
  if (apply && updates) {
    fs.writeFileSync(filePath, `${JSON.stringify(kols, null, 2)}\n`);
  }
  return updates;
}

const kolsUpdates = syncFile(KOLS_PATH);
const runtimeUpdates = syncFile(RUNTIME_PATH);
console.log(JSON.stringify({ kolsUpdates, runtimeUpdates, apply }, null, 2));