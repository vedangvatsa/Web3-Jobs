/**
 * Private S3 gzip object is the source of truth for the SES job-alerts recipient list in CI.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { countNonEmptyLines } from './ses-job-alerts-recipients-ci.mjs';

export const SES_RECIPIENTS_BUCKET = process.env.SES_JOB_ALERTS_S3_BUCKET || 'hashtagweb3-ses-private';
export const SES_RECIPIENTS_KEY = process.env.SES_JOB_ALERTS_S3_KEY || 'ses-job-alerts/recipients.txt.gz';
export const SES_RECIPIENTS_REGION = process.env.AWS_REGION || 'ap-southeast-2';

export function defaultRecipientsS3Uri() {
  return `s3://${SES_RECIPIENTS_BUCKET}/${SES_RECIPIENTS_KEY}`;
}

export function fetchS3Gzip(uri, env = process.env) {
  const r = spawnSync('aws', ['s3', 'cp', uri, '-', '--only-show-errors'], {
    encoding: 'buffer',
    env: { ...env, AWS_REGION: env.AWS_REGION || SES_RECIPIENTS_REGION },
  });
  if (r.status !== 0) {
    const err = (r.stderr || Buffer.alloc(0)).toString('utf8').trim();
    throw new Error(`aws s3 cp failed for ${uri}: ${err || `exit ${r.status}`}`);
  }
  return r.stdout;
}

export function fetchS3GzipUtf8(uri, env = process.env) {
  const gz = fetchS3Gzip(uri, env);
  return gunzipSync(gz).toString('utf8');
}

/**
 * Download S3 list to `outPath` when the file is missing or empty.
 * @returns {boolean} true if file is ready (existing or written)
 */
export function materializeRecipientsFile(env = process.env, outPath) {
  const target =
    outPath ||
    path.join(
      process.cwd(),
      env.SES_JOB_ALERTS_RECIPIENTS_FILE?.trim() || 'config/ses-job-alerts-recipients.txt',
    );
  if (fs.existsSync(target)) {
    const existing = fs.readFileSync(target, 'utf8');
    if (countNonEmptyLines(existing) > 0) return true;
  }
  const uri = env.SES_JOB_ALERTS_RECIPIENTS_S3_URI?.trim() || defaultRecipientsS3Uri();
  if (!env.SES_JOB_ALERTS_RECIPIENTS_S3_URI?.trim()) {
    return false;
  }
  const utf8 = fetchS3GzipUtf8(uri, env);
  if (countNonEmptyLines(utf8) < 1) {
    throw new Error(`Recipient list from S3 ${uri} has no addresses`);
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, utf8, 'utf8');
  return true;
}