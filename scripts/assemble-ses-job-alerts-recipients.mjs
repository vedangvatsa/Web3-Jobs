#!/usr/bin/env node
/**
 * Restore config/ses-job-alerts-recipients.txt in CI (or locally with --dry-run).
 *
 * Source of truth: private S3 gzip object (SES_JOB_ALERTS_RECIPIENTS_S3_URI).
 */
import fs from 'node:fs';
import path from 'node:path';
import { countNonEmptyLines } from './lib/ses-job-alerts-recipients-ci.mjs';
import { fetchS3GzipUtf8 } from './lib/ses-job-alerts-recipients-s3.mjs';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'config', 'ses-job-alerts-recipients.txt');
const dryRun = process.argv.includes('--dry-run');

function log(msg) {
  console.log(msg);
}

function writeRecipients(utf8, source) {
  const lines = countNonEmptyLines(utf8);
  if (lines < 1) {
    throw new Error(`Recipient list from ${source} has no addresses`);
  }
  if (dryRun) {
    log(`[dry-run] Would write ${OUT} from ${source} (${lines} addresses)`);
    return;
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, utf8, 'utf8');
  log(`Wrote ${OUT} from ${source} (${lines} addresses, not committed).`);
}

function main() {
  if (fs.existsSync(OUT)) {
    const existing = fs.readFileSync(OUT, 'utf8');
    const lines = countNonEmptyLines(existing);
    if (lines > 0) {
      log(`Using existing ${OUT} (${lines} addresses).`);
      return;
    }
  }

  const s3Uri = process.env.SES_JOB_ALERTS_RECIPIENTS_S3_URI?.trim();
  if (!s3Uri) {
    throw new Error(
      'SES_JOB_ALERTS_RECIPIENTS_S3_URI is required. Upload with node scripts/upload-ses-job-alerts-recipients-s3.mjs and set the repository variable.',
    );
  }

  const utf8 = fetchS3GzipUtf8(s3Uri);
  writeRecipients(utf8, `S3 ${s3Uri}`);
}

main();