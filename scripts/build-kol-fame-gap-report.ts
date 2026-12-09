#!/usr/bin/env tsx
/** Snapshot major KOL coverage vs Crunchbase fame funnel (for kol-fame-gap-report.json). */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const STREAM_PY = path.join(ROOT, 'scripts/lib/stream-crunchbase-people-csv.py');
const DEFAULT_CSV = `${process.env.HOME}/Downloads/crunchbase_people_global.csv`;

const MAJOR_CHECKS = [
  { label: 'Balaji Srinivasan', slug: 'balajis', handles: ['balajis'], names: ['balaji srinivasan'] },
  { label: 'Changpeng Zhao (CZ)', slug: 'cz', handles: ['cz_binance', 'czbinance'], names: ['changpeng zhao'] },
  { label: 'Michael Saylor', slug: 'saylor', handles: ['michael_saylor', 'michaelsaylor'], names: ['michael saylor'] },
  { label: 'Vitalik Buterin', slug: 'vitalik', handles: ['vitalikbuterin'], names: ['vitalik buterin'] },
  { label: 'Brian Armstrong', slug: 'brian', handles: ['brian_armstrong', 'brianarmstrong'], names: ['brian armstrong'] },
  { label: 'Jesse Powell', slug: 'jespow', handles: ['jespow'], names: ['jesse powell'] },
];

function normHandle(h: string) {
  return (h || '').replace(/^@/, '').trim().toLowerCase().replace(/_/g, '');
}

type Kol = { slug: string; name: string; xHandle?: string };

function catalogStatus(kols: Kol[]) {
  return MAJOR_CHECKS.map((check) => {
    const hit = kols.find(
      (k) =>
        k.slug === check.slug ||
        check.names.includes(k.name.toLowerCase()) ||
        check.handles.some((h) => normHandle(k.xHandle || '') === normHandle(h)),
    );
    return {
      label: check.label,
      expectedSlug: check.slug,
      inCatalog: Boolean(hit),
      actualSlug: hit?.slug,
      crunchbaseUrl: (hit as Kol & { socialLinks?: { crunchbase?: string } })?.socialLinks?.crunchbase,
    };
  });
}

function streamFamousPeople(csvPath: string): Map<string, Record<string, unknown>> {
  const proc = spawnSync('python3', [STREAM_PY, csvPath], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
  if (proc.status !== 0) throw new Error(proc.stderr || 'stream failed');
  const byName = new Map<string, Record<string, unknown>>();
  for (const line of proc.stdout.split('\n').filter(Boolean)) {
    const row = JSON.parse(line) as { fullName: string };
    const key = row.fullName.trim().toLowerCase();
    if (!byName.has(key)) byName.set(key, row);
  }
  return byName;
}

function main() {
  const csvPath = process.argv[2] || DEFAULT_CSV;
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Kol[];
  const before = process.argv.includes('--before');
  const famous = fs.existsSync(csvPath) ? streamFamousPeople(csvPath) : new Map();

  const checks = catalogStatus(kols).map((c) => {
    const csvRow = famous.get(c.label.split(' (')[0].toLowerCase()) ?? famous.get(c.label.toLowerCase());
    const nameKey = c.label.replace(/ \(.*\)/, '').toLowerCase();
    const fameRow =
      [...famous.entries()].find(([n]) => c.label.toLowerCase().includes(n) || nameKey === n)?.[1] ?? csvRow;
    return {
      ...c,
      inFameFunnel: Boolean(
        fameRow &&
          MAJOR_CHECKS.find((m) => m.label === c.label)?.names.some((n) => famous.has(n)),
      ),
      csvEvidence: fameRow
        ? {
            crunchbaseUrl: fameRow.crunchbaseUrl,
            personRank: fameRow.personRank,
            fameScore: fameRow.fameScore,
            fameReasons: fameRow.fameReasons,
            primaryOrganization: fameRow.primaryOrganization,
            twitter: fameRow.twitter,
          }
        : undefined,
    };
  });

  const report = {
    generatedAt: new Date().toISOString(),
    phase: before ? 'before' : 'after',
    catalogCounts: { kols: kols.length },
    majorFigures: checks,
    notes: [
      'Balaji was added manually (slug balajis) after Coin Center org failed early web3_relevant rules; allowlist + merge-kol-from-emit.',
      'CZ, Vitalik, and Saylor were on MANUAL_NAME_ALLOWLIST but absent until merge-kol-from-emit with kol-enrichments bios.',
      'Jesse Powell: Kraken homonym gate required canonical entity match without sparse Crunchbase bios; stream fix in org_known_confident.',
    ],
    siteUrls: {
      balajis: 'https://hashtagweb3.com/balajis',
      cz: 'https://hashtagweb3.com/cz',
      saylor: 'https://hashtagweb3.com/saylor',
      vitalik: 'https://hashtagweb3.com/vitalik',
      brian: 'https://hashtagweb3.com/brian',
      jespow: 'https://hashtagweb3.com/jespow',
    },
  };

  const outPath = path.join(ROOT, 'content/kol-fame-gap-report.json');
  let merged: Record<string, unknown> = report;
  if (fs.existsSync(outPath) && before) {
    fs.writeFileSync(outPath, `${JSON.stringify({ before: report }, null, 2)}\n`);
    console.log(`Wrote before snapshot to ${outPath}`);
    return;
  }
  if (fs.existsSync(outPath) && !before) {
    try {
      const existing = JSON.parse(fs.readFileSync(outPath, 'utf8')) as Record<string, unknown>;
      merged = { ...existing, after: report };
    } catch {
      merged = { after: report };
    }
  }
  fs.writeFileSync(outPath, `${JSON.stringify(merged, null, 2)}\n`);
  console.log(`Wrote ${outPath}`);
}

main();