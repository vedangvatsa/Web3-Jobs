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

test('assemble script dry-run restores full list from gzip chunks', () => {
  const prod = path.join(process.cwd(), 'config', 'ses-job-alerts-recipients.txt');
  if (!fs.existsSync(prod)) {
    return;
  }
  const plain = fs.readFileSync(prod, 'utf8');
  const b64 = gzipThenBase64(plain);
  const chunks = splitIntoChunks(b64);
  const repoRoot = process.cwd();
  const backup = `${prod}.test-bak`;
  fs.renameSync(prod, backup);
  try {
    const env = { ...process.env };
    delete env.SES_JOB_ALERTS_RECIPIENTS_S3_URI;
    delete env.SES_JOB_ALERTS_RECIPIENTS_B64;
    env.SES_JOB_ALERTS_RECIPIENTS_B64_GZ_CHUNKS = String(chunks.length);
    chunks.forEach((c, i) => {
      env[`SES_JOB_ALERTS_RECIPIENTS_B64_GZ_${i + 1}`] = c;
    });
    const r = spawnSync('node', ['scripts/assemble-ses-job-alerts-recipients.mjs'], {
      cwd: repoRoot,
      env,
      encoding: 'utf8',
    });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const restored = fs.readFileSync(prod, 'utf8');
    assert.equal(restored, plain);
  } finally {
    fs.rmSync(prod, { force: true });
    fs.renameSync(backup, prod);
  }
});