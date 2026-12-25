export const MAX_BUFFER_RETRY_DELAY_MS = 30_000;
export const BUFFER_QUOTA_EXHAUSTED_RETRY_AFTER_SEC = 60;

export function parseRetryAfterSeconds(res: Response): number {
  const raw = res.headers?.get?.('retry-after');
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function isBufferQuotaExhausted(res: Response): boolean {
  if (res.status !== 429) return false;
  const remaining = res.headers?.get?.('x-ratelimit-remaining') ?? res.headers?.get?.('ratelimit-remaining');
  const retryAfterSec = parseRetryAfterSeconds(res);
  return remaining === '0' || retryAfterSec > BUFFER_QUOTA_EXHAUSTED_RETRY_AFTER_SEC;
}

export function formatBufferRateLimitDetail(res: Response): string {
  const parts: string[] = [];
  const retryAfterSec = parseRetryAfterSeconds(res);
  if (retryAfterSec > 0) parts.push(`retry-after ${retryAfterSec}s`);
  const remaining = res.headers?.get?.('x-ratelimit-remaining') ?? res.headers?.get?.('ratelimit-remaining');
  const limit = res.headers?.get?.('x-ratelimit-limit') ?? res.headers?.get?.('ratelimit-limit');
  if (remaining !== null && remaining !== undefined && remaining !== '') {
    parts.push(limit ? `remaining ${remaining}/${limit}` : `remaining ${remaining}`);
  }
  const resetRaw = res.headers?.get?.('x-ratelimit-reset') ?? res.headers?.get?.('ratelimit-reset');
  const resetEpoch = Number(resetRaw);
  if (Number.isFinite(resetEpoch) && resetEpoch > 0) {
    const ms = resetEpoch > 1e12 ? resetEpoch : resetEpoch * 1000;
    parts.push(`resets ${new Date(ms).toISOString()}`);
  }
  return parts.length ? ` (${parts.join(', ')})` : '';
}

export function cappedBufferRetryDelayMs(
  res: Response,
  fallbackMs: number,
  maxMs = MAX_BUFFER_RETRY_DELAY_MS,
): number {
  const retryAfterMs = parseRetryAfterSeconds(res) * 1000;
  return Math.min(Math.max(retryAfterMs, fallbackMs), maxMs);
}
