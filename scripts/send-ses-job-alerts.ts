/**
 * Daily job alerts via AWS SES only (parallel list). Does not require Resend API key
 * or an unpaused Resend broadcast policy.
 *
 * Usage: npx tsx scripts/send-ses-job-alerts.ts [--limit 10] [--dry-run] [--preview] [--force]
 */

async function cli() {
  const { runSesOnlyDailyJobAlerts } = await import('@/lib/daily-job-alerts-parallel');
  const args = process.argv.slice(2);
  const limitIdx = args.indexOf('--limit');
  const opts = {
    jobLimit: limitIdx > -1 ? Math.max(1, Number(args[limitIdx + 1]) || 10) : 10,
    dryRun: args.includes('--dry-run'),
    forceSend: args.includes('--force'),
    preview: args.includes('--preview'),
  };
  const { ses } = await runSesOnlyDailyJobAlerts(opts);
  if (ses.status === 'not-configured') {
    console.log('SES job-alerts list not configured; nothing sent.');
    process.exit(1);
  }
  if (ses.status === 'sent') {
    console.log(`SES: ${ses.sent ?? 0} recipient(s).`);
  }
}

cli().catch((e) => {
  console.error('Fatal:', (e as Error)?.message || e);
  process.exit(1);
});