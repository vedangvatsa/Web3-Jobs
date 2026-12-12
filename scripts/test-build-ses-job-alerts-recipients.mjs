import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildSesJobAlertsRecipients } from './build-ses-job-alerts-recipients.mjs';

test('buildSesJobAlertsRecipients merges gravatar core then remaining csv', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ses-build-'));
  const gravatar = path.join(dir, 'g.txt');
  const remaining = path.join(dir, 'r.csv');
  fs.writeFileSync(gravatar, 'core1@example.com\ncore2@example.com\ninfo@example.com\n', 'utf8');
  fs.writeFileSync(
    remaining,
    'id,email,unsubscribed\n,a1@example.com,false\n,b2@example.com,false\n,core1@example.com,false\n',
    'utf8',
  );

  const { recipients, stats } = await buildSesJobAlertsRecipients({
    gravatarSource: gravatar,
    remainingCsv: remaining,
    target: 4,
  });

  assert.deepEqual(recipients.sort(), [
    'a1@example.com',
    'b2@example.com',
    'core1@example.com',
    'core2@example.com',
  ]);
  assert.equal(stats.gravatar.accepted, 2);
  assert.equal(stats.gravatar.rejected, 1);
  assert.equal(stats.supplement.accepted, 2);
});