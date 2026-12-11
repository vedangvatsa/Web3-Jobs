/**
 * SES account-level suppression list (bounces, complaints, manual/opt-out).
 * Keeps parity with `.ses-job-alerts-suppressions.json` for job-alert sends.
 */

import {
  ListSuppressedDestinationsCommand,
  PutSuppressedDestinationCommand,
  SESv2Client,
  type SuppressionListReason,
} from '@aws-sdk/client-sesv2';
import { addSesJobAlertSuppression, loadSesJobAlertSuppressions } from '@/lib/ses-job-alerts-suppression';

const DEFAULT_REGION = 'ap-southeast-2';

function resolveRegion(env: NodeJS.ProcessEnv): string {
  return env.AWS_REGION?.trim() || env.SES_REGION?.trim() || DEFAULT_REGION;
}

function clientFor(env: NodeJS.ProcessEnv): SESv2Client {
  return new SESv2Client({ region: resolveRegion(env) });
}

export type SesPermanentSuppressionReason = 'BOUNCE' | 'COMPLAINT' | 'UNSUBSCRIBE';

export async function putSesAccountSuppression(
  email: string,
  reason: SesPermanentSuppressionReason,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  const sesReason: SuppressionListReason | null =
    reason === 'COMPLAINT' ? 'COMPLAINT' : reason === 'BOUNCE' ? 'BOUNCE' : null;
  if (!sesReason) return;
  try {
    await clientFor(env).send(
      new PutSuppressedDestinationCommand({
        EmailAddress: normalized,
        Reason: sesReason,
      }),
    );
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === 'AlreadyExistsException') return;
    console.warn('[ses-account-suppression] PutSuppressedDestination failed:', (err as Error)?.message || err);
  }
}

/** Merge every address on the SES account suppression list into the local job-alerts file. */
export async function syncSesAccountSuppressionsToLocalFile(env: NodeJS.ProcessEnv = process.env): Promise<number> {
  const existing = loadSesJobAlertSuppressions(env);
  let added = 0;
  let nextToken: string | undefined;
  const client = clientFor(env);
  do {
    const out = await client.send(
      new ListSuppressedDestinationsCommand({
        PageSize: 100,
        NextToken: nextToken,
      }),
    );
    for (const item of out.SuppressedDestinationSummaries ?? []) {
      const addr = item.EmailAddress?.trim().toLowerCase();
      if (!addr || existing.has(addr)) continue;
      addSesJobAlertSuppression(addr, env);
      existing.add(addr);
      added += 1;
    }
    nextToken = out.NextToken;
  } while (nextToken);
  return added;
}

export async function recordSesJobAlertPermanentSuppression(
  email: string,
  reason: SesPermanentSuppressionReason,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  addSesJobAlertSuppression(email, env);
  await putSesAccountSuppression(email, reason, env);
}