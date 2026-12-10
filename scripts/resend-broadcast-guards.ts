/**
 * Shared guards for daily job-alert Resend broadcasts (duplicate send prevention).
 */

import fs from 'fs';
import path from 'path';

// Repo root in tsx scripts AND App Hosting runtime (import.meta.url is
// unreliable once Next bundles server code, so never derive paths from it).
const dataFile = (name: string) => path.join(process.cwd(), name);

/** ~5k+ subscribers — never use for daily job-alert broadcasts on the Free plan. */
export const RESEND_GENERAL_SEGMENT_ID = '2db4b31c-7b5b-46b9-b2b1-98ae142d289b';

/** Daily1000 keep-set (~1000 subscribed). Default broadcast target when env is unset. */
export const RESEND_DAILY1000_SEGMENT_ID = 'd707e197-265c-4029-9f94-304b6534857b';

export type BroadcastTarget = { segmentId: string; label: string };

/**
 * Resolve the sole Resend segment for job-alert broadcasts. No API discovery and no
 * General / first-segment fallback — env or Daily1000 default only.
 */
export function resolveBroadcastTarget(env: NodeJS.ProcessEnv = process.env): BroadcastTarget {
  const segmentId =
    env.RESEND_SEGMENT_ID?.trim() ||
    env.RESEND_AUDIENCE_ID?.trim() ||
    RESEND_DAILY1000_SEGMENT_ID;

  if (segmentId === RESEND_GENERAL_SEGMENT_ID) {
    throw new Error(
      `Refusing General segment (${RESEND_GENERAL_SEGMENT_ID}) for job alerts. Set RESEND_SEGMENT_ID to Daily1000 (${RESEND_DAILY1000_SEGMENT_ID}).`,
    );
  }

  const label =
    segmentId === RESEND_DAILY1000_SEGMENT_ID
      ? 'segment Daily1000'
      : `segment ${segmentId}`;
  return { segmentId, label };
}

export type ResendBroadcastRow = {
  id: string;
  name?: string;
  status?: string;
  sent_at?: string | null;
};

export type LastBroadcastSend = { dateUtc: string; broadcastId?: string; at?: string };

const LAST_SEND_FILE = dataFile('.resend-broadcast-last.json');

export function utcDateKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function jobAlertsBroadcastName(dateUtc = utcDateKey()): string {
  return `job-alerts ${dateUtc}`;
}

export function loadLastBroadcastSend(): LastBroadcastSend | null {
  try {
    const parsed = JSON.parse(fs.readFileSync(LAST_SEND_FILE, 'utf8')) as LastBroadcastSend;
    if (parsed?.dateUtc) return parsed;
  } catch {
    /* no prior send recorded */
  }
  return null;
}

export function saveLastBroadcastSend(broadcastId: string): void {
  const record: LastBroadcastSend = {
    dateUtc: utcDateKey(),
    broadcastId,
    at: new Date().toISOString(),
  };
  fs.writeFileSync(LAST_SEND_FILE, `${JSON.stringify(record)}\n`);
}

const ACTIVE_BROADCAST_STATUSES = new Set(['sent', 'queued', 'scheduled', 'pending']);

export function isJobAlertsBroadcastForDate(row: ResendBroadcastRow, dateUtc: string): boolean {
  const name = row.name?.trim() ?? '';
  return name === jobAlertsBroadcastName(dateUtc) || name.startsWith(`job-alerts ${dateUtc}`);
}

export async function listRecentBroadcasts(resendKey: string, limit = 50): Promise<ResendBroadcastRow[]> {
  const res = await fetch(`https://api.resend.com/broadcasts?limit=${limit}`, {
    headers: { Authorization: `Bearer ${resendKey}` },
  });
  if (!res.ok) {
    throw new Error(`broadcasts list failed: ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as { data?: ResendBroadcastRow[] };
  return json.data ?? [];
}

/** Live sends for this UTC day that should block another create(). */
export async function findActiveJobAlertsBroadcasts(
  resendKey: string,
  dateUtc = utcDateKey(),
): Promise<ResendBroadcastRow[]> {
  const rows = await listRecentBroadcasts(resendKey);
  return rows.filter((row) => {
    if (!isJobAlertsBroadcastForDate(row, dateUtc)) return false;
    const status = (row.status ?? '').toLowerCase();
    return ACTIVE_BROADCAST_STATUSES.has(status);
  });
}

export async function cancelQueuedBroadcast(resendKey: string, broadcastId: string): Promise<void> {
  const res = await fetch(`https://api.resend.com/broadcasts/${encodeURIComponent(broadcastId)}/cancel`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`broadcast cancel failed (${broadcastId}): ${res.status} ${body}`);
  }
}

/**
 * Paginated subscribed contact count in a segment (for preflight).
 * Stops early once stopAt is reached: a full 150k-contact walk takes
 * ~15 min and risks the job timeout; the gate only needs to know the
 * segment is healthy, not its exact size.
 */
export async function countSegmentContacts(
  resendKey: string,
  segmentId: string,
  maxPages = 3000,
  stopAt = Infinity,
): Promise<number> {
  let after: string | undefined;
  let total = 0;
  for (let page = 0; page < maxPages; page++) {
    const url = new URL(`https://api.resend.com/segments/${encodeURIComponent(segmentId)}/contacts`);
    url.searchParams.set('limit', '100');
    if (after) url.searchParams.set('after', after);
    const res = await fetch(url, { headers: { Authorization: `Bearer ${resendKey}` } });
    if (!res.ok) {
      throw new Error(`segment contacts failed: ${res.status} ${await res.text()}`);
    }
    const json = (await res.json()) as {
      data?: Array<{ id: string; unsubscribed?: boolean }>;
      has_more?: boolean;
    };
    const batch = json.data ?? [];
    total += batch.filter((c) => !c.unsubscribed).length;
    if (total >= stopAt) return total;
    if (!batch.length || !json.has_more) return total;
    after = batch[batch.length - 1]?.id;
    if (!after) return total;
  }
  return total;
}

export function minSegmentContactsThreshold(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.RESEND_MIN_SEGMENT_CONTACTS?.trim();
  if (raw) {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }
  return 500;
}

export function maxSegmentContactsThreshold(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.RESEND_MAX_SEGMENT_CONTACTS?.trim();
  if (raw) {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }
  return 1000;
}
