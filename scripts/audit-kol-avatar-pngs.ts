#!/usr/bin/env tsx
/**
 * Scan on-disk KOL PNGs for placeholders, tiny files, and shared hashes.
 *
 *   npx tsx scripts/audit-kol-avatar-pngs.ts [--json-out=content/kol-avatar-png-audit.json]
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Web3Kol } from '../src/lib/kol';
import { kolLocalAvatarFilePath, kolLocalAvatarPublicPath } from '../src/lib/kol';

const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const OUT_DIR = path.join(ROOT, 'public/logo/kols');
const jsonOut = process.argv.find((a) => a.startsWith('--json-out='))?.split('=')[1];

/** Reject empty/corrupt; letter placeholders are ~1.4–3.7KB. */
const MIN_BYTES = 1200;
/** Same bytes copied across slugs (unavatar error face, etc.). */
const DUPLICATE_MAX_BYTES = 16_000;

type Issue = 'missing_file' | 'tiny_bytes' | 'duplicate_hash';

function main() {
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  const byHash = new Map<string, { bytes: number; slugs: string[] }>();

  for (const kol of kols) {
    const file = kolLocalAvatarFilePath(kol.slug, 'png');
    if (!fs.existsSync(file)) continue;
    const buf = fs.readFileSync(file);
    const hash = crypto.createHash('sha1').update(buf).digest('hex');
    const entry = byHash.get(hash) ?? { bytes: buf.byteLength, slugs: [] };
    entry.slugs.push(kol.slug);
    byHash.set(hash, entry);
  }

  const duplicateSlugs = new Set<string>();
  for (const { bytes, slugs } of byHash.values()) {
    if (slugs.length >= 3) {
      for (const s of slugs) duplicateSlugs.add(s);
      continue;
    }
    if (slugs.length > 1 && bytes <= DUPLICATE_MAX_BYTES) {
      for (const s of slugs) duplicateSlugs.add(s);
    }
  }

  const flagged: Array<{
    slug: string;
    name: string;
    issues: Issue[];
    bytes: number | null;
    sha1: string | null;
    dupGroupSize: number | null;
  }> = [];

  for (const kol of kols) {
    const issues: Issue[] = [];
    const file = kolLocalAvatarFilePath(kol.slug, 'png');
    let bytes: number | null = null;
    let sha1: string | null = null;
    let dupGroupSize: number | null = null;

    if (!fs.existsSync(file)) {
      if (kol.faviconUrl?.trim() === kolLocalAvatarPublicPath(kol.slug)) {
        issues.push('missing_file');
      }
    } else {
      const buf = fs.readFileSync(file);
      bytes = buf.byteLength;
      sha1 = crypto.createHash('sha1').update(buf).digest('hex');
      const group = byHash.get(sha1);
      dupGroupSize = group?.slugs.length ?? null;
      if (bytes < MIN_BYTES) issues.push('tiny_bytes');
      if (duplicateSlugs.has(kol.slug)) issues.push('duplicate_hash');
    }

    if (issues.length) {
      flagged.push({ slug: kol.slug, name: kol.name, issues, bytes, sha1, dupGroupSize });
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    totalKols: kols.length,
    pngOnDisk: fs.readdirSync(OUT_DIR).filter((f) => f.endsWith('.png')).length,
    flagged: flagged.length,
    slugsToRefresh: flagged.map((f) => f.slug).sort(),
    sample: flagged.slice(0, 40),
  };

  console.log(
    JSON.stringify(
      {
        flagged: flagged.length,
        slugsToRefresh: report.slugsToRefresh,
        sample: report.sample.slice(0, 8),
      },
      null,
      2,
    ),
  );

  if (jsonOut) {
    fs.writeFileSync(path.join(ROOT, jsonOut), `${JSON.stringify({ ...report, flagged }, null, 2)}\n`);
    console.log(`Wrote ${jsonOut}`);
  }

  if (flagged.length > 0) process.exitCode = 1;
}

main();