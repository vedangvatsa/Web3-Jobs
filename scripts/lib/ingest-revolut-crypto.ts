/**
 * Revolut (Crypto)-titled roles from revolut.com/careers (custom CMS, not Greenhouse).
 * Playwright is required: plain fetch gets HTTP 403 from Revolut edge.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Page } from 'playwright';
import type { Job } from '../../src/types';
import { getJobIdentity, assignJobSlugsAndSyncLegacyArchive } from '../../src/lib/job-slugs';
import { loadPublishedRootSlugsSync, loadReservedRootSlugsSync } from '../../src/lib/reserved-root-slugs';
import { loadJobLegacyArchive, writeJobLegacyArchive } from './job-slug-assignment';
import { eligibleIngestedJobs, readJobDateHistory, writeJobDateHistory } from './job-ingestion-policy';
import { isConcreteJobOpening } from '../../src/lib/job-filters';
import {
  buildJobDescriptionAliases,
  readJobDescriptionStore,
  writeJobDescriptionStore,
} from './job-description-store';

const COMPANY = 'Revolut';
const SOURCE = 'Revolut Careers [revolut]';
const CAREERS_URL = 'https://www.revolut.com/careers/';
const LISTING_DATE_SOURCE = 'Revolut Careers open listing';
const PLAYWRIGHT_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

type RevolutPosition = {
  id: string;
  text: string;
  locations?: { name: string; type: string; country: string }[];
  team?: string;
};

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/&/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function revolutPositionUrl(title: string, id: string): string {
  return `https://www.revolut.com/careers/position/${slugifyTitle(title)}-${id}/`;
}

function formatLocations(locations: RevolutPosition['locations']): string {
  if (!locations?.length) return 'Remote / Hybrid';
  const offices = locations.filter((l) => l.type === 'office').map((l) => l.name);
  const remote = locations.filter((l) => l.type === 'remote').map((l) => l.name);
  const parts: string[] = [];
  if (offices.length) parts.push(offices.join(', '));
  if (remote.length) parts.push(`Remote: ${remote.join(', ')}`);
  return parts.join(' · ') || 'Remote / Hybrid';
}

function isCryptoRole(title: string): boolean {
  return /\(Crypto\)/i.test(title) || /\bcrypto\b/i.test(title);
}

function parsePositionsFromNextData(html: string): RevolutPosition[] {
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!match) throw new Error('Revolut careers: missing __NEXT_DATA__');
  const data = JSON.parse(match[1]) as {
    props?: { pageProps?: { positions?: RevolutPosition[] } };
  };
  return data.props?.pageProps?.positions ?? [];
}

function listingDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function markOpenOnCareersSite(job: Job, history: ReturnType<typeof readJobDateHistory>): void {
  const date = listingDate();
  const record = { date, dateVerified: true as const, dateSource: LISTING_DATE_SOURCE };
  history[getJobIdentity(job)] = record;
  if (job.link) history[job.link] = record;
}

async function dismissCookieBanner(page: Page): Promise<void> {
  try {
    await page.getByRole('button', { name: /accept all/i }).click({ timeout: 8_000 });
  } catch {
    /* optional */
  }
}

export async function ingestRevolutCryptoJobs(root = process.cwd()): Promise<number> {
  const cachePath = path.join(root, 'content/jobs-cache.json');
  const allJobs = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as Job[];
  const previousRevolut = allJobs.filter(
    (j) => j.company === COMPANY && String(j.source || '').includes('[revolut]'),
  );
  const previousById = new Map(previousRevolut.map((j) => [String(j.id), j]));
  const withoutRevolut = allJobs.filter(
    (j) => !(j.company === COMPANY && String(j.source || '').includes('[revolut]')),
  );

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ locale: 'en-GB', userAgent: PLAYWRIGHT_UA });
  await page.goto(CAREERS_URL, { waitUntil: 'load', timeout: 120_000 });
  await dismissCookieBanner(page);
  await page.waitForSelector('script#__NEXT_DATA__', { state: 'attached', timeout: 90_000 });
  const positions = parsePositionsFromNextData(await page.content()).filter((p) =>
    isCryptoRole(p.text || ''),
  );
  await browser.close();
  console.log(`Revolut careers: ${positions.length} crypto-titled open positions`);

  const store = readJobDescriptionStore(root);
  const history = readJobDateHistory(root);
  const ingested: Job[] = [];

  for (const summary of positions) {
    const title = summary.text;
    const link = revolutPositionUrl(title, summary.id);
    if (!title || !isConcreteJobOpening(title, link)) continue;

    const job: Job = {
      id: summary.id,
      title,
      company: COMPANY,
      link,
      applyUrl: `https://www.revolut.com/careers/apply/${summary.id}/`,
      date: listingDate(),
      dateVerified: true,
      dateSource: LISTING_DATE_SOURCE,
      source: SOURCE,
      location: formatLocations(summary.locations),
      department: summary.team || 'Crypto',
      active: true,
      ...(previousById.get(summary.id)?.slug && { slug: previousById.get(summary.id)!.slug }),
    };

    markOpenOnCareersSite(job, history);
    ingested.push(job);
  }

  writeJobDateHistory(history, root);

  const merged = eligibleIngestedJobs([...withoutRevolut, ...ingested], root);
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
  writeJobDescriptionStore(
    {
      descriptions: store.descriptions,
      aliases: { ...store.aliases, ...buildJobDescriptionAliases(merged, store.descriptions) },
    },
    root,
  );

  const count = merged.filter((j) => j.company === COMPANY && String(j.source || '').includes('[revolut]')).length;
  console.log(`✓ Revolut crypto ingest: ${ingested.length} from careers site; ${count} eligible in cache.`);
  return count;
}