/**
 * One-off SES send with **production-identical** daily job-alert subject + HTML/text
 * (same as runDailyJobAlertsParallel → runSesJobAlertBroadcast). Does not update
 * Resend/SES daily locks or .resend-broadcast-sent.json.
 *
 *   npx tsx scripts/send-ses-trial-job-alert.ts
 *   npx tsx scripts/send-ses-trial-job-alert.ts --to=you@example.com --limit 10
 */
import { config } from 'dotenv';
import { createUnsubscribeUrl } from '@/lib/email-unsubscribe';
import { personalizeJobAlertBodies } from '@/lib/job-alert-email';
import { prepareDailyJobAlerts } from '@/lib/daily-job-alerts';
import { sendSesEmail } from '@/lib/ses-send';

config({ path: '.env.local' });
config({ path: '../vedang-website/.env.local' });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://hashtagweb3.com';
const UTM = 'utm_source=newsletter&utm_medium=email&utm_campaign=daily-job-alerts';

function parseTo(): string {
  const idx = process.argv.indexOf('--to');
  const arg = idx > -1 ? process.argv[idx + 1]?.trim() : '';
  return arg || process.env.SES_TEST_TO?.trim() || 'vatsvedang@gmail.com';
}

function parseLimit(): number {
  const idx = process.argv.indexOf('--limit');
  const n = idx > -1 ? Number(process.argv[idx + 1]) : 10;
  return Math.min(20, Math.max(1, Number.isFinite(n) ? n : 10));
}

async function main() {
  const to = parseTo();
  const jobLimit = parseLimit();

  // Same selection + bodies as the next real Resend+SES run (dryRun skips send locks only).
  const prepared = await prepareDailyJobAlerts({ jobLimit, dryRun: true });
  if (prepared.status === 'skipped') {
    throw new Error(prepared.message);
  }
  if (prepared.status === 'empty') {
    throw new Error('No unsent jobs in pool — nothing to preview (same as production would skip).');
  }

  const { subject, html, text, listings } = prepared;

  let unsub: string;
  try {
    unsub = createUnsubscribeUrl(to);
  } catch {
    console.warn('CRON_SECRET/UNSUBSCRIBE_SECRET unset — using placeholder; production SES needs CRON_SECRET.');
    unsub = `${siteUrl}/?${UTM}&utm_content=unsubscribe`;
  }
  const bodies = personalizeJobAlertBodies(html, text, unsub);

  console.log(`SES production preview send → ${to}`);
  console.log(`Subject: ${subject}`);
  console.log(`Jobs: ${listings.length} (same pool as next npm run send-alerts)`);

  const result = await sendSesEmail({
    to,
    subject,
    html: bodies.html,
    text: bodies.text,
  });

  if (result.dryRun) throw new Error('Unexpected dry run');
  console.log('Sent.', { messageId: result.messageId, cap: result.cap });
}

main().catch((e) => {
  console.error('Fatal:', (e as Error)?.message || e);
  process.exit(1);
});