/**
 * Web3 marketing agency careers (report 81521082): native careers pages + JazzHR + Lever.
 * Verified posting dates from JobPosting JSON-LD datePosted (30-day policy).
 */
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import type { Job } from '../../src/types';
import { jobAgeExclusionReason } from '../../src/lib/job-age-policy.mjs';
import { isConcreteJobOpening } from '../../src/lib/job-filters';
import { getJobSourceIssue } from '../../src/lib/job-source-policy';
import { normalizeSourcePostingDate } from '../../src/lib/job-source-date';
import { sanitizeJobDescriptionHtml } from '../../src/lib/sanitize-html';
import { getJobContentKey, assignJobSlugsAndSyncLegacyArchive } from '../../src/lib/job-slugs';
import { loadPublishedRootSlugsSync, loadReservedRootSlugsSync } from '../../src/lib/reserved-root-slugs';
import { eligibleIngestedJobs } from './job-ingestion-policy';
import { loadJobLegacyArchive, writeJobLegacyArchive } from './job-slug-assignment';
import {
  buildJobDescriptionAliases,
  readJobDescriptionStore,
  writeJobDescriptionStore,
} from './job-description-store';
import { postings } from './country-local-feeds';

function pageHasApplicationForm(html: string): boolean {
  const $ = load(html);
  return $('form').toArray().some((el) => {
    const form = $(el);
    return form.find('input[type="email"],input[name="email"],input#email').length > 0
      && form.find('input:not([type="hidden"]),textarea').length >= 2;
  });
}

const UA = 'Mozilla/5.0 (compatible; HashtagWeb3/1.0)';
const MARKETING_AGENCY_COMPANIES = new Set([
  'Coinbound',
  'Wachsman',
  'AP Collective',
  'Surgence Labs',
  'Lunar Strategy',
  'ICODA',
  'Serotonin',
]);

type DraftJob = Job & { descriptionHtml?: string };

type RoleReport = {
  company: string;
  title: string;
  link: string;
  date?: string;
  outcome: string;
};

async function fetchHtml(url: string): Promise<{ html: string; finalUrl: string }> {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    redirect: 'follow',
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return { html: await res.text(), finalUrl: res.url };
}

function primaryJobPosting(html: string) {
  const rows = postings(html);
  return rows.length === 1 ? rows[0] : rows.find((r) => r.title && r.datePosted) || rows[0];
}

function jobFromPosting(
  company: string,
  source: string,
  link: string,
  id: string,
  posting: ReturnType<typeof primaryJobPosting>,
  extras?: Partial<Job>,
): DraftJob | null {
  const title = posting?.title?.trim();
  if (!title || !isConcreteJobOpening(title, link) || getJobSourceIssue({ link })) return null;
  const date = normalizeSourcePostingDate(posting?.datePosted);
  if (!date) return null;
  const descriptionHtml = posting?.description;
  return {
    id,
    title,
    company,
    link,
    date,
    dateVerified: true,
    dateSource: 'JobPosting.datePosted',
    source,
    active: true,
  ...(extras || {}),
    ...(descriptionHtml ? { descriptionHtml } : {}),
  };
}

async function collectCoinbound(): Promise<DraftJob[]> {
  const { html } = await fetchHtml('https://coinbound.io/jobs/');
  const $ = load(html);
  const list: Array<{ title: string; link: string; id: string }> = [];
  $('.cb-jobs__row').each((_, row) => {
    const title = $(row).find('.cb-jobs__title').first().text().trim();
    const href = $(row).find('a').first().attr('href');
    if (!title || !href) return;
    const link = href.startsWith('http') ? href : new URL(href, 'https://coinbound.io').href;
    list.push({
      title,
      link,
      id: `coinbound-${link.replace(/\/$/, '').split('/').pop()}`,
    });
  });
  const resolved: DraftJob[] = [];
  for (const draft of list) {
    if (!isConcreteJobOpening(draft.title, draft.link)) continue;
    const { html: detailHtml } = await fetchHtml(draft.link);
    const posting = primaryJobPosting(detailHtml);
    const job = jobFromPosting(
      'Coinbound',
      'Coinbound Careers [coinbound]',
      draft.link,
      draft.id,
      posting,
    );
    if (job && pageHasApplicationForm(detailHtml)) resolved.push(job);
  }
  return resolved;
}

async function collectWachsman(): Promise<DraftJob[]> {
  const { html } = await fetchHtml('https://wachsman.applytojob.com/apply/');
  const $ = load(html);
  const links = new Map<string, string>();
  $('a[href*="/apply/"]').each((_, a) => {
    const href = $(a).attr('href') || '';
    const title = $(a).text().replace(/\s+/g, ' ').trim();
    if (!title || !/\/apply\/[A-Za-z0-9]{6,}/.test(href)) return;
    const link = href.startsWith('http') ? href : new URL(href, 'https://wachsman.applytojob.com').href;
    links.set(link, title);
  });
  const out: DraftJob[] = [];
  for (const [link, listTitle] of links) {
    const { html: detailHtml, finalUrl } = await fetchHtml(link);
    const posting = primaryJobPosting(detailHtml);
    const id = `wachsman-${link.split('/').slice(-2, -1)[0] || link.split('/').pop()}`;
    const job = jobFromPosting(
      'Wachsman',
      'JazzHR: Wachsman [wachsman]',
      finalUrl,
      id,
      posting,
      { title: posting?.title?.trim() || listTitle },
    );
    if (job && pageHasApplicationForm(detailHtml)) out.push(job);
  }
  return out;
}

async function collectSurgence(): Promise<DraftJob[]> {
  const paths = ['marketing-coordinator', 'business-developer'];
  const out: DraftJob[] = [];
  for (const slug of paths) {
    const link = `https://surgence.io/careers/${slug}`;
    const { html, finalUrl } = await fetchHtml(link);
    const posting = primaryJobPosting(html);
    const job = jobFromPosting(
      'Surgence Labs',
      'Surgence Careers [surgence]',
      finalUrl,
      `surgence-${slug}`,
      posting,
      { location: 'Remote' },
    );
    if (job && pageHasApplicationForm(html)) out.push(job);
  }
  return out;
}

async function collectSerotoninLever(): Promise<DraftJob[]> {
  const res = await fetch('https://api.lever.co/v0/postings/serotonin?mode=json', {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Lever serotonin HTTP ${res.status}`);
  const rows = (await res.json()) as Array<{ id: string; text: string; hostedUrl: string }>;
  const out: DraftJob[] = [];
  for (const row of rows) {
    const link = row.hostedUrl;
    const title = row.text?.trim();
    if (!title || !isConcreteJobOpening(title, link)) continue;
    const { html, finalUrl } = await fetchHtml(link);
    const posting = primaryJobPosting(html);
    const job = jobFromPosting(
      'Serotonin',
      'Lever: Serotonin [serotonin]',
      finalUrl,
      row.id,
      posting,
      { title: posting?.title?.trim() || title },
    );
    if (job) out.push(job);
  }
  return out;
}

async function collectIcoda(): Promise<DraftJob[]> {
  const { html } = await fetchHtml('https://icoda.io/careers/');
  const slugs = [...new Set(
    [...html.matchAll(/https:\/\/icoda\.io\/careers\/([a-z0-9-]+)\//g)].map((m) => m[1]),
  )];
  const out: DraftJob[] = [];
  for (const slug of slugs) {
    const link = `https://icoda.io/careers/${slug}/`;
    const { html: page, finalUrl } = await fetchHtml(link);
    const $ = load(page);
    const title = $('h1').first().text().replace(/\s+Position at ICODA\s*$/i, '').trim()
      || slug.replace(/-/g, ' ');
    if (!isConcreteJobOpening(title, finalUrl)) continue;
    const posting = primaryJobPosting(page);
    const job = jobFromPosting(
      'ICODA',
      'ICODA Careers [icoda]',
      finalUrl,
      `icoda-${slug}`,
      posting,
      { title: posting?.title?.trim() || title },
    );
    if (job && $('form').length > 0) out.push(job);
  }
  return out;
}

/** AP Collective + Lunar list roles on one page without JSON-LD dates; keep wired for future dates. */
async function collectStaticCareersPageRoles(
  company: string,
  boardKey: string,
  careersUrl: string,
  roles: Array<{ id: string; title: string; location?: string; hash: string }>,
): Promise<DraftJob[]> {
  const { html, finalUrl } = await fetchHtml(careersUrl);
  if (!pageHasApplicationForm(html)) return [];
  const posting = primaryJobPosting(html);
  const sharedDate = normalizeSourcePostingDate(posting?.datePosted);
  const careersBase = finalUrl.replace(/#.*$/, '').replace(/\/?$/, '');
  return roles
    .map((r) => ({
      ...r,
      link: `${careersBase}#${r.hash}`,
    }))
    .filter((r) => isConcreteJobOpening(r.title, r.link))
    .map((r) => ({
      id: r.id,
      title: r.title,
      company,
      link: r.link,
      date: sharedDate,
      dateVerified: Boolean(sharedDate),
      ...(sharedDate ? { dateSource: 'JobPosting.datePosted' as const } : {}),
      source: `${company} Careers [${boardKey}]`,
      location: r.location,
      active: true,
    }));
}

export async function ingestWeb3MarketingAgencies(root = process.cwd()): Promise<{
  added: Job[];
  reports: RoleReport[];
}> {
  const cachePath = path.join(root, 'content/jobs-cache.json');
  const allJobs = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as Job[];
  const previousById = new Map(allJobs.map((j) => [String(j.id), j]));
  const filtered = allJobs.filter((job) => !MARKETING_AGENCY_COMPANIES.has(job.company));

  const drafts: DraftJob[] = [
    ...(await collectCoinbound()),
    ...(await collectWachsman()),
    ...(await collectSurgence()),
    ...(await collectSerotoninLever()),
    ...(await collectIcoda()),
    ...(await collectStaticCareersPageRoles('AP Collective', 'apcollective', 'https://www.apcollective.io/careers', [
      {
        id: 'apcollective-affiliate-crypto-perps',
        title: 'Affiliate Manager - Crypto Perps Trading',
        location: 'Remote (global)',
        hash: 'affiliate-manager-crypto-perps-trading',
      },
      {
        id: 'apcollective-affiliate-sports-betting',
        title: 'Affiliate Manager - Sports Betting',
        location: 'Remote (global)',
        hash: 'affiliate-manager-sports-betting',
      },
    ])),
  ];

  const store = readJobDescriptionStore();
  const descriptions = { ...store.descriptions };
  const reports: RoleReport[] = [];
  const candidates: Job[] = [];

  for (const draft of drafts) {
    const reason = jobAgeExclusionReason(draft) || (getJobSourceIssue(draft) ? 'source-issue' : null);
    if (reason) {
      reports.push({
        company: draft.company,
        title: draft.title,
        link: draft.link,
        date: draft.date,
        outcome: reason,
      });
      continue;
    }
    const job: Job = {
      ...draft,
      ...(previousById.get(String(draft.id))?.slug && { slug: previousById.get(String(draft.id))!.slug }),
    };
    delete (job as DraftJob).descriptionHtml;
    if (draft.descriptionHtml) {
      const clean = sanitizeJobDescriptionHtml(draft.descriptionHtml, job.company, job.title);
      if (clean) descriptions[getJobContentKey(job)] = clean;
    }
    candidates.push(job);
    reports.push({
      company: job.company,
      title: job.title,
      link: job.link,
      date: job.date,
      outcome: 'candidate',
    });
  }

  const merged = eligibleIngestedJobs([...filtered, ...candidates], root);
  const legacyArchive = loadJobLegacyArchive();
  assignJobSlugsAndSyncLegacyArchive(merged, legacyArchive, loadReservedRootSlugsSync(), loadPublishedRootSlugsSync());
  writeJobLegacyArchive(legacyArchive);

  const added = merged.filter((j) => MARKETING_AGENCY_COMPANIES.has(j.company));
  fs.writeFileSync(cachePath, `${JSON.stringify(merged, null, 2)}\n`);
  writeJobDescriptionStore({
    descriptions,
    aliases: { ...store.aliases, ...buildJobDescriptionAliases(merged, descriptions) },
  });

  const importReport = {
    checkedAt: new Date().toISOString(),
    before: allJobs.length,
    after: merged.length,
    added: added.map((j) => ({ id: j.id, title: j.title, company: j.company, link: j.link, date: j.date, slug: j.slug })),
    reports,
    countsByCompany: Object.fromEntries(
      [...MARKETING_AGENCY_COMPANIES].map((co) => [co, added.filter((j) => j.company === co).length]),
    ),
  };
  fs.mkdirSync(path.join(root, 'content/sources'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'content/sources/web3-marketing-agencies-import.json'),
    `${JSON.stringify(importReport, null, 2)}\n`,
  );

  return { added, reports };
}