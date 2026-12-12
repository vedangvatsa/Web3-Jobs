/**
 * SES parallel job-alert recipient list + per-day send lock (separate from Resend Daily1000).
 */

import fs from 'fs';
import path from 'path';
import { loadSesJobAlertSuppressions } from '../../src/lib/ses-job-alerts-suppression';
import { utcDateKey } from '../resend-broadcast-guards';

const dataFile = (name: string) => path.join(process.cwd(), name);

const LAST_SES_FILE = dataFile('.ses-job-alerts-last.json');

export type SesJobAlertsLastSend = { dateUtc: string; recipientCount?: number; at?: string };

export function loadLastSesJobAlertSend(): SesJobAlertsLastSend | null {
  try {
    const parsed = JSON.parse(fs.readFileSync(LAST_SES_FILE, 'utf8')) as SesJobAlertsLastSend;
    if (parsed?.dateUtc) return parsed;
  } catch {
    /* none */
  }
  return null;
}

export function saveLastSesJobAlertSend(recipientCount: number): void {
  const record: SesJobAlertsLastSend = {
    dateUtc: utcDateKey(),
    recipientCount,
    at: new Date().toISOString(),
  };
  fs.writeFileSync(LAST_SES_FILE, `${JSON.stringify(record)}\n`);
}

function parseEmailLine(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;
  const email = trimmed.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error(`Invalid email in SES job-alerts list: ${JSON.stringify(trimmed)}`);
  }
  return email;
}

export function resolveSesJobAlertsRecipientsFile(env: NodeJS.ProcessEnv = process.env): string | null {
  const custom = env.SES_JOB_ALERTS_RECIPIENTS_FILE?.trim();
  if (custom) return path.isAbsolute(custom) ? custom : path.join(process.cwd(), custom);
  const defaultPath = path.join(process.cwd(), 'config', 'ses-job-alerts-recipients.txt');
  if (fs.existsSync(defaultPath)) return defaultPath;
  return null;
}

function ensureSesJobAlertsRecipientListFile(env: NodeJS.ProcessEnv): void {
  const filePath = resolveSesJobAlertsRecipientsFile(env);
  if (filePath && fs.existsSync(filePath)) {
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    let count = 0;
    for (const line of lines) {
      if (parseEmailLine(line)) count += 1;
    }
    if (count > 0) return;
  }
  if (!env.SES_JOB_ALERTS_RECIPIENTS_S3_URI?.trim()) return;
  // Deferred require keeps unit tests fast when S3 is unset.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { materializeRecipientsFile } = require('./ses-job-alerts-recipients-s3.mjs') as {
    materializeRecipientsFile: (e: NodeJS.ProcessEnv, out?: string) => boolean;
  };
  materializeRecipientsFile(env, filePath ?? undefined);
}

export function loadSesJobAlertsRecipients(env: NodeJS.ProcessEnv = process.env): string[] {
  ensureSesJobAlertsRecipientListFile(env);

  const inline = env.SES_JOB_ALERTS_RECIPIENTS?.trim();
  const fromEnv = inline
    ? inline.split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean)
  : [];

  const filePath = resolveSesJobAlertsRecipientsFile(env);
  const fromFile: string[] = [];
  if (filePath && fs.existsSync(filePath)) {
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const email = parseEmailLine(line);
      if (email) fromFile.push(email);
    }
  }

  const merged = [...fromEnv.map((e) => parseEmailLine(e)!), ...fromFile];
  const unique = [...new Set(merged)];

  // Default matches Gravatar core + supplement from remaining Resend CSV (~20k).
  const maxRaw = env.SES_JOB_ALERTS_MAX_RECIPIENTS?.trim() || '20000';
  const max = Number.parseInt(maxRaw, 10);
  if (!Number.isFinite(max) || max < 1) {
    throw new Error(`SES_JOB_ALERTS_MAX_RECIPIENTS must be a positive integer (got ${JSON.stringify(maxRaw)})`);
  }
  if (unique.length > max) {
    throw new Error(
      `SES job-alerts recipient list has ${unique.length} addresses (max ${max}). Trim the list or raise SES_JOB_ALERTS_MAX_RECIPIENTS.`,
    );
  }
  const suppressed = loadSesJobAlertSuppressions(env);
  return unique.filter((e) => !suppressed.has(e));
}

export function sesJobAlertsListConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  try {
    return loadSesJobAlertsRecipients(env).length > 0;
  } catch {
    return false;
  }
}