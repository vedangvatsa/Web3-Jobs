#!/usr/bin/env tsx
/**
 * Score KOL legitimacy, emit remove list, optionally prune catalogs.
 *
 * Usage:
 *   npx tsx scripts/audit-kol-legitimacy.ts [--apply] [--report=content/kols-legitimacy-report.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CsvPersonRow } from './lib/kol-description-build';
import {
  findDuplicateSlugs,
  scoreKolLegitimacy,
  type KolRecord,
} from './lib/kol-legitimacy';

const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const RUNTIME_PATH = path.join(ROOT, 'content/kols-runtime.json');
const SOURCES_PATH = path.join(ROOT, 'content/kols-import-sources.json');
const PROGRESS_PATH = path.join(ROOT, 'content/kols-enrichment-progress.json');
const DEFAULT_REPORT = path.join(ROOT, 'content/kols-legitimacy-report.json');

function arg(n: string, f?: string) {
  const eq = process.argv.find((a) => a.startsWith(`--${n}=`));
  if (eq) return eq.slice(n.length + 3);
  const i = process.argv.indexOf(`--${n}`);
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1];
  return f;
}

const apply = process.argv.includes('--apply');
const reportPath = arg('report', DEFAULT_REPORT)!;

function loadSources(): Record<string, CsvPersonRow> {
  if (!fs.existsSync(SOURCES_PATH)) return {};
  return JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf8')) as Record<string, CsvPersonRow>;
}

function sample<T>(arr: T[], n: number): T[] {
  if (arr.length <= n) return arr;
  const step = Math.max(1, Math.floor(arr.length / n));
  const out: T[] = [];
  for (let i = 0; i < arr.length && out.length < n; i += step) out.push(arr[i]);
  return out;
}

function main(): void {
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as KolRecord[];
  const sources = loadSources();
  const dupMap = findDuplicateSlugs(kols);
  const before = kols.length;

  const removed: Array<{
    slug: string;
    name: string;
    score: number;
    reasons: string[];
  }> = [];
  const kept: KolRecord[] = [];

  for (const kol of kols) {
    const dup = dupMap.get(kol.slug);
    if (dup?.length) {
      removed.push({
        slug: kol.slug,
        name: kol.name,
        score: 0,
        reasons: dup.map((d) => `REMOVE:duplicate_${d.reason}_keep_${d.slug}`),
      });
      continue;
    }
    const verdict = scoreKolLegitimacy(kol, sources[kol.slug]);
    if (verdict.keep) kept.push(kol);
    else {
      removed.push({
        slug: kol.slug,
        name: kol.name,
        score: verdict.score,
        reasons: verdict.reasons.filter((r) => r.startsWith('REMOVE:')),
      });
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    countBefore: before,
    countAfter: kept.length,
    removedCount: removed.length,
    removedSlugs: removed.map((r) => r.slug),
    removed,
    sampleRemoved: sample(removed, 20),
    sampleKept: sample(
      kept.map((k) => ({
        slug: k.slug,
        name: k.name,
        kolType: k.kolType,
        score: scoreKolLegitimacy(k, sources[k.slug]).score,
        reasons: scoreKolLegitimacy(k, sources[k.slug]).reasons.filter((r) => r.startsWith('KEEP:')),
      })),
      20,
    ),
  };

  console.log(
    JSON.stringify(
      {
        countBefore: before,
        countAfter: kept.length,
        removedCount: removed.length,
        sampleRemoved: report.sampleRemoved,
        sampleKept: report.sampleKept,
      },
      null,
      2,
    ),
  );

  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);

  if (!apply) {
    console.log(`\nDry run. Pass --apply to prune catalogs. Report: ${reportPath}`);
    return;
  }

  fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kept, null, 2)}\n`);
  fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kept, null, 2)}\n`);

  if (fs.existsSync(SOURCES_PATH)) {
    const nextSources: Record<string, CsvPersonRow> = {};
    for (const k of kept) if (sources[k.slug]) nextSources[k.slug] = sources[k.slug];
    fs.writeFileSync(SOURCES_PATH, `${JSON.stringify(nextSources, null, 2)}\n`);
  }

  if (fs.existsSync(PROGRESS_PATH)) {
    const progress = JSON.parse(fs.readFileSync(PROGRESS_PATH, 'utf8')) as {
      completed?: Record<string, unknown>;
    };
    const keepSlugs = new Set(kept.map((k) => k.slug));
    if (progress.completed) {
      for (const slug of Object.keys(progress.completed)) {
        if (!keepSlugs.has(slug)) delete progress.completed[slug];
      }
      fs.writeFileSync(PROGRESS_PATH, `${JSON.stringify(progress, null, 2)}\n`);
    }
  }

  console.log(`Pruned ${removed.length} profiles (${before} → ${kept.length}).`);
}

main();