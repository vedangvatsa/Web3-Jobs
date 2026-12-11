/**
 * send-resend-broadcast.ts: daily job alerts via Resend + parallel SES list.
 *
 * One job selection → Resend broadcast (Daily1000 only) + identical HTML/text to
 * SES_JOB_ALERTS_RECIPIENTS / config/ses-job-alerts-recipients.txt when configured.
 *
 * Usage: npx tsx scripts/send-resend-broadcast.ts [--limit 10] [--dry-run] [--preview] [--force]
 * Env: RESEND_API_KEY (required), RESEND_SEGMENT_ID (default Daily1000 UUID),
 *      RESEND_MAX_SEGMENT_CONTACTS (default 1000), RESEND_MIN_SEGMENT_CONTACTS (default 500),
 *      EMAIL_FROM (default "Alex from Hashtag Web3 <alex@hi.hashtagweb3.com>"),
 *      RESEND_BROADCASTS_PAUSED=true (additional pause; false cannot override policy)
 *
 * Implementation lives in src/lib/resend-daily.ts.
 * This file is the CLI wrapper for GitHub Actions / npm run send-alerts.
 *
 * A paused run exits 0 before loading the sender, including forced and dry runs.
 * Other failures exit nonzero.
 */

import { getResendBroadcastPause } from './lib/resend-broadcast-policy.mjs';

function sesOnlyMode(): boolean {
  const env = String(process.env.SES_JOB_ALERTS_ONLY || '').trim().toLowerCase();
  if (env === 'true' || env === '1') return true;
  return process.argv.includes('--ses-only');
}

async function cli() {
  const onlySes = sesOnlyMode();
  if (onlySes) {
    const { runSesOnlyDailyJobAlerts } = await import('@/lib/daily-job-alerts-parallel');
    const args = process.argv.slice(2);
    const limitIdx = args.indexOf('--limit');
    const opts = {
      jobLimit: limitIdx > -1 ? Math.max(1, Number(args[limitIdx + 1]) || 10) : 10,
      dryRun: args.includes('--dry-run'),
      forceSend: args.includes('--force'),
      preview: args.includes('--preview'),
    };
    await runSesOnlyDailyJobAlerts(opts);
    return;
  }

  const pause = getResendBroadcastPause();
  if (pause.paused) {
    console.log(`Resend broadcasts PAUSED: skipped. ${pause.reason} Resume requires explicit user instruction; no automatic expiry.`);
    return;
  }

  const { runDailyJobAlertsParallel } = await import('@/lib/daily-job-alerts');
  const args = process.argv.slice(2);
  const limitIdx = args.indexOf('--limit');
  const opts = {
    jobLimit: limitIdx > -1 ? Math.max(1, Number(args[limitIdx + 1]) || 10) : 10,
    dryRun: args.includes('--dry-run'),
    forceSend: args.includes('--force'),
    preview: args.includes('--preview'),
  };
  const { resend, ses } = await runDailyJobAlertsParallel(opts);
  if (ses.status === 'not-configured') {
    console.log('SES parallel list not configured; Resend-only run completed.');
  } else if (ses.status === 'sent') {
    console.log(`SES parallel: ${ses.sent ?? 0} recipient(s).`);
  }
  if (resend.status === 'skipped' || resend.status === 'empty') {
    return;
  }
}

cli().catch((e) => {
  console.error('Fatal:', (e as any)?.message || e);
  process.exit(1);
});
