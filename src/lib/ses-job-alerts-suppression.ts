/**
 * Opt-outs for the SES parallel job-alert list (independent of Resend contacts).
 */

import fs from 'fs';
import path from 'path';

const DEFAULT_FILE = '.ses-job-alerts-suppressions.json';

function resolvePath(env: NodeJS.ProcessEnv = process.env): string {
  const custom = env.SES_JOB_ALERTS_SUPPRESSIONS_FILE?.trim();
  if (custom) return path.isAbsolute(custom) ? custom : path.join(process.cwd(), custom);
  return path.join(process.cwd(), DEFAULT_FILE);
}

export function loadSesJobAlertSuppressions(env: NodeJS.ProcessEnv = process.env): Set<string> {
  const file = resolvePath(env);
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as string[];
    if (Array.isArray(parsed)) {
      return new Set(parsed.map((e) => String(e).trim().toLowerCase()).filter(Boolean));
    }
  } catch {
    /* none */
  }
  return new Set();
}

export function isSesJobAlertSuppressed(email: string, env: NodeJS.ProcessEnv = process.env): boolean {
  return loadSesJobAlertSuppressions(env).has(email.trim().toLowerCase());
}

export function addSesJobAlertSuppression(email: string, env: NodeJS.ProcessEnv = process.env): void {
  const normalized = email.trim().toLowerCase();
  const file = resolvePath(env);
  const set = loadSesJobAlertSuppressions(env);
  if (set.has(normalized)) return;
  set.add(normalized);
  fs.writeFileSync(file, `${JSON.stringify([...set].sort())}\n`);
}