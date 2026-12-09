#!/usr/bin/env tsx
/**
 * One-off: re-pull live jobs for Crunchbase-audited TradFi+fintech boards into jobs-cache.
 * Full board ingest (no web3TitlesOnly). Do not re-enable strict filters here without review.
 */
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import { assertAtsSourceAllowed } from '../src/lib/job-source-policy';
import { getJobContentKey } from '../src/lib/job-slugs';
import { readJobDescriptionStore, writeJobDescriptionStore } from './lib/job-description-store';

type BoardSpec =
  | { provider: 'greenhouse'; board: string; company: string }
  | { provider: 'lever'; board: string; company: string }
  | { provider: 'ashby'; board: string; company: string };

/** Full-board employers kept after non-web3 leak audit (Dec 2026). */
const BOARDS: BoardSpec[] = [
  { provider: 'greenhouse', board: 'icapitalnetwork', company: 'iCapital' },
  { provider: 'greenhouse', board: 'crossriverbank', company: 'Cross River Bank' },
  { provider: 'lever', board: 'getmidas', company: 'Midas' },
  { provider: 'ashby', board: 'wealthsimple', company: 'Wealthsimple' },
];

const cachePath = path.join(process.cwd(), 'content/jobs-cache.json');
const jobs = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as Array<Record<string, unknown>>;
const store = readJobDescriptionStore();

function upsert(candidate: Record<string, unknown>, content?: string): void {
  const idx = jobs.findIndex(
    (j) => j.link === candidate.link || (j.id === candidate.id && j.company === candidate.company),
  );
  if (idx >= 0) jobs[idx] = { ...jobs[idx], ...candidate, active: true };
  else jobs.push(candidate);
  if (content) {
    const key = getJobContentKey(candidate as { id: string; title: string; company: string; link: string });
    store.descriptions[key] = content;
  }
}

function removeSource(board: string, company: string): void {
  for (let i = jobs.length - 1; i >= 0; i -= 1) {
    const s = String(jobs[i].source || '');
    if (jobs[i].company === company && s.toLowerCase().includes(`[${board.toLowerCase()}]`)) {
      jobs.splice(i, 1);
    }
  }
}

async function ingestGreenhouse(spec: BoardSpec & { provider: 'greenhouse' }) {
  assertAtsSourceAllowed('greenhouse', spec.board);
  removeSource(spec.board, spec.company);
  const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${spec.board}/jobs?content=true`);
  if (!res.ok) throw new Error(`Greenhouse ${spec.board}: HTTP ${res.status}`);
  const data = (await res.json()) as {
    jobs: Array<{
      id: number;
      title: string;
      absolute_url: string;
      first_published: string;
      content?: string;
      location?: { name?: string };
      departments?: Array<{ name?: string }>;
      metadata?: Array<{ name: string; value: string }>;
    }>;
  };
  let added = 0;
  for (const job of data.jobs) {
    const dept = job.metadata?.find((m) => m.name === 'Careersite Department (for job postings)')?.value;
    if (dept === 'Do Not Post') continue;
    const title = job.title.trim();
    upsert(
      {
        id: String(job.id),
        title,
        company: spec.company,
        link: job.absolute_url,
        date: job.first_published || '',
        dateSource: 'Greenhouse.first_published',
        source: `Greenhouse: ${spec.company} [${spec.board}]`,
        location: job.location?.name,
        department: job.departments?.[0]?.name || dept,
        active: true,
      },
      job.content,
    );
    added += 1;
  }
  console.log(`Greenhouse ${spec.company}: ${added} jobs (full board)`);
}

async function ingestLever(spec: BoardSpec & { provider: 'lever' }) {
  assertAtsSourceAllowed('lever', spec.board);
  removeSource(spec.board, spec.company);
  const res = await fetch(`https://api.lever.co/v0/postings/${spec.board}?mode=json`);
  if (!res.ok) throw new Error(`Lever ${spec.board}: HTTP ${res.status}`);
  const postings = (await res.json()) as Array<{
    id: string;
    text: string;
    hostedUrl: string;
    createdAt: number;
    categories?: { location?: string; team?: string };
    description?: string;
    descriptionBody?: string;
    lists?: Array<{ content?: string }>;
    additional?: string;
  }>;
  let added = 0;
  for (const p of postings) {
    const parts = [p.description, p.descriptionBody, p.additional, ...(p.lists?.map((l) => l.content) ?? [])].filter(
      Boolean,
    );
    const html = parts.join('\n');
    const title = p.text.trim();
    upsert(
      {
        id: p.id,
        title,
        company: spec.company,
        link: p.hostedUrl,
        date: new Date(p.createdAt).toISOString(),
        dateSource: 'Lever.createdAt',
        source: `Lever: ${spec.company} [${spec.board}]`,
        location: p.categories?.location,
        department: p.categories?.team,
        active: true,
      },
      html,
    );
    added += 1;
  }
  console.log(`Lever ${spec.company}: ${added} jobs (full board)`);
}

async function ingestAshby(spec: BoardSpec & { provider: 'ashby' }) {
  assertAtsSourceAllowed('ashby', spec.board);
  removeSource(spec.board, spec.company);
  const res = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(spec.board)}`);
  if (!res.ok) throw new Error(`Ashby ${spec.board}: HTTP ${res.status}`);
  const data = (await res.json()) as {
    jobs: Array<{
      title: string;
      jobUrl: string;
      id: string;
      publishedAt: string;
      location?: string;
      department?: string;
      team?: string;
      descriptionHtml?: string;
      isListed?: boolean;
      isRemote?: boolean;
      workplaceType?: string;
    }>;
  };
  let added = 0;
  for (const job of data.jobs) {
    if (job.isListed === false) continue;
    const title = job.title.trim();
    upsert(
      {
        id: job.id,
        title,
        company: spec.company,
        link: job.jobUrl,
        date: job.publishedAt || '',
        dateSource: 'Ashby.publishedAt',
        source: `Ashby: ${spec.company} [${spec.board}]`,
        location: job.location,
        isRemote: job.isRemote,
        workplaceType: job.workplaceType,
        department: job.department || job.team,
        active: true,
      },
      job.descriptionHtml,
    );
    added += 1;
  }
  console.log(`Ashby ${spec.company}: ${added} jobs (full board)`);
}

async function main() {
  if (BOARDS.length === 0) {
    console.log('No audit boards configured; skipping snapshot ingest.');
    return;
  }
  for (const spec of BOARDS) {
    if (spec.provider === 'greenhouse') await ingestGreenhouse(spec);
    else if (spec.provider === 'lever') await ingestLever(spec);
    else await ingestAshby(spec);
  }
  fs.writeFileSync(cachePath, `${JSON.stringify(jobs, null, 2)}\n`);
  writeJobDescriptionStore(store);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});