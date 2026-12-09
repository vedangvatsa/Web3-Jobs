#!/usr/bin/env tsx
/**
 * Audit employers added via crunchbase csv 2026-12-08 (full board ingest, no web3TitlesOnly).
 */
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import { isWeb3Job } from '../src/lib/web3-job-classifier';
import { getCompanySlug } from '../src/lib/job-slugs';

type BoardRef = {
  provider: 'greenhouse' | 'lever' | 'ashby';
  board: string;
  company: string;
  web3TitlesOnly?: boolean | 'strict';
  addedVia: string;
};

const CRUNCHBASE_DEC_08: BoardRef[] = [
  { provider: 'greenhouse', board: 'icapitalnetwork', company: 'iCapital', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'greenhouse', board: 'crossriverbank', company: 'Cross River Bank', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'greenhouse', board: 'twentyonecapital', company: 'Twenty One Capital', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'greenhouse', board: 'public', company: 'Public', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'greenhouse', board: 'sidecarhealth', company: 'Sidecar Health', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'greenhouse', board: 'azragamesoa', company: 'Azra Games', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'greenhouse', board: 'dealpath', company: 'Dealpath', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'greenhouse', board: 'via99', company: 'VIA', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'greenhouse', board: 'courtyardinc', company: 'Courtyard', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'greenhouse', board: 'assetreality', company: 'Asset Reality', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'greenhouse', board: 'virtu', company: 'Virtu Financial', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'lever', board: 'getmidas', company: 'Midas', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'lever', board: 'milocredit', company: 'Milo', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'ashby', board: 'wealthsimple', company: 'Wealthsimple', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'ashby', board: 'Payrails', company: 'Payrails', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'ashby', board: 'reap', company: 'Reap', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'ashby', board: 'bitstack', company: 'Bitstack', addedVia: 'crunchbase csv 2026-12-08' },
  { provider: 'ashby', board: 'ltv', company: 'LTV.ai', addedVia: 'crunchbase csv 2026-12-08' },
];

type JobRow = { title: string; web3: boolean; score: number; terms: string[] };

async function fetchGreenhouse(board: string): Promise<JobRow[]> {
  const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {
    jobs: Array<{ title: string; content?: string; metadata?: Array<{ name: string; value: string }> }>;
  };
  return data.jobs
    .filter((j) => {
      const dept = j.metadata?.find((m) => m.name === 'Careersite Department (for job postings)')?.value;
      return dept !== 'Do Not Post';
    })
    .map((j) => {
      const body = j.content ? load(j.content).text() : '';
      const c = isWeb3Job(j.title, body);
      return { title: j.title, web3: c.web3, score: c.score, terms: c.terms };
    });
}

async function fetchLever(board: string): Promise<JobRow[]> {
  const res = await fetch(`https://api.lever.co/v0/postings/${board}?mode=json`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const postings = (await res.json()) as Array<{
    text: string;
    description?: string;
    descriptionBody?: string;
    lists?: Array<{ content?: string }>;
    additional?: string;
  }>;
  return postings.map((p) => {
    const parts = [p.description, p.descriptionBody, p.additional, ...(p.lists?.map((l) => l.content) ?? [])].filter(Boolean);
    const body = parts.join('\n');
    const c = isWeb3Job(p.text, load(body).text());
    return { title: p.text, web3: c.web3, score: c.score, terms: c.terms };
  });
}

async function fetchAshby(board: string): Promise<JobRow[]> {
  const res = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {
    jobs: Array<{ title: string; descriptionHtml?: string; isListed?: boolean }>;
  };
  return data.jobs
    .filter((j) => j.isListed !== false)
    .map((j) => {
      const body = j.descriptionHtml ? load(j.descriptionHtml).text() : '';
      const c = isWeb3Job(j.title, body);
      return { title: j.title, web3: c.web3, score: c.score, terms: c.terms };
    });
}

function loadCachedCounts(company: string): number {
  const cachePath = path.join(process.cwd(), 'content/jobs-cache.json');
  const jobs = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as Array<{ company: string; active?: boolean }>;
  return jobs.filter((j) => j.company === company && j.active !== false).length;
}

function sectorHint(company: string): string {
  const hints: Record<string, string> = {
    'Sidecar Health': 'Healthcare / insurtech',
    'Cross River Bank': 'Banking / BaaS',
    iCapital: 'Wealth / alts platform',
    Public: 'Retail investing (TradFi)',
    Dealpath: 'CRE / real-estate software',
    'Virtu Financial': 'Market making / HFT (TradFi)',
    Milo: 'Mortgage / home loans',
    Midas: 'Retail investing (Turkey)',
    Payrails: 'Payments orchestration',
    Reap: 'Corporate cards / spend',
    'LTV.ai': 'E-commerce / retail AI',
    Wealthsimple: 'Retail brokerage (some crypto product)',
    VIA: 'Verify identity — may be logistics or payments',
  };
  return hints[company] ?? '';
}

async function main() {
  const companiesRuntime = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'content/companies-runtime.json'), 'utf8'),
  ) as Record<string, { slug: string; name: string; jobCount?: number }>;

  const byNameSlug = new Map<string, string>();
  for (const entry of Object.values(companiesRuntime)) {
    byNameSlug.set(entry.name, entry.slug);
  }

  const results = [];
  for (const b of CRUNCHBASE_DEC_08) {
    let jobs: JobRow[];
    let fetchError: string | undefined;
    try {
      if (b.provider === 'greenhouse') jobs = await fetchGreenhouse(b.board);
      else if (b.provider === 'lever') jobs = await fetchLever(b.board);
      else jobs = await fetchAshby(b.board);
    } catch (e) {
      fetchError = e instanceof Error ? e.message : String(e);
      jobs = [];
    }

    const web3Jobs = jobs.filter((j) => j.web3);
    const cachedCount = loadCachedCounts(b.company);
    const slug = byNameSlug.get(b.company) ?? getCompanySlug(b.company);

    const nonWeb3Sample = jobs.filter((j) => !j.web3).slice(0, 5).map((j) => j.title);
    const web3Sample = web3Jobs.slice(0, 5).map((j) => ({ title: j.title, score: j.score, terms: j.terms }));

    let confidence: 'high_leak' | 'mixed' | 'likely_legit' | 'error' = 'likely_legit';
    if (fetchError) confidence = 'error';
    else if (jobs.length > 0 && web3Jobs.length === 0) confidence = 'high_leak';
    else if (jobs.length > 0 && web3Jobs.length / jobs.length < 0.5) confidence = 'mixed';

    results.push({
      company: b.company,
      slug,
      provider: b.provider,
      boardId: b.board,
      addedVia: b.addedVia,
      web3TitlesOnly: b.web3TitlesOnly ?? false,
      liveJobCount: jobs.length,
      web3JobCount: web3Jobs.length,
      web3Pct: jobs.length ? Math.round((100 * web3Jobs.length) / jobs.length) : 0,
      cachedJobCount: cachedCount,
      sectorHint: sectorHint(b.company),
      confidence,
      fetchError,
      sampleNonWeb3Titles: nonWeb3Sample,
      sampleWeb3Jobs: web3Sample,
    });
  }

  results.sort((a, b) => {
    const order = { high_leak: 0, mixed: 1, error: 2, likely_legit: 3 };
    return order[a.confidence] - order[b.confidence] || a.web3JobCount - b.web3JobCount;
  });

  const outPath = path.join(process.cwd(), 'content/audit-non-web3-employer-leaks.json');
  const payload = {
    generatedAt: new Date().toISOString(),
    scope: 'crunchbase csv 2026-12-08 full-ingest boards (no web3TitlesOnly)',
    classifier: 'src/lib/web3-job-classifier.ts isWeb3Job',
    employers: results,
  };
  fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(JSON.stringify(payload, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});