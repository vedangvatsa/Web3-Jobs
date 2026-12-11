/**
 * Encode / decode SES job-alerts recipient list for GitHub Actions (64 KiB secret limit).
 */
import { gunzipSync, gzipSync } from 'node:zlib';

/** Per-secret payload size (GitHub returns 422 for 48k-char gzip-b64 chunks). */
export const GITHUB_SECRET_CHUNK_CHARS = 40_000;

export const MAX_GZIP_B64_CHUNKS = 8;

export function gzipThenBase64(plainUtf8) {
  const gz = gzipSync(Buffer.from(plainUtf8, 'utf8'));
  return gz.toString('base64');
}

export function base64GzipToUtf8(b64) {
  const raw = Buffer.from(b64.replace(/\s/g, ''), 'base64');
  return gunzipSync(raw).toString('utf8');
}

export function splitIntoChunks(b64, chunkSize = GITHUB_SECRET_CHUNK_CHARS) {
  const parts = [];
  for (let i = 0; i < b64.length; i += chunkSize) {
    parts.push(b64.slice(i, i + chunkSize));
  }
  return parts;
}

export function joinChunks(parts) {
  return parts.filter((p) => typeof p === 'string' && p.length > 0).join('');
}

export function chunkSecretNames(count) {
  return Array.from({ length: count }, (_, i) => `SES_JOB_ALERTS_RECIPIENTS_B64_GZ_${i + 1}`);
}

export function readChunkEnv(env, maxChunks = MAX_GZIP_B64_CHUNKS) {
  const declared = Number.parseInt(env.SES_JOB_ALERTS_RECIPIENTS_B64_GZ_CHUNKS ?? '', 10);
  const limit = Number.isFinite(declared) && declared > 0 ? Math.min(declared, maxChunks) : maxChunks;
  const parts = [];
  for (let i = 1; i <= limit; i++) {
    const v = env[`SES_JOB_ALERTS_RECIPIENTS_B64_GZ_${i}`];
    if (typeof v === 'string' && v.length > 0) parts.push(v);
  }
  return parts;
}

export function countNonEmptyLines(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#')).length;
}