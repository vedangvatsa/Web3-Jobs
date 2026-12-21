/**
 * resend-daily.ts — shared daily job-alerts broadcast logic.
 *
 * Used by scripts/send-resend-broadcast.ts (GitHub Action:
 * .github/workflows/daily-job-alerts.yml). Callers are thin wrappers.
 *
 * Throws on failure (callers map to exit codes). Never exits.
 */

import fs from 'fs';
import path from 'path';
import { Resend } from 'resend';
import { getJobPublicUrl } from '@/lib/job-slugs';
import type { Job } from '@/types';
import {
  buildJobAlertHtml,
  buildJobAlertText,
  jobAlertSubject,
  type JobAlertListing,
} from '@/lib/job-alert-email';
import { resolveEmailFrom } from '@/lib/email-from';
import { isJobAgeEligible } from './job-age-policy.mjs';
import { GREENHOUSE_BOARD_FETCH_DATE_SOURCE } from './job-source-date';
import { isWorldwideRemoteJob } from '@/lib/job-location';
import { assertPublishableJobs, loadPublishedJobs, verifyEmployerApplication } from '../../scripts/lib/job-publish-guard.mjs';
import {
  countSegmentContacts,
  findActiveJobAlertsBroadcasts,
  jobAlertsBroadcastName,
  loadLastBroadcastSend,
  maxSegmentContactsThreshold,
  minSegmentContactsThreshold,
  resolveBroadcastTarget,
  saveLastBroadcastSend,
  utcDateKey,
} from '../../scripts/resend-broadcast-guards';

type JobListing = JobAlertListing;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://hashtagweb3.com';
const UTM = 'utm_source=newsletter&utm_medium=email&utm_campaign=daily-job-alerts';
// process.cwd() is the repo root both for tsx scripts and the App Hosting
// runtime. (On App Hosting the filesystem is ephemeral per instance: the
// sent-ids file is best-effort dedup there, while the per-day send lock
// additionally checks Resend server-side, so double-sends stay impossible.)
const STATE_FILE = path.join(process.cwd(), '.resend-broadcast-sent.json');

function jobUrl(job: Job): string {
  return `${getJobPublicUrl(job, siteUrl)}?${UTM}`;
}

function loadSentIds(): Set<string> {
  try {
    const arr = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveSentIds(set: Set<string>) {
  fs.writeFileSync(STATE_FILE, JSON.stringify([...set].slice(-3000)));
}

export const buildHtml = buildJobAlertHtml;
export const buildText = buildJobAlertText;
const FONT_STACK = "'Inter', Roboto, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

export interface DailyBroadcastOptions {
  jobLimit?: number;
  dryRun?: boolean;
  forceSend?: boolean;
  preview?: boolean;
  from?: string;
}

export interface DailyBroadcastResult {
  status: 'sent' | 'dry-run' | 'preview' | 'skipped' | 'empty';
  broadcastId?: string;
  jobs?: number;
  subject?: string;
  message?: string;
  /** Bodies actually cleared for delivery. Later employer failures are omitted. */
  delivery?: { jobs: JobListing[]; subject: string; html: string; text: string };
}

export function jobAlertSentKeys(job: { id?: string; slug?: string }): string[] {
  const keys: string[] = [];
  const id = job.id == null ? '' : String(job.id).trim();
  const slug = typeof job.slug === 'string' ? job.slug.trim() : '';
  if (id) keys.push(id);
  if (slug) keys.push(`slug:${slug}`);
  return keys;
}

export function wasJobAlertSent(job: { id?: string; slug?: string }, sentIds: Set<string>): boolean {
  return jobAlertSentKeys(job).some((key) => sentIds.has(key));
}

export function selectJobAlertCandidates(allJobs: Job[], sentIds: Set<string>, limit: number, now = Date.now()): Job[] {
  const counts = new Map<string, number>();
  const seenCompanyTitles = new Set<string>();
  return allJobs.filter(job => isJobAgeEligible(job, now)
    && job.dateSource !== GREENHOUSE_BOARD_FETCH_DATE_SOURCE
    && Date.parse(job.date) >= now - 7 * 86400000 && !wasJobAlertSent(job, sentIds))
    .sort((a, b) => {
      const tier = Number(isWorldwideRemoteJob(b)) - Number(isWorldwideRemoteJob(a));
      if (tier !== 0) return tier;
      return Date.parse(b.date) - Date.parse(a.date);
    })
    .filter(job => {
      const key = job.company.toLowerCase();
      const titleKey = `${key}:::${job.title.trim().toLowerCase().replace(/\s+/g, ' ')}`;
      if (seenCompanyTitles.has(titleKey)) return false;
      const count = counts.get(key) || 0;
      if (count >= 2) return false;
      seenCompanyTitles.add(titleKey);
      counts.set(key, count + 1);
      return true;
    }).slice(0, Math.min(20, Math.max(1, limit)));
}

export function composeJobAlertDelivery(jobs: Job[]): { jobs: JobListing[]; subject: string; html: string; text: string } {
  const listings = jobs.map((job) => ({
    title: job.title,
    company: job.company,
    location: job.location || 'Remote',
    salary: job.salary,
    url: jobUrl(job),
    tags: [] as string[],
  }));
  const subject = jobAlertSubject(listings.length);
  return { jobs: listings, subject, html: buildHtml(listings), text: buildText(listings) };
}

function isEmployerApplicationError(error: unknown): boolean {
  return String((error as Error)?.message || error).startsWith('Employer application ');
}

/**
 * Final employer recheck. A closed, blocked, or unreachable apply URL is dropped.
 * Catalog, age, and identity failures still abort the batch.
 */
export async function publishJobAlertBatch<T>(
  jobs: Job[],
  send: (verified: Job[]) => Promise<T>,
  options = {},
): Promise<T> {
  const verified: Job[] = [];
  for (const job of jobs) {
    try {
      await assertPublishableJobs([job], options);
      verified.push(job);
    } catch (error) {
      if (!isEmployerApplicationError(error)) throw error;
      console.warn(`Skipped ${job.slug || job.id}: ${String(error)}`);
    }
  }
  if (!verified.length) {
    throw new Error('SKIP: no publishable jobs left after employer verification');
  }
  if (verified.length !== jobs.length) {
    console.warn(`Continuing digest with ${verified.length} of ${jobs.length} jobs after employer verification failures.`);
  }
  return send(verified);
}

async function assertSafeToSendLive(resendKey: string, forceSend: boolean): Promise<void> {
  const today = utcDateKey();
  const prior = loadLastBroadcastSend();
  if (!forceSend && prior?.dateUtc === today) {
    throw new Error(
      `SKIP: daily broadcast already recorded for ${today}` +
        (prior.broadcastId ? ` (${prior.broadcastId})` : ''),
    );
  }

  const active = await findActiveJobAlertsBroadcasts(resendKey, today);
  if (!active.length) return;

  if (forceSend) {
    console.warn(`Warning: ${active.length} active job-alerts broadcast(s) for ${today} already exist in Resend.`);
    return;
  }

  const canonical = prior?.broadcastId;
  const primary = active.find((r) => r.id === canonical) ?? active[0];
  if (primary?.id && primary.id !== canonical) {
    saveLastBroadcastSend(primary.id);
  }
  throw new Error(
    `SKIP: Resend already has an active broadcast for ${today}: ${primary.id} (${primary.status}).`,
  );
}

export async function runDailyBroadcast(opts: DailyBroadcastOptions = {}): Promise<DailyBroadcastResult> {
  const { jobLimit = 10, dryRun = false, forceSend = false, preview = false } = opts;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('Missing RESEND_API_KEY');
  const from = opts.from || resolveEmailFrom();

  console.log(`Job broadcast (Resend) — ${dryRun ? 'DRY RUN' : 'LIVE'}, 7-day pool, limit ${jobLimit}`);

  if (!dryRun && !preview) {
    try {
      await assertSafeToSendLive(apiKey, forceSend);
    } catch (e: any) {
      if (String(e?.message || '').startsWith('SKIP:')) {
        console.log(String(e.message).slice(5).trim() || 'Skipped.');
        return { status: 'skipped', message: String(e.message) };
      }
      throw e;
    }
  }

  const allJobs: Job[] = await loadPublishedJobs();
  const sentIds = loadSentIds();
  const jobs: JobListing[] = [];
  const selected: Job[] = [];
  const pool = selectJobAlertCandidates(allJobs, sentIds, jobLimit);

  for (const job of pool) {
    if (jobs.length >= jobLimit) break;
    try { await verifyEmployerApplication(job); }
    catch (error) { console.warn(`Skipped ${job.slug || job.id}: ${String(error)}`); continue; }
    const company = job.company;
    jobs.push({
      title: job.title,
      company,
      location: job.location || 'Remote',
      salary: job.salary,
      url: jobUrl(job as Job),
      tags: [],
    });
    selected.push(job);
  }

  if (!jobs.length) {
    console.log('No unsent jobs in pool — nothing to send.');
    return { status: 'empty' };
  }
  console.log(`Selected ${jobs.length} jobs (newest unsent from 7-day pool, 0 repeats).`);

  const resend = new Resend(apiKey);
  const target = resolveBroadcastTarget();
  console.log(`Broadcast target: ${target.label} (${target.segmentId})`);

  const minContacts = minSegmentContactsThreshold();
  const maxContacts = maxSegmentContactsThreshold();
  const countStopAt = Math.max(minContacts, maxContacts + 1);
  let segmentCount: number;
  try {
    segmentCount = await countSegmentContacts(apiKey, target.segmentId, 3000, countStopAt);
  } catch (err) {
    throw new Error(`Could not verify Resend contacts: ${err}`);
  }
  console.log(
    `Segment subscribers (subscribed): ${segmentCount.toLocaleString()} (min ${minContacts.toLocaleString()}, max ${maxContacts.toLocaleString()})`,
  );
  if (segmentCount === 0) {
    throw new Error(`Resend ${target.label} has no segment members. Run sync-resend-broadcast-segment.ts.`);
  }
  if (segmentCount < minContacts) {
    throw new Error(
      `Segment ${target.segmentId} has only ${segmentCount} subscribed contacts (expected at least ${minContacts}).`,
    );
  }
  if (segmentCount > maxContacts) {
    throw new Error(
      `Refusing broadcast: segment ${target.segmentId} has more than ${maxContacts} subscribed contacts (counted at least ${segmentCount}). Trim the segment or raise RESEND_MAX_SEGMENT_CONTACTS only after upgrading the Resend plan.`,
    );
  }

  const subject = jobAlertSubject(jobs.length);
  const html = buildHtml(jobs);
  const text = buildText(jobs);

  if (preview) {
    console.log('--- SUBJECT ---\n' + subject + '\n--- TEXT BODY ---\n' + text);
    return { status: 'preview', jobs: jobs.length, subject };
  }

  const replyTo = process.env.JOB_ALERT_REPLY_TO?.trim() || process.env.EMAIL_REPLY_TO?.trim() || 'alex@hi.hashtagweb3.com';
  try {
    return await publishJobAlertBatch(selected, async (verified) => {
      const delivery = composeJobAlertDelivery(verified);
      if (dryRun) {
        console.log(`Dry run OK: ${delivery.jobs.length} jobs, subject ready, ${target.label} reachable.`);
        return { status: 'dry-run' as const, jobs: delivery.jobs.length, subject: delivery.subject, delivery };
      }
      const previewText = `${delivery.jobs.length} new Web3 roles - open for today's listings`;
      const sent = await resend.broadcasts.create({
        segmentId: target.segmentId,
        from,
        replyTo,
        previewText,
        subject: delivery.subject,
        html: delivery.html,
        text: delivery.text,
        name: jobAlertsBroadcastName(),
        send: true,
      });
      if (sent.error) {
        const detail = JSON.stringify(sent.error);
        const lower = detail.toLowerCase();
        const accountCap =
          lower.includes('403') ||
          (lower.includes('contact') &&
            (lower.includes('limit') || lower.includes('quota') || lower.includes('plan')));
        if (accountCap) {
          console.error(
            'Resend may have rejected this broadcast because the Marketing account is over the Free-plan contact cap (~1,000 total audience contacts). ' +
              'Code still targets segment Daily1000 only; trim account contacts (scripts/resend-audience-trim.mjs) or upgrade the plan, then retry.',
          );
        }
        throw new Error(`Broadcast failed: ${detail}`);
      }
      const broadcastId = (sent.data as { id?: string })?.id;
      console.log(`Broadcast sent: ${broadcastId} (${delivery.jobs.length} jobs).`);
      if (broadcastId) saveLastBroadcastSend(broadcastId);
      for (const key of verified.flatMap((job) => jobAlertSentKeys(job))) sentIds.add(key);
      saveSentIds(sentIds);
      return { status: 'sent' as const, broadcastId, jobs: delivery.jobs.length, subject: delivery.subject, delivery };
    });
  } catch (error) {
    const message = String((error as Error)?.message || error);
    if (message.startsWith('SKIP:')) {
      console.log(message.slice(5).trim() || 'Skipped.');
      return { status: 'empty', message };
    }
    throw error;
  }
}

export { FONT_STACK };
