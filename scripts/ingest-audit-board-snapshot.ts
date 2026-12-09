#!/usr/bin/env tsx
/**
 * One-off: pull live jobs for audit-tuned boards (web3TitlesOnly) into jobs-cache.
 */
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import { passesWeb3TitleFilter } from '../src/lib/web3-job-classifier';
import { assertAtsSourceAllowed } from '../src/lib/job-source-policy';
import { getJobContentKey } from '../src/lib/job-slugs';
import { readJobDescriptionStore, writeJobDescriptionStore } from './lib/job-description-store';

type BoardSpec =
  | { provider: 'greenhouse'; board: string; company: string; web3TitlesOnly: boolean | 'strict' }
  | { provider: 'lever'; board: string; company: string; web3TitlesOnly: boolean | 'strict' };

const BOARDS: BoardSpec[] = [
  { provider: 'greenhouse', board: 'icapitalnetwork', company: 'iCapital', web3TitlesOnly: 'strict' },
  { provider: 'greenhouse', board: 'crossriverbank', company: 'Cross River Bank', web3TitlesOnly: 'strict' },
  { provider: 'lever', board: 'getmidas', company: 'Midas', web3TitlesOnly: true },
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

function removeSource(provider: string, board: string, company: string): void {
  const label = `${provider}: ${company} [${board}]`.toLowerCase();
  for (let i = jobs.length - 1; i >= 0; i -= 1) {
    const s = String(jobs[i].source || '').toLowerCase();
    if (s === `greenhouse: ${company.toLowerCase()} [${board}]` || s.includes(`[${board}]`)) {
      if (jobs[i].company === company) jobs.splice(i, 1);
    }
  }
}

async function ingestGreenhouse(spec: BoardSpec & { provider: 'greenhouse' }) {
  assertAtsSourceAllowed('greenhouse', spec.board);
  removeSource('Greenhouse', spec.board, spec.company);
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
    const bodyText = job.content ? load(job.content).text() : '';
    if (!passesWeb3TitleFilter(spec.web3TitlesOnly, title, bodyText)) continue;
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
  console.log(`Greenhouse ${spec.company}: ${added} web3-filtered jobs`);
}

async function ingestLever(spec: BoardSpec & { provider: 'lever' }) {
  assertAtsSourceAllowed('lever', spec.board);
  removeSource('Lever', spec.board, spec.company);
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
    const bodyText = load(parts.join('\n')).text();
    const title = p.text.trim();
    if (!passesWeb3TitleFilter(spec.web3TitlesOnly, title, bodyText)) continue;
    const html = parts.join('\n');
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
  console.log(`Lever ${spec.company}: ${added} web3-filtered jobs`);
}

async function main() {
  for (const spec of BOARDS) {
    if (spec.provider === 'greenhouse') await ingestGreenhouse(spec);
    else await ingestLever(spec);
  }
  fs.writeFileSync(cachePath, `${JSON.stringify(jobs, null, 2)}\n`);
  writeJobDescriptionStore(store);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});