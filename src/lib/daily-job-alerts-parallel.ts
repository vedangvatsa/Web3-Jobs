/**
 * Single job selection → Resend broadcast + SES parallel list (identical bodies).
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
import { runSesJobAlertBroadcast } from '@/lib/ses-job-alerts';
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
import type { DailyBroadcastOptions, DailyBroadcastResult } from '@/lib/resend-daily';
import { publishJobAlertBatch, selectJobAlertCandidates } from '@/lib/resend-daily';

const STATE_FILE = path.join(process.cwd(), '.resend-broadcast-sent.json');
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://hashtagweb3.com';
const UTM = 'utm_source=newsletter&utm_medium=email&utm_campaign=daily-job-alerts';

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

export function commitDailyJobAlertSentIds(jobIds: string[]): void {
  const sentIds = loadSentIds();
  for (const id of jobIds) sentIds.add(id);
  fs.writeFileSync(STATE_FILE, JSON.stringify([...sentIds].slice(-3000)));
}

export type PreparedDailyJobAlerts = {
  status: 'ready';
  listings: JobAlertListing[];
  jobIds: string[];
  selected: Job[];
  subject: string;
  html: string;
  text: string;
};

export type PrepareResult =
  | PreparedDailyJobAlerts
  | { status: 'empty' }
  | { status: 'skipped'; message: string };

async function assertSafeToSendLive(resendKey: string, forceSend: boolean): Promise<void> {
  const today = utcDateKey();
  const prior = loadLastBroadcastSend();
  if (!forceSend && prior?.dateUtc === today) {
    throw new Error(
      `SKIP: daily broadcast already recorded for ${today}` + (prior.broadcastId ? ` (${prior.broadcastId})` : ''),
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
  if (primary?.id && primary.id !== canonical) saveLastBroadcastSend(primary.id);
  throw new Error(`SKIP: Resend already has an active broadcast for ${today}: ${primary.id} (${primary.status}).`);
}

export async function prepareDailyJobAlerts(
  opts: DailyBroadcastOptions & { sesOnly?: boolean } = {},
): Promise<PrepareResult> {
  const { jobLimit = 10, dryRun = false, forceSend = false, preview = false, sesOnly = false } = opts;
  const apiKey = process.env.RESEND_API_KEY;
  if (!sesOnly && !apiKey) throw new Error('Missing RESEND_API_KEY');

  if (!sesOnly && apiKey && !dryRun && !preview) {
    try {
      await assertSafeToSendLive(apiKey, forceSend);
    } catch (e: unknown) {
      const msg = String((e as Error)?.message || e);
      if (msg.startsWith('SKIP:')) {
        return { status: 'skipped', message: msg };
      }
      throw e;
    }
  }

  const allJobs: Job[] = await loadPublishedJobs();
  const sentIds = loadSentIds();
  const listings: JobAlertListing[] = [];
  const jobIds: string[] = [];
  const selected: Job[] = [];
  const pool = selectJobAlertCandidates(allJobs, sentIds, jobLimit);

  for (const job of pool) {
    if (listings.length >= jobLimit) break;
    try {
      await verifyEmployerApplication(job);
    } catch (error) {
      console.warn(`Skipped ${job.slug || job.id}: ${String(error)}`);
      continue;
    }
    listings.push({
      title: job.title,
      company: job.company,
      location: job.location || 'Remote',
      salary: job.salary,
      url: jobUrl(job),
      tags: [],
    });
    jobIds.push(String(job.id));
    selected.push(job);
  }

  if (!listings.length) {
    return { status: 'empty' };
  }

  const subject = jobAlertSubject(listings.length);
  const html = buildJobAlertHtml(listings);
  const text = buildJobAlertText(listings);

  return { status: 'ready', listings, jobIds, selected, subject, html, text };
}

export async function runResendFromPrepared(
  prepared: PreparedDailyJobAlerts,
  opts: DailyBroadcastOptions = {},
): Promise<DailyBroadcastResult> {
  const { dryRun = false, preview = false } = opts;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('Missing RESEND_API_KEY');
  const from = opts.from || resolveEmailFrom();

  const target = resolveBroadcastTarget();
  const minContacts = minSegmentContactsThreshold();
  const maxContacts = maxSegmentContactsThreshold();
  const countStopAt = Math.max(minContacts, maxContacts + 1);
  const segmentCount = await countSegmentContacts(apiKey, target.segmentId, 3000, countStopAt);
  if (segmentCount === 0) {
    throw new Error(`Resend ${target.label} has no segment members. Run sync-resend-broadcast-segment.ts.`);
  }
  if (segmentCount < minContacts) {
    throw new Error(`Segment ${target.segmentId} has only ${segmentCount} subscribed contacts (expected at least ${minContacts}).`);
  }
  if (segmentCount > maxContacts) {
    throw new Error(
      `Refusing broadcast: segment ${target.segmentId} has more than ${maxContacts} subscribed contacts (counted at least ${segmentCount}).`,
    );
  }

  const { subject, html, text, selected, jobIds, listings } = prepared;

  if (preview) {
    console.log('--- SUBJECT ---\n' + subject + '\n--- TEXT BODY ---\n' + text);
    return { status: 'preview', jobs: listings.length, subject };
  }
  if (dryRun) {
    await assertPublishableJobs(selected);
    return { status: 'dry-run', jobs: listings.length, subject };
  }

  const replyTo = process.env.JOB_ALERT_REPLY_TO?.trim() || process.env.EMAIL_REPLY_TO?.trim() || 'alex@hi.hashtagweb3.com';
  const previewText = `${listings.length} new Web3 roles - open for today's listings`;
  const resend = new Resend(apiKey);
  const sent = await publishJobAlertBatch(selected, () =>
    resend.broadcasts.create({
      segmentId: target.segmentId,
      from,
      replyTo,
      previewText,
      subject,
      html,
      text,
      name: jobAlertsBroadcastName(),
      send: true,
    }),
  );
  if (sent.error) throw new Error(`Broadcast failed: ${JSON.stringify(sent.error)}`);
  const broadcastId = (sent.data as { id?: string })?.id;
  if (broadcastId) saveLastBroadcastSend(broadcastId);
  commitDailyJobAlertSentIds(jobIds);
  return { status: 'sent', broadcastId, jobs: listings.length, subject };
}

export async function runDailyJobAlertsParallel(opts: DailyBroadcastOptions = {}) {
  const { jobLimit = 10, dryRun = false, forceSend = false, preview = false } = opts;
  console.log(`Daily job alerts (Resend + SES parallel) — ${dryRun ? 'DRY RUN' : preview ? 'PREVIEW' : 'LIVE'}, limit ${jobLimit}`);

  const prepared = await prepareDailyJobAlerts(opts);
  if (prepared.status === 'skipped') {
    console.log(prepared.message.slice(5).trim() || 'Skipped.');
    return {
      resend: { status: 'skipped' as const, message: prepared.message },
      ses: { status: 'skipped' as const, message: prepared.message },
    };
  }
  if (prepared.status === 'empty') {
    console.log('No unsent jobs in pool — nothing to send.');
    return { resend: { status: 'empty' as const }, ses: { status: 'skipped' as const, message: 'No jobs to send' } };
  }

  console.log(`Selected ${prepared.listings.length} jobs (newest unsent from 7-day pool, 0 repeats).`);
  const target = resolveBroadcastTarget();
  console.log(`Resend broadcast target: ${target.label} (${target.segmentId})`);

  const resend = await runResendFromPrepared(prepared, opts);
  let ses;
  try {
    ses = await runSesJobAlertBroadcast(
      {
        jobs: prepared.listings,
        subject: prepared.subject,
        html: prepared.html,
        text: prepared.text,
      },
      opts,
    );
  } catch (err) {
    console.error('SES parallel job alerts failed:', (err as Error)?.message || err);
    if (resend.status === 'sent') {
      console.warn('Resend broadcast already sent; fix SES and retry recipients only if needed.');
    }
    throw err;
  }

  if (resend.status === 'sent' && ses.status === 'skipped') {
    console.warn('Warning: Resend sent but SES job alerts were skipped (already sent today?).');
  }

  return { resend, ses };
}

/** Job selection + SES send only (Resend pause / missing API key does not block). */
export async function runSesOnlyDailyJobAlerts(opts: DailyBroadcastOptions = {}) {
  const { jobLimit = 10, dryRun = false, forceSend = false, preview = false } = opts;
  console.log(`Daily job alerts (SES only) — ${dryRun ? 'DRY RUN' : preview ? 'PREVIEW' : 'LIVE'}, limit ${jobLimit}`);

  const prepared = await prepareDailyJobAlerts({ ...opts, sesOnly: true });
  if (prepared.status === 'skipped') {
    console.log(prepared.message.slice(5).trim() || 'Skipped.');
    return { ses: { status: 'skipped' as const, message: prepared.message } };
  }
  if (prepared.status === 'empty') {
    console.log('No unsent jobs in pool — nothing to send.');
    return { ses: { status: 'skipped' as const, message: 'No jobs to send' } };
  }

  console.log(`Selected ${prepared.listings.length} jobs (newest unsent from 7-day pool, 0 repeats).`);
  const ses = await runSesJobAlertBroadcast(
    {
      jobs: prepared.listings,
      subject: prepared.subject,
      html: prepared.html,
      text: prepared.text,
    },
    opts,
  );
  return { ses };
}