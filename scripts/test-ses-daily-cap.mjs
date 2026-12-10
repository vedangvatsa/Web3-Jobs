import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  reserveDailySendSlot,
  releaseDailySendSlot,
  readDailyCapState,
  SesDailyCapExceededError,
  resolveDailyCap,
} from '../src/lib/ses-daily-cap.ts';

test('daily cap reserves and rolls back on release', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ses-cap-'));
  const env = { SES_DAILY_CAP: '2', SES_DAILY_CAP_STATE_FILE: path.join(dir, 'cap.json') };
  assert.equal(resolveDailyCap(env), 2);
  reserveDailySendSlot(env);
  reserveDailySendSlot(env);
  assert.throws(() => reserveDailySendSlot(env), SesDailyCapExceededError);
  releaseDailySendSlot(env);
  const state = readDailyCapState(env);
  assert.equal(state.count, 1);
});