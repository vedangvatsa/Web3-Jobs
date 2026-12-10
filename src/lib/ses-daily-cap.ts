/**
 * App-side daily send cap for AWS SES (UTC calendar day).
 * Complements account quota (e.g. 50k/day) with a lower product limit (default 10k).
 */

import fs from 'fs';
import path from 'path';

export const DEFAULT_SES_DAILY_CAP = 10_000;

const DEFAULT_STATE_FILE = '.ses-daily-send-count.json';

export type SesDailyCapState = { dateUtc: string; count: number };

export function utcDateKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function stateFilePath(env: NodeJS.ProcessEnv = process.env): string {
  const custom = env.SES_DAILY_CAP_STATE_FILE?.trim();
  if (custom) return path.isAbsolute(custom) ? custom : path.join(process.cwd(), custom);
  return path.join(process.cwd(), DEFAULT_STATE_FILE);
}

export function readDailyCapState(env: NodeJS.ProcessEnv = process.env): SesDailyCapState {
  const today = utcDateKey();
  try {
    const raw = JSON.parse(fs.readFileSync(stateFilePath(env), 'utf8')) as SesDailyCapState;
    if (raw?.dateUtc === today && typeof raw.count === 'number' && raw.count >= 0) {
      return { dateUtc: today, count: raw.count };
    }
  } catch {
    // missing or corrupt — reset for today
  }
  return { dateUtc: today, count: 0 };
}

function writeDailyCapState(state: SesDailyCapState, env: NodeJS.ProcessEnv = process.env): void {
  fs.writeFileSync(stateFilePath(env), `${JSON.stringify(state)}\n`, 'utf8');
}

export function resolveDailyCap(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.SES_DAILY_CAP?.trim();
  if (!raw) return DEFAULT_SES_DAILY_CAP;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) {
    throw new Error(`SES_DAILY_CAP must be a positive integer (got ${JSON.stringify(raw)})`);
  }
  return n;
}

export class SesDailyCapExceededError extends Error {
  readonly dateUtc: string;
  readonly count: number;
  readonly cap: number;

  constructor(dateUtc: string, count: number, cap: number) {
    super(`SES daily cap reached (${count}/${cap} for UTC ${dateUtc})`);
    this.name = 'SesDailyCapExceededError';
    this.dateUtc = dateUtc;
    this.count = count;
    this.cap = cap;
  }
}

/** Reserve one send slot; persists before the SES API call. */
export function reserveDailySendSlot(env: NodeJS.ProcessEnv = process.env): SesDailyCapState {
  const cap = resolveDailyCap(env);
  const state = readDailyCapState(env);
  if (state.count >= cap) {
    throw new SesDailyCapExceededError(state.dateUtc, state.count, cap);
  }
  const next = { dateUtc: state.dateUtc, count: state.count + 1 };
  writeDailyCapState(next, env);
  return next;
}

/** Undo a reservation when SendEmail fails after reserveDailySendSlot. */
export function releaseDailySendSlot(env: NodeJS.ProcessEnv = process.env): SesDailyCapState {
  const state = readDailyCapState(env);
  const next = { dateUtc: state.dateUtc, count: Math.max(0, state.count - 1) };
  writeDailyCapState(next, env);
  return next;
}

export function dailyCapStatus(env: NodeJS.ProcessEnv = process.env): {
  dateUtc: string;
  count: number;
  cap: number;
  remaining: number;
} {
  const cap = resolveDailyCap(env);
  const state = readDailyCapState(env);
  return {
    dateUtc: state.dateUtc,
    count: state.count,
    cap,
    remaining: Math.max(0, cap - state.count),
  };
}