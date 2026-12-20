import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_EMAIL_FROM, parseEmailAddress, resolveEmailFrom } from '../src/lib/email-from.ts';
import { resolveSesFrom } from '../src/lib/ses-send.ts';

test('resolveSesFrom prefers SES_FROM_EMAIL over EMAIL_FROM', () => {
  const env = {
    EMAIL_FROM: 'Alex from Hashtag Web3 <alex@hashtagweb3.online>',
    SES_FROM_EMAIL: 'Alex from Hashtag Web3 <alex@hi.hashtagweb3.com>',
  };
  assert.equal(resolveSesFrom(env), env.SES_FROM_EMAIL);
  assert.equal(parseEmailAddress(env.EMAIL_FROM), 'alex@hashtagweb3.online');
});

test('resolveEmailFrom default matches SES fallback', () => {
  assert.equal(resolveEmailFrom({}), DEFAULT_EMAIL_FROM);
  assert.equal(resolveSesFrom({}), DEFAULT_EMAIL_FROM);
});