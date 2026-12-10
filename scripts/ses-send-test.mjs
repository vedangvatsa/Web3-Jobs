#!/usr/bin/env node
/**
 * Dry-run (default) or single live SES test send.
 *
 *   node --import tsx scripts/ses-send-test.mjs
 *   node --import tsx scripts/ses-send-test.mjs --send --to=you@example.com
 *
 * Env: SES_FROM_EMAIL, SES_CONFIGURATION_SET, SES_DAILY_CAP, AWS_REGION / SES_REGION,
 *      standard AWS credentials for live --send.
 */

import { parseArgs } from 'node:util';
import { dailyCapStatus, sendSesEmail, resolveSesFrom, resolveSesConfigurationSet } from '../src/lib/ses-send.ts';

const { values } = parseArgs({
  options: {
    send: { type: 'boolean', default: false },
    to: { type: 'string' },
    subject: { type: 'string', default: 'Hashtag Web3 SES scaffold test' },
  },
});

const dryRun = !values.send;
const to = values.to?.trim() || process.env.SES_TEST_TO?.trim();

if (!dryRun && !to) {
  console.error('Live send requires --to= or SES_TEST_TO');
  process.exit(1);
}

const payload = {
  to: to || 'dry-run@example.com',
  subject: values.subject,
  text: 'SES transactional scaffold (Web3-Jobs). Not a Resend broadcast.',
  html: '<p>SES transactional scaffold (Web3-Jobs). Not a Resend broadcast.</p>',
};

console.log('[ses-send-test]', {
  mode: dryRun ? 'dry-run' : 'live',
  from: resolveSesFrom(),
  configurationSet: resolveSesConfigurationSet(),
  cap: dailyCapStatus(),
  to: payload.to,
});

const result = await sendSesEmail(payload, { dryRun });

if (result.dryRun) {
  console.log('[ses-send-test] OK — validated payload and cap; no API call.');
} else {
  console.log('[ses-send-test] sent', { messageId: result.messageId, cap: result.cap });
}