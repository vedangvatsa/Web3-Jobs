#!/usr/bin/env tsx
/**
 * One-off curated institutional Workday rows when CXS list endpoints rate-limit CI/local runs.
 * Source: public careers pages verified 2026-12-10 (browser Workday CXS detail where available).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Job } from '../src/types';
import { eligibleIngestedJobs } from './lib/job-ingestion-policy';
import { assignJobSlugsAndSyncLegacyArchive } from '../src/lib/job-slugs';
import { loadPublishedRootSlugsSync, loadReservedRootSlugsSync } from '../src/lib/reserved-root-slugs';
import { loadJobLegacyArchive, writeJobLegacyArchive } from './lib/job-slug-assignment';
import { isConcreteJobOpening } from '../src/lib/job-filters';
import { normalizeIngestIsoDate } from './lib/ingest-date-normalize';
import { stripPriorIngest } from './lib/workday-web3-ingest';

type CuratedRow = {
  id: string;
  title: string;
  company: 'PwC' | 'Accenture';
  link: string;
  applyUrl: string;
  date: string;
  source: string;
  location?: string;
};

/** Verified posting dates from Workday jobPostingInfo.startDate (2026-12-10 manual refresh). */
const CURATED: CuratedRow[] = [
  {
    id: 'pwc-us-778202WD',
    title: 'Digital Assets Crypto/Blockchain Director',
    company: 'PwC',
    link: 'https://pwc.wd3.myworkdayjobs.com/en-US/US_Experienced_Careers/job/NY-New-York/Digital-Assets-Crypto-Blockchain-Director_778202WD',
    applyUrl: 'https://pwc.wd3.myworkdayjobs.com/en-US/US_Experienced_Careers/job/NY-New-York/Digital-Assets-Crypto-Blockchain-Director_778202WD',
    date: '2026-12-04',
    source: 'Workday [pwc-us]',
    location: 'NY-New York',
  },
  {
    id: 'pwc-us-778203WD',
    title: 'Digital Assets Crypto/Blockchain Senior Associate',
    company: 'PwC',
    link: 'https://pwc.wd3.myworkdayjobs.com/en-US/US_Experienced_Careers/job/NY-New-York/Digital-Assets-Crypto-Blockchain-Senior-Associate_778203WD',
    applyUrl: 'https://pwc.wd3.myworkdayjobs.com/en-US/US_Experienced_Careers/job/NY-New-York/Digital-Assets-Crypto-Blockchain-Senior-Associate_778203WD',
    date: '2026-12-04',
    source: 'Workday [pwc-us]',
    location: 'NY-New York',
  },
  {
    id: 'pwc-us-778206WD',
    title: 'Digital Assets Crypto/Blockchain Manager',
    company: 'PwC',
    link: 'https://pwc.wd3.myworkdayjobs.com/en-US/US_Experienced_Careers/job/NY-New-York/Digital-Assets-Crypto-Blockchain-Manager_778206WD-1',
    applyUrl: 'https://pwc.wd3.myworkdayjobs.com/en-US/US_Experienced_Careers/job/NY-New-York/Digital-Assets-Crypto-Blockchain-Manager_778206WD-1',
    date: '2026-12-04',
    source: 'Workday [pwc-us]',
    location: 'NY-New York',
  },
  {
    id: 'pwc-us-778208WD',
    title: 'Digital Assets Crypto/Blockchain Senior Manager',
    company: 'PwC',
    link: 'https://pwc.wd3.myworkdayjobs.com/en-US/US_Experienced_Careers/job/NY-New-York/Digital-Assets-Crypto-Blockchain-Senior-Manager_778208WD',
    applyUrl: 'https://pwc.wd3.myworkdayjobs.com/en-US/US_Experienced_Careers/job/NY-New-York/Digital-Assets-Crypto-Blockchain-Senior-Manager_778208WD',
    date: '2026-12-04',
    source: 'Workday [pwc-us]',
    location: 'NY-New York',
  },
  {
    id: 'pwc-us-771522WD',
    title: 'AIT - AI/Blockchain Architect Senior Manager',
    company: 'PwC',
    link: 'https://pwc.wd3.myworkdayjobs.com/en-US/US_Experienced_Careers/job/FL-Tampa/AIT---AI-Blockchain-Architect-Senior-Manager_771522WD',
    applyUrl: 'https://pwc.wd3.myworkdayjobs.com/en-US/US_Experienced_Careers/job/FL-Tampa/AIT---AI-Blockchain-Architect-Senior-Manager_771522WD',
    date: '2026-12-01',
    source: 'Workday [pwc-us]',
    location: 'FL-Tampa',
  },
  {
    id: 'pwc-global-776983WD',
    title: 'Digital Assets External Audit Manager',
    company: 'PwC',
    link: 'https://pwc.wd3.myworkdayjobs.com/en-US/Global_Experienced_Careers/job/Toronto/Digital-Assets-External-Audit-Manager_776983WD',
    applyUrl: 'https://pwc.wd3.myworkdayjobs.com/en-US/Global_Experienced_Careers/job/Toronto/Digital-Assets-External-Audit-Manager_776983WD',
    date: '2026-12-09',
    source: 'Workday [pwc-global]',
    location: 'Toronto',
  },
  {
    id: 'pwc-global-712281WD',
    title: 'Manager – Blockchain & Digital Assets | Advisory',
    company: 'PwC',
    link: 'https://pwc.wd3.myworkdayjobs.com/en-US/Global_Experienced_Careers/job/Milan/Manager---Blockchain---Digital-Assets---Advisory_712281WD',
    applyUrl: 'https://pwc.wd3.myworkdayjobs.com/en-US/Global_Experienced_Careers/job/Milan/Manager---Blockchain---Digital-Assets---Advisory_712281WD',
    date: '2026-11-18',
    source: 'Workday [pwc-global]',
    location: 'Milan',
  },
];

function toJob(row: CuratedRow, previousById: Map<string, Job>): Job {
  const { date, verified } = normalizeIngestIsoDate(row.date);
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    link: row.link,
    applyUrl: row.applyUrl,
    date,
    ...(verified ? { dateVerified: true, dateSource: 'Workday Recruiting' } : {}),
    source: row.source,
    location: row.location,
    active: true,
    ...(previousById.get(row.id)?.slug && { slug: previousById.get(row.id)!.slug }),
  };
}

async function main() {
  const root = process.cwd();
  const cachePath = path.join(root, 'content/jobs-cache.json');
  const allJobs = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as Job[];
  const previousById = new Map(allJobs.map((j) => [String(j.id), j]));

  let filtered = stripPriorIngest(allJobs, 'PwC', (link) => link.includes('myworkdayjobs.com') || link.includes('pwc.wd3'));
  filtered = filtered.filter((j) => {
    const id = String(j.id || '');
    if (j.company === 'PwC' && (id.startsWith('pwc-') || String(j.source || '').includes('Workday [pwc'))) {
      return false;
    }
    if (j.company === 'Accenture' && (id.startsWith('accenture-') || String(j.source || '').includes('Workday [accenture]'))) {
      return false;
    }
    return true;
  });

  const added: Job[] = [];
  for (const row of CURATED) {
    if (!isConcreteJobOpening(row.title, row.link)) continue;
    added.push(toJob(row, previousById));
  }

  const merged = eligibleIngestedJobs([...filtered, ...added]);
  const legacyArchive = loadJobLegacyArchive(root);
  assignJobSlugsAndSyncLegacyArchive(
    merged,
    legacyArchive,
    loadReservedRootSlugsSync(),
    loadPublishedRootSlugsSync(),
  );
  writeJobLegacyArchive(legacyArchive, root);

  merged.sort(
    (a, b) => new Date(String(b.date || 0)).getTime() - new Date(String(a.date || 0)).getTime(),
  );

  fs.writeFileSync(cachePath, `${JSON.stringify(merged, null, 2)}\n`);

  const pwc = merged.filter((j) => j.company === 'PwC').length;
  const ac = merged.filter((j) => j.company === 'Accenture').length;
  console.log(`✓ Manual institutional curated ingest: ${added.length} rows; cache has ${pwc} PwC, ${ac} Accenture.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});