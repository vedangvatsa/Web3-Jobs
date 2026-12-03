import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

test('video posting stays off when the social slot is not due', () => {
  const base = { env: { ...process.env, SOCIAL_DUE: 'false' } };
  const out = execFileSync(process.execPath, ['scripts/social/job-video-slot.mjs', 'morning', '2026-12-03'], base).toString();
  assert.equal(out.trim(), 'videos=false');
});