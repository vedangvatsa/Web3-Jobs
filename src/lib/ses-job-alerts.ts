/**
 * Daily job alerts via AWS SES — same HTML/text as Resend, separate recipient list.
 */

import { createUnsubscribeUrl } from '@/lib/email-unsubscribe';
import {
  buildJobAlertHtml,
  buildJobAlertText,
  jobAlertSubject,
  personalizeJobAlertBodies,
  type JobAlertListing,
} from '@/lib/job-alert-email';
import { sendSesEmail } from '@/lib/ses-send';
import {
  loadLastSesJobAlertSend,
  loadSesJobAlertsRecipients,
  saveLastSesJobAlertSend,
  sesJobAlertsListConfigured,
} from '../../scripts/lib/ses-job-alerts-guards';
import { syncSesAccountSuppressionsToLocalFile } from '@/lib/ses-account-suppression';
import { utcDateKey } from '../../scripts/resend-broadcast-guards';

export type SesJobAlertPrepared = {
  jobs: JobAlertListing[];
  subject: string;
  html: string;
  text: string;
};

export type SesJobAlertBroadcastOptions = {
  dryRun?: boolean;
  forceSend?: boolean;
  preview?: boolean;
};

export type SesJobAlertBroadcastResult = {
  status: 'sent' | 'dry-run' | 'preview' | 'skipped' | 'not-configured';
  recipients?: number;
  sent?: number;
  message?: string;
};

function assertSafeToSendSes(forceSend: boolean): void {
  const today = utcDateKey();
  const prior = loadLastSesJobAlertSend();
  if (!forceSend && prior?.dateUtc === today) {
    throw new Error(`SKIP: SES job alerts already recorded for ${today}`);
  }
}

export async function runSesJobAlertBroadcast(
  prepared: SesJobAlertPrepared,
  opts: SesJobAlertBroadcastOptions = {},
): Promise<SesJobAlertBroadcastResult> {
  const { dryRun = false, forceSend = false, preview = false } = opts;

  if (!prepared.jobs.length) {
    return { status: 'skipped', message: 'No job alert content' };
  }

  if (!sesJobAlertsListConfigured()) {
    console.log('SES job alerts: no recipient list (SES_JOB_ALERTS_RECIPIENTS or config/ses-job-alerts-recipients.txt) — skipped.');
    return { status: 'not-configured' };
  }

  if (process.env.SES_JOB_ALERTS_SYNC_ACCOUNT_SUPPRESSIONS !== 'false') {
    try {
      const merged = await syncSesAccountSuppressionsToLocalFile();
      if (merged > 0) {
        console.log(`SES job alerts: merged ${merged} account suppression(s) before send.`);
      }
    } catch (err) {
      console.warn(
        'SES job alerts: could not sync account suppression list:',
        (err as Error)?.message || err,
      );
    }
  }

  const recipients = loadSesJobAlertsRecipients();
  console.log(`Job broadcast (SES parallel) — ${dryRun ? 'DRY RUN' : preview ? 'PREVIEW' : 'LIVE'}, ${recipients.length} recipient(s)`);

  if (!dryRun && !preview) {
    try {
      assertSafeToSendSes(forceSend);
    } catch (e: unknown) {
      const msg = String((e as Error)?.message || e);
      if (msg.startsWith('SKIP:')) {
        console.log(msg.slice(5).trim() || 'Skipped.');
        return { status: 'skipped', message: msg };
      }
      throw e;
    }
  }

  const { subject, html, text } = prepared;

  if (preview) {
    const sample = recipients[0];
    let unsub = '(unsubscribe-url)';
    try {
      unsub = createUnsubscribeUrl(sample);
    } catch {
      /* secret may be unset locally */
    }
    const bodies = personalizeJobAlertBodies(html, text, unsub);
    console.log('--- SES SUBJECT ---\n' + subject + '\n--- SES TEXT (sample) ---\n' + bodies.text);
    return { status: 'preview', recipients: recipients.length };
  }

  if (dryRun) {
    console.log(`Dry run OK: would send to ${recipients.length} SES recipient(s), subject "${subject}".`);
    return { status: 'dry-run', recipients: recipients.length };
  }

  let sent = 0;
  for (const email of recipients) {
    const unsub = createUnsubscribeUrl(email);
    const bodies = personalizeJobAlertBodies(html, text, unsub);
    await sendSesEmail({
      to: email,
      subject,
      html: bodies.html,
      text: bodies.text,
      listUnsubscribeUrl: unsub,
    });
    sent += 1;
  }

  saveLastSesJobAlertSend(sent);
  console.log(`SES job alerts sent to ${sent} recipient(s).`);
  return { status: 'sent', recipients: recipients.length, sent };
}

/** Build bodies from listings (same as Resend broadcast content). */
export function buildSesJobAlertPrepared(jobs: JobAlertListing[]): SesJobAlertPrepared {
  return {
    jobs,
    subject: jobAlertSubject(jobs.length),
    html: buildJobAlertHtml(jobs),
    text: buildJobAlertText(jobs),
  };
}