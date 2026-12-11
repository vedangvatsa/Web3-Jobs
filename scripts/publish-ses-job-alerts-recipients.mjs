#!/usr/bin/env node
/**
 * DEPRECATED for CI: prefer scripts/upload-ses-job-alerts-recipients-s3.mjs (S3 only, no GitHub secrets).
 * Legacy: print gh secret chunk commands for emergency fallback.
 *
 * Usage:
 *   node scripts/publish-ses-job-alerts-recipients.mjs \
 *     --file config/ses-job-alerts-recipients.txt \
 *     --s3-uri s3://YOUR-BUCKET/ses-job-alerts/recipients.txt.gz
 *
 *   node scripts/publish-ses-job-alerts-recipients.mjs --file ... --print-gh-chunks
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import {
  chunkSecretNames,
  countNonEmptyLines,
  GITHUB_SECRET_CHUNK_CHARS,
  gzipThenBase64,
  splitIntoChunks,
} from './lib/ses-job-alerts-recipients-ci.mjs';

function parseArgs(argv) {
  const out = { file: 'config/ses-job-alerts-recipients.txt', s3Uri: '', printGh: false, applyGh: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--file') out.file = argv[++i];
    else if (a === '--s3-uri') out.s3Uri = argv[++i];
    else if (a === '--print-gh-chunks') out.printGh = true;
    else if (a === '--apply-gh-chunks') out.applyGh = true;
    else if (a === '-h' || a === '--help') {
      console.log(`Usage: node scripts/publish-ses-job-alerts-recipients.mjs [options]
  --file PATH           Recipient list (default: config/ses-job-alerts-recipients.txt)
  --s3-uri URI          Upload gzip object (aws s3 cp)
  --print-gh-chunks     Print gh secret set commands for gzip-b64 chunks
  --apply-gh-chunks     Run gh secret set for each chunk (requires gh auth)`);
      process.exit(0);
    } else {
      console.error(`Unknown arg: ${a}`);
      process.exit(1);
    }
  }
  if (!out.s3Uri && !out.printGh && !out.applyGh) {
    out.printGh = true;
    console.error('No --s3-uri; showing --print-gh-chunks output only. Pass --s3-uri to upload.');
  }
  return out;
}

function uploadS3(uri, gzipBuffer) {
  const r = spawnSync('aws', ['s3', 'cp', '-', uri, '--content-type', 'application/gzip', '--only-show-errors'], {
    input: gzipBuffer,
    stdio: ['pipe', 'inherit', 'inherit'],
    env: process.env,
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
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
  const b64 = gzipThenBase64(plain);
  const chunks = splitIntoChunks(b64);
  const maxLen = Math.max(...chunks.map((c) => c.length));

  console.log(`Addresses: ${lines}`);
  console.log(`gzip+b64 length: ${b64.length} (${chunks.length} chunk(s), max ${maxLen} chars, limit ${GITHUB_SECRET_CHUNK_CHARS})`);
  if (maxLen > GITHUB_SECRET_CHUNK_CHARS) {
    console.error('Chunk size exceeds safe limit; lower GITHUB_SECRET_CHUNK_CHARS in lib.');
    process.exit(1);
  }

  const gzipBuf = gzipSync(Buffer.from(plain, 'utf8'));

  if (args.s3Uri) {
    console.log(`Uploading gzip to ${args.s3Uri} ...`);
    uploadS3(args.s3Uri, gzipBuf);
    console.log('S3 upload done. Set repository variable SES_JOB_ALERTS_RECIPIENTS_S3_URI to this URI.');
  }

  if (args.printGh || args.applyGh) {
    console.log(`\n# Repository variable:`);
    console.log(`gh variable set SES_JOB_ALERTS_RECIPIENTS_B64_GZ_CHUNKS --body "${chunks.length}"`);
    chunkSecretNames(chunks.length).forEach((name, i) => {
      const tmp = path.join(process.cwd(), `.tmp-${name}.txt`);
      fs.writeFileSync(tmp, chunks[i], 'utf8');
      const cmd = `gh secret set ${name} < ${tmp} && rm -f ${tmp}`;
      console.log(cmd);
      if (args.applyGh) {
        const r = spawnSync('bash', ['-c', `gh secret set ${name} < ${tmp} && rm -f ${tmp}`], {
          stdio: 'inherit',
          cwd: process.cwd(),
        });
        if (r.status !== 0) process.exit(r.status ?? 1);
      }
    });
    if (args.applyGh) console.log('GitHub chunk secrets updated.');
  }
}

main();