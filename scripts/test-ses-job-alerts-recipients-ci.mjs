import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import {
  base64GzipToUtf8,
  gzipThenBase64,
  joinChunks,
  readChunkEnv,
  splitIntoChunks,
} from './lib/ses-job-alerts-recipients-ci.mjs';

test('gzip+b64 roundtrip and chunk merge', () => {
  const sample = Array.from({ length: 5000 }, (_, i) => `user${i}@example.com`).join('\n');
  const b64 = gzipThenBase64(sample);
  const chunks = splitIntoChunks(b64, 4000);
  assert.ok(chunks.length > 1, 'chunk splitter should produce multiple parts');
  const merged = base64GzipToUtf8(joinChunks(chunks));
  assert.equal(merged, sample);
});

test('readChunkEnv respects count', () => {
  const env = {
    SES_JOB_ALERTS_RECIPIENTS_B64_GZ_CHUNKS: '2',
    SES_JOB_ALERTS_RECIPIENTS_B64_GZ_1: 'aaa',
    SES_JOB_ALERTS_RECIPIENTS_B64_GZ_2: 'bbb',
    SES_JOB_ALERTS_RECIPIENTS_B64_GZ_3: 'ccc',
  };
  assert.deepEqual(readChunkEnv(env), ['aaa', 'bbb']);
});

test('assemble script requires SES_JOB_ALERTS_RECIPIENTS_S3_URI when list file missing', () => {
  const prod = path.join(process.cwd(), 'config', 'ses-job-alerts-recipients.txt');
  const repoRoot = process.cwd();
  let backup = '';
  if (fs.existsSync(prod)) {
    backup = `${prod}.test-bak`;
    fs.renameSync(prod, backup);
  }
  try {
    const env = { ...process.env };
    delete env.SES_JOB_ALERTS_RECIPIENTS_S3_URI;
    const r = spawnSync('node', ['scripts/assemble-ses-job-alerts-recipients.mjs'], {
      cwd: repoRoot,
      env,
      encoding: 'utf8',
    });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr + r.stdout, /SES_JOB_ALERTS_RECIPIENTS_S3_URI is required/);
  } finally {
    fs.rmSync(prod, { force: true });
    if (backup) fs.renameSync(backup, prod);
  }
});