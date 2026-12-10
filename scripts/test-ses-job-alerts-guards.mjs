import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loadSesJobAlertsRecipients } from './lib/ses-job-alerts-guards.ts';

test('loads recipients from env and file with dedupe', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ses-recip-'));
  const file = path.join(dir, 'list.txt');
  fs.writeFileSync(file, '# comment\nfoo@example.com\nbar@example.com\n', 'utf8');
  const env = {
    SES_JOB_ALERTS_RECIPIENTS: 'bar@example.com,baz@example.com',
    SES_JOB_ALERTS_RECIPIENTS_FILE: file,
    SES_JOB_ALERTS_MAX_RECIPIENTS: '10',
  };
  const list = loadSesJobAlertsRecipients(env);
  assert.deepEqual(list.sort(), ['bar@example.com', 'baz@example.com', 'foo@example.com']);
});