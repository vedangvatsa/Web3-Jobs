import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_EMAIL_FROM, parseEmailAddress, resolveEmailFrom } from '../src/lib/email-from.ts';
import { resolveSesFrom } from '../src/lib/ses-send.ts';

test('resolveSesFrom prefers EMAIL_FROM RFC 5322 header', () => {
  const env = {
    EMAIL_FROM: 'Alex from Hashtag Web3 <alex@hi.hashtagweb3.com>',
    SES_FROM_EMAIL: 'bare-only@example.com',
  };
  assert.equal(resolveSesFrom(env), env.EMAIL_FROM);
  assert.equal(parseEmailAddress(env.EMAIL_FROM), 'alex@hi.hashtagweb3.com');
});

test('resolveEmailFrom default matches SES fallback', () => {
  assert.equal(resolveEmailFrom({}), DEFAULT_EMAIL_FROM);
  assert.equal(resolveSesFrom({}), DEFAULT_EMAIL_FROM);
});