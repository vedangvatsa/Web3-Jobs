import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sendSesEmail } from '../src/lib/ses-send.ts';

test('sendSesEmail dry-run accepts List-Unsubscribe when url provided', async () => {
  process.env.EMAIL_FROM = 'Alex from Hashtag Web3 <alex@hi.hashtagweb3.com>';
  const out = await sendSesEmail(
    {
      to: 'test@example.com',
      subject: 'test',
      text: 'body',
      listUnsubscribeUrl: 'https://hashtagweb3.com/api/email/unsubscribe?token=abc',
    },
    { dryRun: true },
  );
  assert.equal(out.dryRun, true);
});