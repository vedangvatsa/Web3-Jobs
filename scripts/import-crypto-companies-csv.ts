#!/usr/bin/env tsx
/**
 * Discover Greenhouse / Lever / Ashby boards from crypto_companies_global.csv.
 * Skips employers already on Hashtag Web3. Optional --apply wires new boards into refresh-jobs-cache.
 *
 * Run:
 *   npx tsx scripts/import-crypto-companies-csv.ts --csv ~/Downloads/crypto_companies_global.csv
 *   npx tsx scripts/import-crypto-companies-csv.ts --csv ... --limit 1500 --apply
 *
 * Default CSV filter: web3-relevant industries, domain-deduped, **funded companies only**
 * (Crunchbase total/last funding, rounds, or stage). Pass --include-unfunded to disable.
 *
 * Default --gap-only: load all funded CSV rows, drop employers already on Hashtag Web3,
 * then probe up to --limit gap candidates (limit does not cap raw CSV rows).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getCompanySlug } from '../src/lib/job-slugs';
import { atsBoardKey } from '../src/lib/ats-board-identity';
import { assertAtsSourceAllowed } from '../src/lib/job-source-policy';
import {
  discoverAtsBoardsFromHtml,
  probeEmployerAts,
  verifyDiscoveredBoard,
  greenhouseBoardTitle,
  type AtsProvider,
  type ProbedAtsBoard,
} from './lib/ats-board-probe';
import {
  employerAlreadyListed,
  loadExistingEmployerInventory,
  normEmployerKey,
} from './lib/existing-employer-inventory';

const UA = 'HashtagWeb3-EmployerImport/1.0 (+https://hashtagweb3.com)';
const CACHE_FILE = 'content/crunchbase-csv-import-receipt.json';

type CsvRow = {
  name: string;
  website: string;
  domain: string;
  industries: string;
  updatedAt: string;
  crunchbaseUrl: string;
  fundingStage?: string;
  lastFundingType?: string;
  totalFundingUsd?: number;
  lastFundingUsd?: number;
  fundingRounds?: number;
};

type ImportCandidate = CsvRow & {
  slug: string;
  ats: ProbedAtsBoard;
  skipReason?: string;
};

function arg(name: string, fallback?: string): string | undefined {
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (eq) return eq.slice(name.length + 3);
  const i = process.argv.indexOf(`--${name}`);
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1];
  return fallback;
}

const csvPath = arg('csv', `${process.env.HOME}/Downloads/crypto_companies_global.csv`)!;
const probeLimit = Number(arg('limit', '2500'));
const concurrency = Number(arg('concurrency', '8'));
const minJobs = Number(arg('min-jobs', '1'));
const apply = process.argv.includes('--apply');
const dryRunApply = process.argv.includes('--dry-run-apply');
const allowSlugProbe = process.argv.includes('--allow-slug-probe');
const includeUnfunded = process.argv.includes('--include-unfunded');
const gapOnly = !process.argv.includes('--no-gap-only');

type CsvStreamStats = {
  web3: number;
  afterFunded: number;
  deduped: number;
  emitted: number;
};

function parseCsvStats(stderr: string): CsvStreamStats | undefined {
  const m = stderr.match(/# csv-stats web3=(\d+) after-funded=(\d+) deduped=(\d+) emitted=(\d+)/);
  if (!m) return undefined;
  return {
    web3: Number(m[1]),
    afterFunded: Number(m[2]),
    deduped: Number(m[3]),
    emitted: Number(m[4]),
  };
}

function histogram(reasons: string[]): Record<string, number> {
  const h: Record<string, number> = {};
  for (const r of reasons) h[r] = (h[r] || 0) + 1;
  return Object.fromEntries(Object.entries(h).sort((a, b) => b[1] - a[1]));
}

function hasUsableWebsite(row: CsvRow): boolean {
  const w = (row.website || '').trim();
  return Boolean(w && w !== '-');
}

function namesAlign(company: string, atsName: string): boolean {
  const a = normEmployerKey(company);
  const b = normEmployerKey(atsName);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 5 && b.length >= 5 && (a.includes(b) || b.includes(a))) return true;
  return false;
}

async function atsEmployerLooksRight(row: CsvRow, ats: ProbedAtsBoard): Promise<boolean> {
  if (ats.provider === 'greenhouse') {
    const title = await greenhouseBoardTitle(ats.board);
    return title ? namesAlign(row.name, title) : false;
  }
  if (ats.discoveredVia === 'careers-html') {
    return ats.board.length >= 6 && slugMatchesCompany(row.slug, ats.board);
  }
  if (!allowSlugProbe) return false;
  return ats.board.length >= 6 && slugMatchesCompany(row.slug, ats.board);
}

function slugMatchesCompany(companySlug: string, board: string): boolean {
  const compact = companySlug.replace(/-/g, '');
  const b = board.toLowerCase();
  return b === compact || compact.startsWith(b) || compact.includes(b);
}

function loadCsvRows(file: string, pythonRowLimit: number): { rows: CsvRow[]; csvStats?: CsvStreamStats } {
  const py = path.join('scripts/lib/stream-crypto-companies-csv.py');
  const fundedArg = includeUnfunded ? 'all' : 'funded';
  const result = spawnSync('python3', [py, file, String(pythonRowLimit), fundedArg], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0) {
    throw new Error(result.stderr || 'CSV filter failed');
  }
  const csvStats = parseCsvStats(result.stderr || '');
  const rows: CsvRow[] = [];
  for (const line of result.stdout.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    rows.push(JSON.parse(line) as CsvRow);
  }
  return { rows, csvStats };
}

function filterIngestionGaps(
  rows: CsvRow[],
  inventory: ReturnType<typeof loadExistingEmployerInventory>,
): { gaps: CsvRow[]; skipReasons: Record<string, number> } {
  const reasons: string[] = [];
  const gaps: CsvRow[] = [];
  for (const row of rows) {
    if (!hasUsableWebsite(row)) {
      reasons.push('no-website');
      continue;
    }
    const listed = employerAlreadyListed(row.name, inventory, row.domain);
    if (listed.skip) {
      reasons.push(listed.reason || 'already-ingested');
      continue;
    }
    gaps.push(row);
  }
  return { gaps, skipReasons: histogram(reasons) };
}

async function fetchText(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(8_000),
      headers: { 'user-agent': UA },
    });
    if (!res.ok) return '';
    const type = res.headers.get('content-type') || '';
    if (!type.includes('text/html') && !type.includes('text/plain')) return '';
    return res.text();
  } catch {
    return '';
  }
}

async function discoverFromWebsite(website: string, configured: Set<string>): Promise<ProbedAtsBoard | null> {
  const base = website.startsWith('http') ? website : `https://${website}`;
  let origin: URL;
  try {
    origin = new URL(base);
  } catch {
    return null;
  }
  const paths = ['/careers', '/jobs', '/careers/', '/'];
  const htmlByPath = await Promise.all(
    paths.map(async (p) => ({ p, html: await fetchText(new URL(p, origin).toString()) })),
  );
  const seenBoards = new Set<string>();
  for (const { html } of htmlByPath) {
    if (!html) continue;
    for (const hit of discoverAtsBoardsFromHtml(html)) {
      const key = `${hit.provider}:${hit.board}`.toLowerCase();
      if (seenBoards.has(key)) continue;
      seenBoards.add(key);
      const verified = await verifyDiscoveredBoard(hit.provider, hit.board, configured, minJobs);
      if (verified) return verified;
    }
  }
  return null;
}

async function mapPool<T, R>(items: T[], worker: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (cursor < items.length) {
        const i = cursor++;
        out[i] = await worker(items[i]);
      }
    }),
  );
  return out;
}

function constNameFor(provider: AtsProvider): 'GREENHOUSE_BOARDS' | 'LEVER_BOARDS' | 'ASHBY_BOARDS' {
  if (provider === 'greenhouse') return 'GREENHOUSE_BOARDS';
  if (provider === 'lever') return 'LEVER_BOARDS';
  return 'ASHBY_BOARDS';
}

function escapeTsString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function insertPointForBoardArray(src: string, constName: string): number {
  const marker = `const ${constName}`;
  let idx = 0;
  while (idx < src.length) {
    const start = src.indexOf(marker, idx);
    if (start < 0) break;
    const close = src.indexOf('\n  ];', start);
    if (close < 0) break;
    const head = src.slice(start, Math.min(start + 400, close));
    if (head.includes('board:')) return close;
    idx = start + marker.length;
  }
  throw new Error(`Missing ${constName} board array in scripts/refresh-jobs-cache.ts`);
}

function applyBoards(candidates: ImportCandidate[]): { applied: ImportCandidate[]; skipped: string[] } {
  const cachePath = 'scripts/refresh-jobs-cache.ts';
  let src = fs.readFileSync(cachePath, 'utf8');
  const applied: ImportCandidate[] = [];
  const skipped: string[] = [];
  const today = new Date().toISOString().slice(0, 10);

  for (const row of candidates) {
    const { provider, board } = row.ats;
    const constName = constNameFor(provider);
    const boardPattern = new RegExp(`board:\\s*'${board.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`);
    if (boardPattern.test(src)) {
      skipped.push(`${atsBoardKey(provider, board)} (already in ${cachePath})`);
      continue;
    }
    try {
      assertAtsSourceAllowed(provider, board);
    } catch (e) {
      skipped.push(`${atsBoardKey(provider, board)} (${(e as Error).message})`);
      continue;
    }

    const close = insertPointForBoardArray(src, constName);
    const company = escapeTsString(row.name);
    const line = `\n    { board: '${board}', company: '${company}' }, // crunchbase csv ${today}`;
    src = `${src.slice(0, close)}${line}${src.slice(close)}`;
    applied.push(row);
  }

  if (applied.length) fs.writeFileSync(cachePath, src);
  return { applied, skipped };
}

async function main(): Promise<void> {
  if (!fs.existsSync(csvPath)) {
    throw new Error(`CSV not found: ${csvPath}`);
  }

  const inventory = loadExistingEmployerInventory();
  const pythonLimit = gapOnly ? 0 : probeLimit;
  const { rows, csvStats } = loadCsvRows(csvPath, pythonLimit);

  if (csvStats) {
    console.error(`CSV web3-industry rows: ${csvStats.web3}`);
    console.error(`CSV after funded filter: ${csvStats.afterFunded}`);
    console.error(`CSV domain-deduped (emitted): ${csvStats.emitted}`);
  } else {
    console.error(`CSV rows emitted: ${rows.length}`);
  }

  const { gaps: gapCandidates, skipReasons: ingestionGapSkips } = gapOnly
    ? filterIngestionGaps(rows, inventory)
    : { gaps: rows.filter(hasUsableWebsite), skipReasons: {} as Record<string, number> };

  const alreadyIngested = rows.length - gapCandidates.length;
  console.error(`Already on Hashtag Web3 (pre-probe skip): ${alreadyIngested}`);
  if (Object.keys(ingestionGapSkips).length) {
    console.error(`Ingestion-gap skip reasons: ${JSON.stringify(ingestionGapSkips)}`);
  }
  console.error(`Ingestion gap pool: ${gapCandidates.length}`);

  const toProbe = gapOnly ? gapCandidates.slice(0, probeLimit) : gapCandidates;
  console.error(`Probing: ${toProbe.length} (limit ${probeLimit}, gap-only=${gapOnly})`);

  const results = await mapPool(toProbe, async (row): Promise<ImportCandidate | (CsvRow & { slug: string; skipReason: string; ats?: ProbedAtsBoard })> => {
    const slug = getCompanySlug(row.name);
    try {
    const configured = inventory.configuredAts;
    let ats = await discoverFromWebsite(row.website, configured);
    if (!ats && allowSlugProbe) {
      ats = await probeEmployerAts(slug, configured, minJobs);
    }
    if (!ats) {
      return { ...row, slug, skipReason: 'no-live-ats' } as ImportCandidate & { skipReason: string };
    }

    const key = atsBoardKey(ats.provider, ats.board).toLowerCase();
    if (inventory.configuredAts.has(key)) {
      return { ...row, slug, skipReason: 'ats-board-already-configured', ats } as ImportCandidate & {
        skipReason: string;
        ats: ProbedAtsBoard;
      };
    }

    const aligned = await atsEmployerLooksRight(row, ats);
    if (!aligned) {
      return { ...row, slug, skipReason: 'ats-not-linked-to-employer', ats };
    }

    return { ...row, slug, ats } as ImportCandidate;
    } catch {
      return { ...row, slug, skipReason: 'probe-error' };
    }
  });

  const approved = results.filter((r): r is ImportCandidate => {
    const row = r as ImportCandidate & { skipReason?: string };
    return row.ats != null && !row.skipReason;
  });
  const skipped = results.filter((r) => r.skipReason);

  // One board per ATS key (first wins by updatedAt order from CSV)
  const byBoard = new Map<string, ImportCandidate>();
  for (const row of approved) {
    const key = atsBoardKey(row.ats.provider, row.ats.board).toLowerCase();
    if (!byBoard.has(key)) byBoard.set(key, row);
  }
  const unique = [...byBoard.values()];

  const probeSkipReasons = histogram(skipped.map((r) => r.skipReason || 'unknown'));

  const receipt = {
    generatedAt: new Date().toISOString(),
    csvPath,
    probeLimit,
    gapOnly,
    fundedOnly: !includeUnfunded,
    minJobs,
    csvStats,
    fundedRowsLoaded: rows.length,
    candidatesAfterIngestionGap: gapCandidates.length,
    alreadyIngestedPreProbe: alreadyIngested,
    skipReasonsPreProbe: ingestionGapSkips,
    probed: toProbe.length,
    approved: unique.length,
    skipped: skipped.length,
    skipReasonsProbe: probeSkipReasons,
    imports: unique.map((r) => ({
      company: r.name,
      website: r.website,
      slug: r.slug,
      provider: r.ats.provider,
      board: r.ats.board,
      jobCount: r.ats.jobCount,
      discoveredVia: r.ats.discoveredVia,
      ingestUrl: r.ats.ingestUrl,
      totalFundingUsd: r.totalFundingUsd,
      fundingStage: r.fundingStage,
    })),
  };
  fs.writeFileSync(CACHE_FILE, `${JSON.stringify(receipt, null, 2)}\n`);

  console.log(JSON.stringify({ receipt: CACHE_FILE, approved: unique.length, skipped: skipped.length }, null, 2));
  for (const r of unique.slice(0, 40)) {
    console.log(
      `  + ${r.ats.provider}:${r.ats.board} (${r.ats.jobCount} jobs) → ${r.name} [${r.ats.discoveredVia}]`,
    );
  }
  if (unique.length > 40) console.log(`  … and ${unique.length - 40} more (see ${CACHE_FILE})`);

  if (apply || dryRunApply) {
    if (dryRunApply && !apply) {
      console.error(`--dry-run-apply: would wire ${unique.length} boards into refresh-jobs-cache.ts`);
      return;
    }
    const { applied, skipped: applySkipped } = applyBoards(unique);
    console.log(JSON.stringify({ applied: applied.length, applySkipped }, null, 2));
    if (applySkipped.length) {
      for (const s of applySkipped) console.error(`  skip apply: ${s}`);
    }
  } else if (unique.length) {
    console.error('Pass --apply to append approved boards to scripts/refresh-jobs-cache.ts');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});