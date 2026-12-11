#!/usr/bin/env node
/**
 * One-time (or on list refresh): ensure private S3 bucket, upload gzip recipient list.
 *
 *   export AWS_REGION=ap-southeast-2
 *   node scripts/upload-ses-job-alerts-recipients-s3.mjs
 *
 *   node scripts/upload-ses-job-alerts-recipients-s3.mjs \
 *     --file config/ses-job-alerts-recipients.txt
 *
 * Then set repo variable (no emails in GitHub secrets):
 *   gh variable set SES_JOB_ALERTS_RECIPIENTS_S3_URI --body "s3://hashtagweb3-ses-private/ses-job-alerts/recipients.txt.gz"
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { countNonEmptyLines } from './lib/ses-job-alerts-recipients-ci.mjs';
import {
  defaultRecipientsS3Uri,
  SES_RECIPIENTS_BUCKET,
  SES_RECIPIENTS_KEY,
  SES_RECIPIENTS_REGION,
} from './lib/ses-job-alerts-recipients-s3.mjs';

function parseArgs(argv) {
  const out = { file: 'config/ses-job-alerts-recipients.txt', skipBucket: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--file') out.file = argv[++i];
    else if (a === '--skip-bucket-create') out.skipBucket = true;
    else if (a === '-h' || a === '--help') {
      console.log(`Usage: node scripts/upload-ses-job-alerts-recipients-s3.mjs [options]
  --file PATH              Local list (default: config/ses-job-alerts-recipients.txt)
  --skip-bucket-create       Upload only; bucket must exist

Env overrides: SES_JOB_ALERTS_S3_BUCKET, SES_JOB_ALERTS_S3_KEY, AWS_REGION`);
      process.exit(0);
    } else {
      console.error(`Unknown arg: ${a}`);
      process.exit(1);
    }
  }
  return out;
}

function aws(args, opts = {}) {
  const r = spawnSync('aws', args, {
    stdio: opts.quiet ? ['inherit', 'pipe', 'pipe'] : 'inherit',
    encoding: opts.quiet ? 'utf8' : undefined,
    env: { ...process.env, AWS_REGION: SES_RECIPIENTS_REGION },
    input: opts.input,
  });
  if (r.status !== 0) {
    const err = opts.quiet ? (r.stderr || '').trim() : '';
    throw new Error(`aws ${args[0]} failed${err ? `: ${err}` : ''}`);
  }
  return r;
}

function ensurePrivateBucket() {
  const head = spawnSync(
    'aws',
    ['s3api', 'head-bucket', '--bucket', SES_RECIPIENTS_BUCKET],
    { encoding: 'utf8', env: { ...process.env, AWS_REGION: SES_RECIPIENTS_REGION } },
  );
  if (head.status === 0) {
    console.log(`Bucket exists: ${SES_RECIPIENTS_BUCKET}`);
    return;
  }
  console.log(`Creating bucket ${SES_RECIPIENTS_BUCKET} in ${SES_RECIPIENTS_REGION} ...`);
  aws([
    's3api',
    'create-bucket',
    '--bucket',
    SES_RECIPIENTS_BUCKET,
    '--region',
    SES_RECIPIENTS_REGION,
    '--create-bucket-configuration',
    `LocationConstraint=${SES_RECIPIENTS_REGION}`,
  ]);
  aws([
    's3api',
    'put-public-access-block',
    '--bucket',
    SES_RECIPIENTS_BUCKET,
    '--public-access-block-configuration',
    'BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true',
  ]);
  console.log('Bucket created with public access blocked.');
}

function uploadGzip(uri, gzipBuffer) {
  const r = spawnSync(
    'aws',
    ['s3', 'cp', '-', uri, '--content-type', 'application/gzip', '--only-show-errors'],
    {
      input: gzipBuffer,
      stdio: ['pipe', 'inherit', 'inherit'],
      env: { ...process.env, AWS_REGION: SES_RECIPIENTS_REGION },
    },
  );
  if (r.status !== 0) {
    throw new Error(`S3 upload failed (exit ${r.status ?? 'unknown'})`);
  }
}

function main() {
  const args = parseArgs(process.argv);
  const abs = path.resolve(process.cwd(), args.file);
  if (!fs.existsSync(abs)) {
    console.error(`Missing file: ${abs}`);
    process.exit(1);
  }
  const plain = fs.readFileSync(abs, 'utf8');
  const lines = countNonEmptyLines(plain);
  const gzipBuf = gzipSync(Buffer.from(plain, 'utf8'));
  const uri = defaultRecipientsS3Uri();

  if (!args.skipBucket) ensurePrivateBucket();

  console.log(`Uploading ${lines} addresses (${gzipBuf.length} bytes gzip) to ${uri} ...`);
  uploadGzip(uri, gzipBuf);
  console.log('Upload complete.');
  console.log(`\nSet GitHub repository variable:\n  gh variable set SES_JOB_ALERTS_RECIPIENTS_S3_URI --body "${uri}"`);
  console.log(`\nCI IAM user needs s3:GetObject on arn:aws:s3:::${SES_RECIPIENTS_BUCKET}/${SES_RECIPIENTS_KEY.split('/')[0]}/*`);
}

main();