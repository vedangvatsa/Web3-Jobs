#!/usr/bin/env node
/**
 * Restore config/ses-job-alerts-recipients.txt in CI (or locally with --dry-run).
 *
 * Priority: S3 (gzip) → chunked GitHub secrets (gzip+b64) → legacy plain b64 → existing file.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import {
  base64GzipToUtf8,
  countNonEmptyLines,
  joinChunks,
  readChunkEnv,
} from './lib/ses-job-alerts-recipients-ci.mjs';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'config', 'ses-job-alerts-recipients.txt');
const dryRun = process.argv.includes('--dry-run');

function log(msg) {
  console.log(msg);
}

function decodePlainB64(b64) {
  return Buffer.from(b64.replace(/\s/g, ''), 'base64').toString('utf8');
}

function fetchS3Gzip(uri) {
  const r = spawnSync('aws', ['s3', 'cp', uri, '-', '--only-show-errors'], {
    encoding: 'buffer',
    env: process.env,
  });
  if (r.status !== 0) {
    const err = (r.stderr || Buffer.alloc(0)).toString('utf8').trim();
    throw new Error(`aws s3 cp failed for ${uri}: ${err || `exit ${r.status}`}`);
  }
  return r.stdout;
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
    const gz = fetchS3Gzip(s3Uri);
    const utf8 = gunzipSync(gz).toString('utf8');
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
    const utf8 = decodePlainB64(legacy);
    writeRecipients(utf8, 'legacy SES_JOB_ALERTS_RECIPIENTS_B64');
    return;
  }

  throw new Error(
    'No SES job-alerts recipients source. Set SES_JOB_ALERTS_RECIPIENTS_S3_URI, chunked secrets ' +
      '(SES_JOB_ALERTS_RECIPIENTS_B64_GZ_1…N), or upload via scripts/publish-ses-job-alerts-recipients.mjs',
  );
}

main();