#!/usr/bin/env node
/**
 * Restore config/ses-job-alerts-recipients.txt in CI (or locally with --dry-run).
 *
 * Source of truth: private S3 gzip object (SES_JOB_ALERTS_RECIPIENTS_S3_URI).
 * Chunked GitHub secrets are deprecated fallbacks for emergencies only.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  base64GzipToUtf8,
  countNonEmptyLines,
  joinChunks,
  readChunkEnv,
} from './lib/ses-job-alerts-recipients-ci.mjs';
import { fetchS3GzipUtf8 } from './lib/ses-job-alerts-recipients-s3.mjs';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'config', 'ses-job-alerts-recipients.txt');
const dryRun = process.argv.includes('--dry-run');

function log(msg) {
  console.log(msg);
}

function decodePlainB64(b64) {
  return Buffer.from(b64.replace(/\s/g, ''), 'base64').toString('utf8');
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
  if (s3Uri) {
    const utf8 = fetchS3GzipUtf8(s3Uri);
    writeRecipients(utf8, `S3 ${s3Uri}`);
    return;
  }

  const chunks = readChunkEnv(process.env);
  if (chunks.length > 0) {
    const b64 = joinChunks(chunks);
    const utf8 = base64GzipToUtf8(b64);
    writeRecipients(utf8, `${chunks.length} GitHub gzip-b64 chunk(s)`);
    return;
  }

  const legacy = process.env.SES_JOB_ALERTS_RECIPIENTS_B64?.trim();
  if (legacy) {
    console.warn('WARN: SES_JOB_ALERTS_RECIPIENTS_B64 is deprecated; use S3 (scripts/upload-ses-job-alerts-recipients-s3.mjs).');
    const utf8 = decodePlainB64(legacy);
    writeRecipients(utf8, 'legacy SES_JOB_ALERTS_RECIPIENTS_B64');
    return;
  }

  throw new Error(
    'No SES job-alerts recipients source. Set SES_JOB_ALERTS_RECIPIENTS_S3_URI (node scripts/upload-ses-job-alerts-recipients-s3.mjs) ' +
      'or chunked gzip-b64 secrets SES_JOB_ALERTS_RECIPIENTS_B64_GZ_1…N with SES_JOB_ALERTS_RECIPIENTS_B64_GZ_CHUNKS.',
  );
}

main();