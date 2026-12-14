import { parseJobPostingDate } from './job-age-policy.mjs';
import { getJobIdentity } from './job-slugs';
import type { Job, JobPostingDateEvidence } from '../types';

export type JobDateHistory = Record<string, { date: string; dateVerified: boolean; dateSource?: string; dateEvidence?: JobPostingDateEvidence }>;
export const BREEZY_ORIGINAL_DATE_SOURCE = 'Breezy.JobPosting.datePosted';
/** Fetch day written by scripts/ingest-greenhouse-board.ts. Not a Greenhouse first_published time. */
export const GREENHOUSE_BOARD_FETCH_DATE_SOURCE = 'Greenhouse board open listing';
const NON_POSTING_DATE_SOURCE = /updated|fetched|ingest|discovery|discovered/i;

export function requiresPrimaryJobDate(job: Pick<Job, 'id' | 'title' | 'company' | 'link'> & Partial<Pick<Job, 'source'>>): boolean {
  return getJobIdentity(job).startsWith('breezy:') || /^breezy(?::|$)/i.test(job.source || '');
}

export function hasRequiredJobDateProvenance(job: Job): boolean {
  if (!requiresPrimaryJobDate(job)) return true;
  const evidence = job.dateEvidence;
  const identity = getJobIdentity(job);
  return identity.startsWith('breezy:') && job.dateVerified === true && job.dateSource === BREEZY_ORIGINAL_DATE_SOURCE
    && evidence?.provider === 'breezy' && /^[a-f0-9]{64}$/.test(evidence.bodySha256)
    && Number.isFinite(parseJobPostingDate(evidence.checkedAt))
    && Number.isFinite(parseJobPostingDate(evidence.datePosted))
    && parseJobPostingDate(evidence.datePosted) === parseJobPostingDate(job.date)
    && getJobIdentity({ ...job, link: evidence.url }) === identity;
}

export function normalizeSourcePostingDate(value: unknown): string {
  if (typeof value !== 'string') return '';
  const utc = value.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) UTC$/);
  const date = utc ? `${utc[1]}T${utc[2]}Z` : value;
  return Number.isFinite(parseJobPostingDate(date)) ? date : '';
}

/** Posting fields for a Greenhouse board job. Never substitutes the fetch day. */
export function greenhouseBoardPostingDate(firstPublished: unknown): Pick<Job, 'date' | 'dateVerified' | 'dateSource'> {
  const date = normalizeSourcePostingDate(firstPublished);
  if (!date) return { date: '', dateVerified: false };
  return { date, dateVerified: true, dateSource: 'Greenhouse.first_published' };
}

/**
 * Keep the earliest verified listing date. A later ingest must not move the same
 * role forward to "today" so it stays in the 7-day job-alert pool.
 */
export function freezeFirstSeenListingDate<T extends Job>(
  job: T,
  earlier: Array<Pick<Job, 'date' | 'dateVerified' | 'dateSource'> | undefined>,
  history: JobDateHistory,
  source: string,
  now = new Date(),
): T {
  const key = getJobIdentity(job);
  let best: { date: string; dateSource?: string; time: number } | null = null;
  for (const record of [...earlier, history[key]]) {
    if (!record?.date || record.dateVerified === false) continue;
    const time = parseJobPostingDate(record.date);
    if (!Number.isFinite(time)) continue;
    if (!best || time < best.time) best = { date: record.date, dateSource: record.dateSource, time };
  }
  const date = best?.date ?? now.toISOString().slice(0, 10);
  const dateSource = best?.dateSource || source;
  const current = parseJobPostingDate(history[key]?.date);
  if (!history[key] || !Number.isFinite(current) || (best != null && best.time <= current)) {
    history[key] = { date, dateVerified: true, dateSource };
  }
  return { ...job, date, dateVerified: true, dateSource };
}

/** Keep the earliest known posting date when an ATS republishes the same identity. */
export function preserveOriginalJobDate<T extends Job>(job: T, history: JobDateHistory): T {
  job = { ...job, date: normalizeSourcePostingDate(job.date), ...(NON_POSTING_DATE_SOURCE.test(job.dateSource || '') && { dateVerified: false }) };
  // A Breezy API date or an unsuccessful primary-page read cannot recover through old inferred history.
  if (!hasRequiredJobDateProvenance(job)) return { ...job, dateVerified: false };
  const key = getJobIdentity(job);
  const previous = history[key];
  const incomingTime = parseJobPostingDate(job.date);
  const previousTime = parseJobPostingDate(previous?.date);
  const incomingVerified = job.dateVerified !== false && Number.isFinite(incomingTime);
  const incomingIsFetchDay = job.dateSource === GREENHOUSE_BOARD_FETCH_DATE_SOURCE;
  if (incomingIsFetchDay && previous?.date && Number.isFinite(previousTime) && (!Number.isFinite(incomingTime) || previousTime <= incomingTime)) {
    return { ...job, date: previous.date, dateVerified: previous.dateVerified !== false, dateSource: previous.dateSource };
  }
  const previousIsFetchDay = previous?.dateSource === GREENHOUSE_BOARD_FETCH_DATE_SOURCE;
  if (!previousIsFetchDay && previous?.dateVerified && hasRequiredJobDateProvenance({ ...job, ...previous, dateSource: previous.dateSource, dateEvidence: previous.dateEvidence }) && !NON_POSTING_DATE_SOURCE.test(previous.dateSource || '') && Number.isFinite(previousTime) && (!incomingVerified || previousTime <= incomingTime)) {
    return { ...job, ...previous };
  }
  if (incomingVerified && !incomingIsFetchDay) history[key] = { date: job.date, dateVerified: true, ...(job.dateSource && { dateSource: job.dateSource }), ...(job.dateEvidence && { dateEvidence: job.dateEvidence }) };
  return job;
}
