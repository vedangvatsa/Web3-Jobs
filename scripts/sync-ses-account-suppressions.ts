/**
 * Merge SES account suppression list into .ses-job-alerts-suppressions.json (gitignored).
 * Run before CI/live job-alert sends so bounces/complaints never retry.
 *
 *   npx tsx scripts/sync-ses-account-suppressions.ts
 */

import { syncSesAccountSuppressionsToLocalFile } from '@/lib/ses-account-suppression';

async function main() {
  const added = await syncSesAccountSuppressionsToLocalFile();
  console.log(`SES account suppression sync: ${added} new address(es) merged into local file.`);
}

main().catch((e) => {
  console.error('Fatal:', (e as Error)?.message || e);
  process.exit(1);
});