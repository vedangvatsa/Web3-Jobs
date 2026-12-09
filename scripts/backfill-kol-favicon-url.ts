#!/usr/bin/env tsx
/**
 * Backfill `faviconUrl` on content/kols.json without a full Crunchbase reimport.
 * Uses CSV profile image columns (via kols-import-sources + optional stream) and resolveKolAvatarUrl.
 *
 *   npx tsx scripts/backfill-kol-favicon-url.ts [--apply] [--refresh-csv-images] [--replace-unavatar] [--csv=path]
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { resolveKolAvatarUrl, resolveKolLocalAvatarPublicPath, type Web3Kol } from '../src/lib/kol';
import type { CsvPersonRow } from './lib/kol-description-build';

const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const RUNTIME_PATH = path.join(ROOT, 'content/kols-runtime.json');
const SOURCES_PATH = path.join(ROOT, 'content/kols-import-sources.json');
const STREAM_PY = path.join(ROOT, 'scripts/lib/stream-crunchbase-people-csv.py');

function arg(n: string, f?: string) {
  const eq = process.argv.find((a) => a.startsWith(`--${n}=`));
  if (eq) return eq.slice(n.length + 3);
  const i = process.argv.indexOf(`--${n}`);
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1];
  return f;
}

const apply = process.argv.includes('--apply');
const refreshCsv = process.argv.includes('--refresh-csv-images');
const replaceUnavatar = process.argv.includes('--replace-unavatar');
const csvPath = arg('csv', `${process.env.HOME}/Downloads/crunchbase_people_global.csv`);

function normalizeProfileImageUrl(raw: string | undefined): string | undefined {
  const v = (raw || '').trim();
  if (!v || v === '-') return undefined;
  try {
    const u = new URL(v.includes('://') ? v : `https://${v}`);
    u.search = '';
    u.hash = '';
    return u.toString();
  } catch {
    return undefined;
  }
}

function normCb(url: string | undefined): string {
  return (url || '').trim().toLowerCase().split('?')[0].replace(/\/$/, '');
}

function loadImageByCrunchbase(): Map<string, string> {
  const out = new Map<string, string>();
  if (!fs.existsSync(csvPath)) return out;
  const proc = spawnSync('python3', [STREAM_PY, csvPath], { encoding: 'utf8', maxBuffer: 1024 * 1024 * 256 });
  if (proc.status !== 0) {
    console.warn('CSV stream skipped:', proc.stderr?.slice(0, 200) || proc.status);
    return out;
  }
  for (const line of (proc.stdout || '').split('\n').filter(Boolean)) {
    const row = JSON.parse(line) as CsvPersonRow;
    const img = normalizeProfileImageUrl(row.profileImageUrl);
    const cb = normCb(row.crunchbaseUrl);
    if (img && cb) out.set(cb, img);
  }
  return out;
}

function main() {
  if (!fs.existsSync(KOLS_PATH)) {
    console.error(`Missing ${KOLS_PATH}`);
    process.exit(1);
  }
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  const sources: Record<string, CsvPersonRow> = fs.existsSync(SOURCES_PATH)
    ? (JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf8')) as Record<string, CsvPersonRow>)
  : {};

  const csvByCb = refreshCsv ? loadImageByCrunchbase() : new Map<string, string>();
  let fromCsvColumn = 0;
  let fromSourceRow = 0;
  let fromResolve = 0;
  let unchanged = 0;

  const next = kols.map((kol) => {
    if (resolveKolLocalAvatarPublicPath(kol.slug)) {
      unchanged += 1;
      return kol;
    }
    const current = kol.faviconUrl?.trim();
    if (current && !(replaceUnavatar && current.includes('unavatar.io'))) {
      unchanged += 1;
      return kol;
    }

    const source = sources[kol.slug];
    const sourceImg = normalizeProfileImageUrl(source?.profileImageUrl);
    const cbKey = normCb(source?.crunchbaseUrl || kol.socialLinks?.crunchbase);
    const csvImg = cbKey ? csvByCb.get(cbKey) : undefined;
    const csvImage = csvImg ?? sourceImg;

    let faviconUrl: string | undefined;
    if (csvImage) {
      faviconUrl = csvImage;
      if (csvImg) fromCsvColumn += 1;
      else fromSourceRow += 1;
    } else {
      const resolved = resolveKolAvatarUrl(kol);
      if (resolved) {
        faviconUrl = resolved;
        fromResolve += 1;
      }
    }

    if (!faviconUrl) {
      unchanged += 1;
      return kol;
    }
    return { ...kol, faviconUrl };
  });

  const withFavicon = next.filter((k) => k.faviconUrl?.trim()).length;
  const report = {
    total: kols.length,
    withFaviconUrl: withFavicon,
    kolAvatarUrlNonNull: next.filter((k) => resolveKolAvatarUrl(k)).length,
    addedFromCsvStream: fromCsvColumn,
    addedFromImportSources: fromSourceRow,
    addedFromResolve: fromResolve,
    unchanged,
  };
  console.log(JSON.stringify(report, null, 2));

  if (!apply) {
    console.log('\nDry run. Pass --apply to write kols.json and kols-runtime.json.');
    return;
  }
  fs.writeFileSync(KOLS_PATH, `${JSON.stringify(next, null, 2)}\n`);
  fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(next, null, 2)}\n`);
}

main();