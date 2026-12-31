#!/usr/bin/env npx tsx
/**
 * Automated Social Job Opening Poster (X, Threads, Bluesky, Farcaster, LinkedIn & Facebook)
 *
 * Posting Strategy:
 *   - Instagram uses post-job-videos.ts exclusively, with two Reels per slot and six per day.
 *   - LinkedIn, X, Bluesky, Farcaster, Facebook, Threads: Pure link preview cards (no image uploads).
 *     Posts the clean job URL with platform suffix so native crawlers unfurl og:image, title, and description.
 *
 * Posts verified job openings to social networks in the exact format:
 *
 *   Company is hiring role
 *
 *   https://hashtagweb3.com/<slug>/x      (for X via Buffer)
 *   https://hashtagweb3.com/<slug>/fc     (for Farcaster)
 *   Company is hiring role: https://hashtagweb3.com/<slug>/th     (for Threads)
 *   Company is hiring role: https://hashtagweb3.com/<slug>/bsky   (for Bluesky)
 *   Company is hiring role: https://hashtagweb3.com/<slug>/li     (for LinkedIn via Buffer)
 *   Company is hiring role: https://hashtagweb3.com/<slug>/fb     (for Facebook Page via Meta Graph API)
 *
 * Features:
 *   - Automatically cycles through active, high-quality jobs
 *   - Verifies dynamic OG image availability prior to posting
 *   - Strips social suffix to automatically append UTM tracking (e.g. utm_source=facebook)
 *   - Tracks posted slugs in scripts/social/jobs-social-posted.json to prevent repeats
 *   - Supports --dry-run for zero-risk testing without making API calls
 *
 * Usage:
 *   npx tsx scripts/social/post-job-openings.ts --platform x --dry-run
 *   npx tsx scripts/social/post-job-openings.ts --platform threads --dry-run
 *   npx tsx scripts/social/post-job-openings.ts --platform bluesky --dry-run
 *   npx tsx scripts/social/post-job-openings.ts --platform farcaster --dry-run
 *
 * Farcaster targets (env):
 *   FARCASTER_CHANNEL_IDS — comma-separated channel ids (default: jobs), e.g. jobs,web3
 *   FARCASTER_POST_TO_PROFILE — also cast to main profile feed (default: true; set false to disable)
 *   npx tsx scripts/social/post-job-openings.ts --platform linkedin --dry-run
 *   npx tsx scripts/social/post-job-openings.ts --platform facebook --dry-run
 *   npx tsx scripts/social/post-job-openings.ts --platform all --dry-run
 *   npx tsx scripts/social/post-job-openings.ts --platform all
 */

import * as path from 'path';
import dotenv from 'dotenv';
import { BufferXClient, BUFFER_X_CHANNEL_ID, BUFFER_X_ACCOUNT } from './buffer-x';
import { linkedInTargets, activeLinkedInTargets, hasLinkedInReceipt, type LinkedInTarget } from './linkedin-targets';
import { verifyLinkedInBuffer } from './job-linkedin-verification';
export { verifyLinkedInBuffer } from './job-linkedin-verification';
import { PersonalLinkedInClient, personalLinkedInConfig } from './linkedin-personal';
import { buildUniqueJobMetaDescription } from '../../src/lib/job-guides';
import { ensureDescriptionShardLoaded } from '../../src/lib/job-description-shard-loader';
import { sanitizeCompanyForSocial, shortenJobTitleForSocial } from '../../src/lib/social-share-constants.mjs';
import { buildJobOgImageUrl, SITE_URL } from '../../src/lib/job-og';
import { isJobAgeEligible } from '../../src/lib/job-age-policy.mjs';
import { assertPublishableJob, loadPublishedJobs, MAX_PREFLIGHT_CANDIDATES } from '../lib/job-publish-guard.mjs';
import { createSocialStateStore, deliverSocialPost, hasVerifiedPostReceipt, SocialStateError, type SocialState, type SocialHistoryEntry } from './job-social-state';
import { createJobSocialSlotGuard } from './job-social-slot';

// Load environment variables
const rootDir = path.resolve(__dirname, '../../');
dotenv.config({ path: path.join(rootDir, '.env') });
dotenv.config({ path: path.join(rootDir, '.env.local'), override: true });

interface Job {
  id?: string;
  slug: string;
  title: string;
  company: string;
  location?: string;
  department?: string | { name?: string };
  link: string;
  date?: string;
  active?: boolean;
}

const SOCIAL_PLATFORMS = ['x', 'threads', 'bluesky', 'farcaster', 'linkedin', 'facebook'] as const;
type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

function buildSocialShareUrl(slug: string, suffix: string): string {
  return `${SITE_URL}/${slug}/${suffix}`;
}

function isRemotePreferredJob(job: Job): boolean {
  const workplace = String(job.workplaceType || '').trim().toLowerCase();
  const location = String(job.location || '').trim().toLowerCase();
  if (workplace === 'hybrid' || workplace === 'on-site' || workplace === 'onsite') return false;
  if (workplace === 'remote') return true;
  if (/\bhybrid\b/.test(location)) return false;
  return Boolean(job.isRemote) || /\bremote\b/.test(location);
}

function jobDayKey(job: Job): number {
  const ms = Date.parse(String(job.date || ''));
  return Number.isFinite(ms) ? Math.floor(ms / 86_400_000) : 0;
}

function jobTimestamp(job: Job): number {
  const ms = Date.parse(String(job.date || ''));
  return Number.isFinite(ms) ? ms : 0;
}

async function loadJobs(): Promise<Job[]> {
  const raw: Job[] = await loadPublishedJobs();
  let removedSlugs = new Set<string>();
  try {
    const removed = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../content/removed-job-paths.json'), 'utf8'));
    if (Array.isArray(removed)) removedSlugs = new Set(removed.map(String));
  } catch { /* Optional tombstone list */ }
  return raw
    .filter((j) => {
      if (!isJobAgeEligible(j)) return false;
      if (!j.slug || !j.title || !j.company || !j.link) return false;
      if (removedSlugs.has(j.slug)) return false;
      const titleLower = j.title.toLowerCase();
      if (
        titleLower.includes('general application') ||
        titleLower.includes('talent pool') ||
        titleLower.includes('speculative') ||
        titleLower.includes('future opportunities')
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dayDiff = jobDayKey(b) - jobDayKey(a);
      if (dayDiff !== 0) return dayDiff;
      const remoteDiff = Number(isRemotePreferredJob(b)) - Number(isRemotePreferredJob(a));
      if (remoteDiff !== 0) return remoteDiff;
      return jobTimestamp(b) - jobTimestamp(a);
    });
}

function isSocialPlatform(platform: string): platform is SocialPlatform {
  return (SOCIAL_PLATFORMS as readonly string[]).includes(platform);
}

function verifiedPlatformsForSlug(state: SocialState, slug: string): Set<SocialPlatform> {
  const platforms = new Set<SocialPlatform>();
  for (const entry of state.history) {
    if (
      entry.slug === slug &&
      isSocialPlatform(entry.platform) &&
      entry.platform !== 'farcaster' &&
      entry.platform !== 'linkedin' &&
      hasVerifiedPostReceipt(entry) &&
      !(entry.platform === 'threads' && state.pendingSlugs.includes(slug) && entry.verification !== 'verified')
    ) {
      platforms.add(entry.platform);
    }
  }
  if (isFarcasterComplete(state, slug)) {
    platforms.add('farcaster');
  }
  if (activeLinkedInTargets().every((target) => hasLinkedInReceipt(state.history, slug, target))) {
    platforms.add('linkedin');
  }
  return platforms;
}

function publishableRequestedPlatforms(
  state: SocialState,
  slug: string,
  requested: readonly SocialPlatform[],
): SocialPlatform[] {
  const verified = verifiedPlatformsForSlug(state, slug);
  const blocked = new Set(state.history.filter(entry => entry.slug === slug && entry.verification && entry.verification !== 'verified').map(entry => entry.platform));
  return requested.filter((name) => !verified.has(name) && !blocked.has(name));
}

function findPendingJob(
  state: SocialState,
  jobs: Job[],
  requestedPlatforms: readonly SocialPlatform[],
): Job | null {
  for (const slug of state.pendingSlugs) {
    const job = jobs.find((entry) => entry.slug === slug);
    if (!job) continue;
    const missing = publishableRequestedPlatforms(state, job.slug, requestedPlatforms);
    if (missing.length === 0) continue;
    return job;
  }
  return null;
}

function isFreshRotationJob(state: SocialState, slug: string, postedSet: Set<string>): boolean {
  if (postedSet.has(slug)) return false;
  // Partially posted pending jobs (e.g. LinkedIn done, Facebook missing) must
  // not be treated as fresh rotations or LinkedIn/Facebook stay skipped forever.
  return !state.history.some(entry => entry.slug === slug);
}

function pickNextUnpostedJob(
  jobs: Job[],
  state: SocialState,
  postedSet: Set<string>,
): Job | null {
  const totalJobs = jobs.length;
  const lastPostedCompany = state.history.length > 0
    ? state.history[state.history.length - 1].company.toLowerCase()
    : null;

  for (let i = 0; i < totalJobs; i++) {
    const candidate = jobs[i];
    if (
      isFreshRotationJob(state, candidate.slug, postedSet) &&
      candidate.company.toLowerCase() !== lastPostedCompany
    ) {
      state.lastIndex = (i + 1) % totalJobs;
      return candidate;
    }
  }
  for (let i = 0; i < totalJobs; i++) {
    const candidate = jobs[i];
    if (isFreshRotationJob(state, candidate.slug, postedSet)) {
      state.lastIndex = (i + 1) % totalJobs;
      return candidate;
    }
  }
  return null;
}

function isSlugComplete(state: SocialState, slug: string): boolean {
  const verifiedPlatforms = verifiedPlatformsForSlug(state, slug);
  return SOCIAL_PLATFORMS.every((platform) => verifiedPlatforms.has(platform));
}

function markSlugPending(state: SocialState, slug: string): boolean {
  let changed = false;
  if (!state.pendingSlugs.includes(slug)) {
    state.pendingSlugs.push(slug);
    changed = true;
  }
  if (state.postedSlugs.includes(slug)) {
    state.postedSlugs = state.postedSlugs.filter((value) => value !== slug);
    changed = true;
  }
  return changed;
}

function markSlugComplete(state: SocialState, slug: string): boolean {
  let changed = false;
  if (state.pendingSlugs.includes(slug)) {
    state.pendingSlugs = state.pendingSlugs.filter((value) => value !== slug);
    changed = true;
  }
  if (!state.postedSlugs.includes(slug)) {
    state.postedSlugs.push(slug);
    changed = true;
  }
  return changed;
}

function reconcileCompletedPendingSlugs(state: SocialState): boolean {
  let changed = false;
  for (const slug of [...state.pendingSlugs]) {
    if (isSlugComplete(state, slug) && markSlugComplete(state, slug)) {
      changed = true;
    }
  }
  return changed;
}

const BUFFER_RECONCILE_MAX_AGE_MS = 48 * 60 * 60 * 1000;

function isWithinReconcileWindow(postedAt?: string, now = Date.now()): boolean {
  const ts = Date.parse(postedAt || '');
  return Number.isFinite(ts) && now - ts <= BUFFER_RECONCILE_MAX_AGE_MS;
}

function xBufferClient(): BufferXClient {
  return new BufferXClient(process.env.BUFFER_ACCESS_TOKEN || '', process.env.BUFFER_X_CHANNEL_ID || BUFFER_X_CHANNEL_ID);
}

async function reconcilePendingXPosts(state: SocialState, save: () => Promise<void>, targetSlug?: string | null): Promise<void> {
  const client = xBufferClient();
  let skippedStale = 0;
  for (const entry of state.history) {
    if (entry.platform !== 'x' || entry.provider !== 'buffer' || entry.verification !== 'pending') continue;
    if (entry.slug !== targetSlug && !isWithinReconcileWindow(entry.postedAt)) {
      skippedStale++;
      continue;
    }
    try {
      if (!entry.postId || !entry.expectedText) throw new Error('Pending Buffer X receipt is incomplete');
      entry.permalink = await client.verify(entry.postId, entry.expectedText, 1);
      entry.verification = 'verified';
      await save();
      console.log(`X post confirmed through Buffer: ${entry.permalink}`);
    } catch (error) {
      if (error instanceof SocialStateError) throw error;
      const message = (error as Error).message;
      console.warn(`X receipt remains pending for ${entry.slug}: ${message}`);
      if (/\b429\b/.test(message)) {
        console.warn('Buffer rate limited during X reconciliation; skipping remaining X lookups this run so LinkedIn can use the quota.');
        break;
      }
    }
  }
  if (skippedStale > 0) {
    console.log(`Skipped polling ${skippedStale} stale pending Buffer X receipt(s) older than 48h to preserve API quota.`);
  }
}

function getThreadsCredentials() {
  const accessToken = process.env.THREADS_ACCESS_TOKEN;
  const threadsUserId = process.env.THREADS_USER_ID;

  if (!accessToken || !threadsUserId) {
    throw new Error('Threads credentials missing (THREADS_ACCESS_TOKEN, THREADS_USER_ID)');
  }

  return { accessToken, threadsUserId };
}

interface ThreadsAccount {
  id: string;
  username: string;
}

interface ThreadsPost {
  id: string;
  permalink: string;
  username: string;
  text: string;
}

interface ThreadsPostExpectation {
  slug: string;
  company: string;
  title: string;
  expectedText?: string;
}

async function getThreadsAccount(accessToken: string): Promise<ThreadsAccount> {
  const response = await fetch('https://graph.threads.net/v1.0/me?fields=id,username', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = (await response.json()) as { id?: string; username?: string; error?: unknown };
  if (!response.ok || !data.id || !data.username) {
    throw new Error(`Threads account lookup failed: ${JSON.stringify(data.error || data)}`);
  }
  return { id: data.id, username: data.username };
}

function hasExpectedThreadsPostText(text: string, expected: ThreadsPostExpectation): boolean {
  if (expected.expectedText && text === expected.expectedText) return true;

  const displayCompany = sanitizeCompanyForSocial(expected.company);
  const prefix = `${displayCompany} is hiring ${shortenJobTitleForSocial(expected.title)}: `;
  if (!text.startsWith(prefix)) return false;
  try {
    const url = new URL(text.slice(prefix.length).trim());
    return url.origin === new URL(SITE_URL).origin && url.pathname === `/${expected.slug}/th`;
  } catch {
    return false;
  }
}

async function verifyThreadsPost(mediaId: string, expected: ThreadsPostExpectation): Promise<ThreadsPost> {
  const { accessToken, threadsUserId } = getThreadsCredentials();
  const account = await getThreadsAccount(accessToken);
  if (account.id !== threadsUserId) {
    throw new Error(`Threads account mismatch: configured ${threadsUserId}, token belongs to ${account.id} (@${account.username})`);
  }

  let lastError = 'post did not become visible';
  for (let attempt = 1; attempt <= 6; attempt++) {
    const response = await fetch(
      `https://graph.threads.net/v1.0/${mediaId}?fields=id,permalink,username,text&access_token=${encodeURIComponent(accessToken)}`
    );
    const data = (await response.json()) as { id?: string; permalink?: string; username?: string; text?: string; error?: unknown };
    if (
      response.ok &&
      data.id === mediaId &&
      data.permalink &&
      data.username === account.username &&
      data.text &&
      hasExpectedThreadsPostText(data.text, expected)
    ) {
      return { id: data.id, permalink: data.permalink, username: data.username, text: data.text };
    }
    lastError = JSON.stringify(data.error || data);
    if (attempt < 6) await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  throw new Error(`Threads post ${mediaId} could not be verified: ${lastError}`);
}

async function reconcilePendingThreadsPosts(state: SocialState, save: () => Promise<void>): Promise<void> {
  const pendingSlugs = new Set(state.pendingSlugs);
  const pending = state.history.filter((entry) => (
    entry.platform === 'threads' &&
    entry.postId &&
    (entry.verification === 'pending' || (pendingSlugs.has(entry.slug) && !entry.verification))
  ));
  if (pending.length === 0) return;

  for (const entry of pending) {
    try {
      const verified = await verifyThreadsPost(entry.postId!, {
        slug: entry.slug,
        company: entry.company,
        title: entry.title,
        expectedText: entry.expectedText,
      });
      entry.permalink = verified.permalink;
      entry.account = verified.username;
      entry.expectedText = verified.text;
      entry.verification = 'verified';
      await save();
      console.log(`Recovered pending Threads post: ${verified.permalink}`);
    } catch (error) {
      if (error instanceof SocialStateError) throw error;
      if (entry.verification !== 'pending') {
        entry.verification = 'pending';
        await save();
      }
      console.warn(`Threads post ${entry.postId} remains pending: ${(error as Error).message}`);
    }
  }
}

export async function postToThreads(text: string, linkAttachment: string, beforeSend: () => Promise<void>, checkpoint?: (fields: {containerId: string}) => Promise<void>): Promise<string> {
  const { accessToken, threadsUserId } = getThreadsCredentials();
  const account = await getThreadsAccount(accessToken);
  if (account.id !== threadsUserId) {
    throw new Error(`Threads account mismatch: configured ${threadsUserId}, token belongs to ${account.id} (@${account.username})`);
  }

  const urlParams = new URLSearchParams();
  urlParams.append('access_token', accessToken);
  urlParams.append('media_type', 'TEXT');
  urlParams.append('text', text);

  if (linkAttachment) {
    urlParams.append('link_attachment', linkAttachment);
  }

  // Step 1: Create media container (text post with native link attachment)
  await beforeSend();
  const createRes = await fetch(`https://graph.threads.net/v1.0/${threadsUserId}/threads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: urlParams.toString(),
  });

  if (!createRes.ok) {
    const err = await createRes.text();
    throw new Error(`Threads container creation failed: ${createRes.status} ${err}`);
  }

  const containerData = (await createRes.json()) as { id?: string };
  const containerId = containerData.id;
  if (!containerId) throw new Error('Threads container creation response did not include an ID');
  await checkpoint?.({containerId});

  // Wait 3 seconds for Meta container processing
  await new Promise((resolve) => setTimeout(resolve, 3000));

  // Step 2: Publish media container
  await beforeSend();
  const publishRes = await fetch(`https://graph.threads.net/v1.0/${threadsUserId}/threads_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      creation_id: containerId,
      access_token: accessToken,
    }).toString(),
  });

  if (!publishRes.ok) {
    const err = await publishRes.text();
    throw new Error(`Threads publish failed: ${publishRes.status} ${err}`);
  }

  const { id: mediaId } = await publishRes.json();
  if (!mediaId) throw new Error('Threads publish response did not include a media ID');
  return mediaId;
}

// ── Bluesky / AT Protocol ──

export async function postToBluesky(
  text: string,
  linkUrl: string,
  ogImageUrl: string,
  company: string,
  title: string,
  description: string | undefined,
  beforeSend: () => Promise<void>,
): Promise<string> {
  await beforeSend();
  const handle = process.env.BLUESKY_HANDLE || 'hashtagweb3.bsky.social';
  const appPassword = process.env.BLUESKY_APP_PASSWORD;

  if (!appPassword) {
    throw new Error('Bluesky credentials missing (BLUESKY_APP_PASSWORD)');
  }

  // 1. Create ATProto session
  const sessionRes = await fetch('https://bsky.social/xrpc/com.atproto.server.createSession', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: handle, password: appPassword }),
  });

  if (!sessionRes.ok) {
    throw new Error(`Bluesky auth failed: ${await sessionRes.text()}`);
  }

  const session = (await sessionRes.json()) as any;
  const { accessJwt, did } = session;

  // 2. Fetch OG image and upload as blob to Bluesky for rich link card thumbnail
  let imageBlob: any = null;
  try {
    const imgRes = await fetch(ogImageUrl);
    if (imgRes.ok) {
      const buffer = await imgRes.arrayBuffer();
      await beforeSend();
      const uploadRes = await fetch('https://bsky.social/xrpc/com.atproto.repo.uploadBlob', {
        method: 'POST',
        headers: {
          'Content-Type': 'image/png',
          Authorization: `Bearer ${accessJwt}`,
        },
        body: new Uint8Array(buffer),
      });

      if (uploadRes.ok) {
        const uploadData = (await uploadRes.json()) as any;
        imageBlob = uploadData.blob;
      }
    }
  } catch (err) {
    console.warn('Failed to upload image blob to Bluesky:', (err as Error).message);
  }

  // 3. Parse facets for clickable links in Bluesky
  const facets: any[] = [];
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  let match;
  while ((match = urlRegex.exec(text)) !== null) {
    const byteStart = new TextEncoder().encode(text.substring(0, match.index)).length;
    const byteEnd = byteStart + new TextEncoder().encode(match[0]).length;
    facets.push({
      index: { byteStart, byteEnd },
      features: [{ $type: 'app.bsky.richtext.facet#link', uri: match[0] }],
    });
  }

  // 4. Create post record with interactive external link card
  const record: any = {
    $type: 'app.bsky.feed.post',
    text,
    createdAt: new Date().toISOString(),
  };

  if (facets.length > 0) record.facets = facets;

  if (imageBlob) {
    record.embed = {
      $type: 'app.bsky.embed.external',
      external: {
        uri: linkUrl,
        title: `${sanitizeCompanyForSocial(company)} is hiring ${shortenJobTitleForSocial(title)}`,
        description: description || `Apply now for ${shortenJobTitleForSocial(title)} at ${company} on Hashtag Web3`,
        thumb: imageBlob,
      },
    };
  }

  await beforeSend();
  const postRes = await fetch('https://bsky.social/xrpc/com.atproto.repo.createRecord', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessJwt}`,
    },
    body: JSON.stringify({
      repo: did,
      collection: 'app.bsky.feed.post',
      record,
    }),
  });

  if (!postRes.ok) {
    throw new Error(`Bluesky post failed: ${await postRes.text()}`);
  }

  const postData = (await postRes.json()) as { uri?: unknown };
  if (typeof postData.uri !== 'string' || !postData.uri.startsWith('at://')) {
    throw new Error(`Bluesky post response did not include a valid URI: ${JSON.stringify(postData)}`);
  }
  return postData.uri;
}

// ── Farcaster / Neynar ──

interface FarcasterCastTarget {
  /** Stable key stored in history.account for idempotent retries. */
  key: string;
  /** Omit for main profile feed; set for channel casts (e.g. jobs → /jobs). */
  channelId?: string;
}

/**
 * Full static set of top Farcaster channels to maximize reach on every job cast.
 * Includes major general Web3, hiring, builder, developer, and ecosystem hubs.
 */
const DEFAULT_FARCASTER_CHANNELS = [
  'jobs',
  'web3',
  'bounties',
  'crypto',
  'dev',
  'developers',
  'build',
  'founders',
  'base',
  'ethereum',
  'solana',
  'defi',
  'ai',
  'product',
  'design',
  'growth',
].join(',');

function parseFarcasterCastTargets(): FarcasterCastTarget[] {
  const targets: FarcasterCastTarget[] = [];
  const postProfile = process.env.FARCASTER_POST_TO_PROFILE !== 'false';
  if (postProfile) {
    targets.push({ key: 'profile' });
  }

  const raw = process.env.FARCASTER_CHANNEL_IDS ?? DEFAULT_FARCASTER_CHANNELS;
  const seen = new Set<string>();

  for (const part of raw.split(',')) {
    const clean = part.trim().toLowerCase().replace(/^\//, '');
    if (!clean) continue;
    const key = `channel:${clean}`;
    if (seen.has(key)) continue;
    seen.add(key);
    targets.push({ key, channelId: clean });
  }

  return targets;
}

function farcasterTargetLabel(target: FarcasterCastTarget): string {
  return target.channelId ? `/${target.channelId}` : 'main profile';
}

function isFarcasterTargetVerified(state: SocialState, slug: string, target: FarcasterCastTarget): boolean {
  for (const entry of state.history) {
    if (entry.slug !== slug || entry.platform !== 'farcaster' || !hasVerifiedPostReceipt(entry)) {
      continue;
    }
    const account = entry.account ?? 'legacy';
    if (account === target.key) return true;
    // Runs before multi-target support: single cast to /jobs only.
    if (account === 'legacy' && target.key === 'channel:jobs') return true;
  }
  return false;
}

function isFarcasterComplete(state: SocialState, slug: string): boolean {
  const targets = parseFarcasterCastTargets();
  if (targets.length === 0) return true;
  return targets.every((target) => isFarcasterTargetVerified(state, slug, target));
}

export async function postToFarcaster(
  text: string,
  linkUrl: string,
  channelId: string | undefined,
  beforeSend: () => Promise<void>,
): Promise<string> {
  const apiKey = process.env.NEYNAR_API_KEY;
  const signerUuid = process.env.FARCASTER_SIGNER_UUID;

  if (!apiKey) {
    throw new Error('Neynar API key missing (NEYNAR_API_KEY)');
  }
  if (!signerUuid) {
    throw new Error('Farcaster Signer UUID missing (FARCASTER_SIGNER_UUID)');
  }

  const payload: any = {
    signer_uuid: signerUuid,
    text,
    embeds: [
      { url: linkUrl },
    ],
  };

  if (channelId) {
    payload.channel_id = channelId;
  }

  await beforeSend();
  const res = await fetch('https://api.neynar.com/v2/farcaster/cast', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Farcaster cast failed: ${res.status} ${err}`);
  }

  const data = (await res.json()) as { cast?: { hash?: unknown } };
  const castHash = data.cast?.hash;
  if (typeof castHash !== 'string' || !/^0x[0-9a-f]+$/i.test(castHash)) {
    throw new Error(`Farcaster response did not include a valid cast hash: ${JSON.stringify(data)}`);
  }
  return castHash;
}

// ── LinkedIn / Buffer ──

import {
  cappedBufferRetryDelayMs,
  formatBufferRateLimitDetail,
  isBufferQuotaExhausted,
} from './buffer-rate-limit';

const BUFFER_GRAPHQL_URL = 'https://api.buffer.com/graphql';
const verifiedBufferChannels = new Map<string, boolean>();
let bufferQuotaExhaustedThisRun = false;

async function bufferGraphqlRequest(
  token: string,
  body: Record<string, unknown>,
  attempts = 6,
  sleepMs = 5000,
): Promise<Response> {
  let last: Response | undefined;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const res = await fetch(BUFFER_GRAPHQL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    if (res.ok || (res.status !== 429 && res.status !== 503)) return res;
    last = res;
    if (isBufferQuotaExhausted(res)) {
      bufferQuotaExhaustedThisRun = true;
      console.warn(`Buffer API quota exhausted: HTTP 429${formatBufferRateLimitDetail(res)}; failing fast without sleeping.`);
      return res;
    }
    const delayMs = cappedBufferRetryDelayMs(res, sleepMs * (attempt + 1));
    if (attempt + 1 < attempts) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return last!;
}

export async function postToLinkedInBuffer(
  target: LinkedInTarget,
  text: string,
  link: { url: string; title?: string; description?: string; thumbnail?: string },
  beforeSend: () => Promise<void>,
): Promise<string> {
  const token = process.env.BUFFER_ACCESS_TOKEN;
  const channelId = target.channelId;

  if (!token) {
    throw new Error('Buffer Access Token missing (BUFFER_ACCESS_TOKEN)');
  }
  if (!channelId) {
    throw new Error('Buffer LinkedIn Channel ID missing (BUFFER_LINKEDIN_CHANNEL_ID)');
  }

  const cacheKey = `${channelId}:${target.name}`;
  if (!verifiedBufferChannels.has(cacheKey)) {
    const channelResponse = await bufferGraphqlRequest(token, {
      query: 'query LinkedInChannel($id: ChannelId!) { channel(input: {id: $id}) { id name service } }',
      variables: { id: channelId },
    });
    if (!channelResponse.ok) {
      const detail = channelResponse.status === 429 ? formatBufferRateLimitDetail(channelResponse) : '';
      throw new Error(`Buffer channel check failed: HTTP ${channelResponse.status}${detail}`);
    }
    const channelData = await channelResponse.json();
    const channel = channelData.data?.channel;
    if (channelData.errors?.length || channel?.id !== channelId || channel?.service !== 'linkedin' || channel?.name !== target.name) {
      throw new Error(`Buffer channel does not match LinkedIn ${target.label}`);
    }
    verifiedBufferChannels.set(cacheKey, true);
  }

  // Pure link post: Buffer passes text containing the link to LinkedIn.
  // An explicit linkAttachment (resolved title/description/thumbnail) makes
  // LinkedIn render the card deterministically instead of depending on its
  // async scraper visiting the URL later (which fails during our deploys and
  // is then cached missing for days).
  const input: any = {
    channelId,
    text,
    schedulingType: 'automatic',
    mode: 'shareNow',
  };
  if (link && link.url) {
    input.metadata = {
      linkedin: {
        linkAttachment: {
          url: link.url,
          ...(link.title ? { title: link.title } : {}),
          ...(link.description ? { description: link.description } : {}),
          ...(link.thumbnail ? { thumbnail: { url: link.thumbnail } } : {}),
        },
      },
    };
  }

  const query = `
    mutation CreatePost($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess {
          post {
            id
          }
        }
        ... on MutationError {
          message
        }
      }
    }
  `;

  await beforeSend();
  const res = await bufferGraphqlRequest(token, { query, variables: { input } });

  if (!res.ok) {
    const detail = res.status === 429 ? formatBufferRateLimitDetail(res) : '';
    throw new Error(`Buffer LinkedIn ${target.label} request failed: HTTP ${res.status}${detail}`);
  }
  const data = await res.json();
  if (data.errors) {
    throw new Error(`Buffer GraphQL error: ${JSON.stringify(data.errors)}`);
  }

  const result = data.data?.createPost;
  if (result?.post?.id) {
    return result.post.id;
  }
  throw new Error(`Buffer post creation failed: ${result?.message || 'unknown error'}`);
}

const LINKEDIN_BOT_UA = 'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient)';

async function reconcilePendingLinkedInPosts(state: SocialState, save: () => Promise<void>, targetSlug?: string | null) {
  let skippedStale = 0;
  for (const entry of state.history) {
    if (entry.platform !== 'linkedin' || entry.provider !== 'buffer' || entry.verification !== 'pending' || !entry.postId || !entry.expectedText) continue;
    if (entry.slug !== targetSlug && !isWithinReconcileWindow(entry.postedAt)) {
      skippedStale++;
      continue;
    }
    const target = linkedInTargets().find(target => target.channelId === entry.account);
    if (!target) continue;
    try {
      Object.assign(entry, await verifyLinkedInBuffer(target, entry.postId, entry.expectedText, {attempts: 1}), {verification: 'verified'});
      await save();
    } catch (error) {
      if (error instanceof SocialStateError) throw error;
      const message = (error as Error).message;
      console.warn(message);
      if (/\b429\b/.test(message)) {
        console.warn('Buffer rate limited during LinkedIn reconciliation; skipping remaining LinkedIn lookups this run.');
        break;
      }
    }
  }
  if (skippedStale > 0) {
    console.log(`Skipped polling ${skippedStale} stale pending Buffer LinkedIn receipt(s) older than 48h to preserve API quota.`);
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)));
}

/** Normalize titles so em/en dashes and whitespace do not fail OG readiness. */
function normalizeTitleForCompare(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-') // dashes → hyphen
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const SITE_TITLE_SUFFIX = ' | hashtag web3';

/** Match preview shells and Next.js metadata (root layout may append site name). */
function jobPreviewTitleMatches(resolvedTitle: string, title: string, company: string): boolean {
  const expected = normalizeTitleForCompare(`${title} at ${company}`);
  const normalized = normalizeTitleForCompare(resolvedTitle);
  if (normalized === expected) return true;
  if (normalized.endsWith(SITE_TITLE_SUFFIX)) {
    return normalized.slice(0, -SITE_TITLE_SUFFIX.length).trimEnd() === expected;
  }
  return false;
}

export interface LinkedInPreview {
  title: string;
  description: string;
  image: string;
}

// Readiness gate: fetch the exact suffix URL and assert that it resolves to
// this job's metadata and a direct, non-redirected image. A generic fallback
// or a page from an older deployment must never be handed to a social API.
async function verifySocialServing(
  slug: string,
  company: string,
  title: string,
  suffix: string,
  userAgent: string,
): Promise<LinkedInPreview | null> {
  const pageUrl = buildSocialShareUrl(slug, suffix);
  try {
    const res = await fetch(pageUrl, {
      cache: 'no-store',
      headers: { 'User-Agent': userAgent },
    });
    if (res.status !== 200) {
      console.error(`Preview readiness: page HTTP ${res.status} for ${pageUrl} — aborting publish`);
      return null;
    }
    const html = await res.text();
    if (html.length > 150000) {
      console.error(`Preview readiness: page ${html.length}b exceeds crawler comfort zone — aborting publish`);
      return null;
    }
    const titleMatch = html.match(/<meta property="og:title"[^>]+content="([^"]{10,})"/);
    if (!titleMatch) {
      console.error('Preview readiness: og:title missing/empty — aborting publish');
      return null;
    }
    const resolvedTitle = decodeEntities(titleMatch[1]);
    if (!jobPreviewTitleMatches(resolvedTitle, title, company)) {
      console.error(`Preview readiness: wrong og:title "${resolvedTitle}" for ${pageUrl} — aborting publish`);
      return null;
    }
    const m = html.match(/<meta property="og:image"[^>]+content="([^"]+)"/);
    if (!m) {
      console.error('Preview readiness: og:image missing — aborting publish');
      return null;
    }
    const image = m[1].replace(/&amp;/g, '&');
    const imageUrl = new URL(image, SITE_URL);
    // Per-job PNGs from build: /og/jobs/{slug}.png (no request-time /api/og).
    const isJobOg =
      imageUrl.origin === SITE_URL &&
      (/^\/og\/jobs\/[^/]+\.png$/.test(imageUrl.pathname) ||
        imageUrl.pathname === '/og-image-jobs.png' ||
        imageUrl.pathname === '/og-image.png');
    if (!isJobOg) {
      console.error(`Preview readiness: og:image is not a job OG asset for ${company}/${title} — aborting publish`);
      return null;
    }
    const imgRes = await fetch(imageUrl, {
      cache: 'no-store',
      redirect: 'manual',
      headers: { 'User-Agent': userAgent },
    });
    const ct = imgRes.headers.get('content-type') || '';
    const imageBytes = await imgRes.arrayBuffer();
    if (!imgRes.ok || !ct.startsWith('image/') || imageBytes.byteLength < 1000) {
      console.error(`Preview readiness: image HTTP ${imgRes.status} ${ct} ${imageBytes.byteLength}b — aborting publish`);
      return null;
    }
    const descMatch = html.match(/<meta property="og:description"[^>]+content="([^"]+)"/);
    const preview = {
      title: resolvedTitle.slice(0, 200),
      description: decodeEntities(descMatch ? descMatch[1] : '').slice(0, 300),
      image,
    };
    console.log(`Preview readiness: ${suffix} page 200 (${html.length}b) + exact OG image ${imgRes.status} ${ct} — servable`);
    return preview;
  } catch (err) {
    console.error('Preview readiness check failed:', (err as Error).message, '— aborting publish');
    return null;
  }
}

// ── Facebook Page (Meta Graph API) ──

function getFacebookPageCredentials() {
  const pageId = process.env.META_PAGE_ID || process.env.FACEBOOK_PAGE_ID;
  const pageToken = process.env.META_PAGE_TOKEN || process.env.FACEBOOK_PAGE_ACCESS_TOKEN;

  if (!pageId) {
    throw new Error('Facebook Page ID missing (META_PAGE_ID or FACEBOOK_PAGE_ID)');
  }
  if (!pageToken) {
    throw new Error('Facebook Page Access Token missing (META_PAGE_TOKEN or FACEBOOK_PAGE_ACCESS_TOKEN)');
  }

  return { pageId, pageToken };
}

function hasExpectedJobOgImage(imageUrl: string, expectedImageUrl: string): boolean {
  const actual = new URL(imageUrl, SITE_URL);
  const expected = new URL(expectedImageUrl, SITE_URL);
  if (actual.origin !== expected.origin || actual.pathname !== expected.pathname) return false;

  return ['type', 'v', 'title', 'company', 'location', 'department', 'logo'].every(
    (key) => actual.searchParams.get(key) === expected.searchParams.get(key)
  );
}

async function refreshFacebookPreview(linkUrl: string, expectedPreview: LinkedInPreview, beforeSend: () => Promise<void>): Promise<void> {
  const { pageId, pageToken } = getFacebookPageCredentials();
  const accountRes = await fetch(
    `https://graph.facebook.com/v21.0/me?fields=id,name&access_token=${encodeURIComponent(pageToken)}`
  );
  const account = (await accountRes.json()) as { id?: string; name?: string; error?: unknown };
  if (!accountRes.ok || account.id !== pageId) {
    throw new Error(`Facebook Page token mismatch: ${JSON.stringify(account.error || account)}`);
  }

  const params = new URLSearchParams({ id: linkUrl, scrape: 'true', access_token: pageToken });
  await beforeSend();
  const scrapeRes = await fetch('https://graph.facebook.com/v21.0/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
  });
  const scrape = (await scrapeRes.json()) as { title?: string; image?: Array<{ url?: string }>; error?: unknown };
  const image = scrape.image?.[0]?.url;
  if (!scrapeRes.ok || scrape.title !== expectedPreview.title || !image || !hasExpectedJobOgImage(image, expectedPreview.image)) {
    throw new Error(`Facebook scraper returned incorrect metadata: ${JSON.stringify(scrape.error || scrape)}`);
  }

  console.log(`Facebook scraper verified @${account.name || pageId}: ${scrape.title}`);
}

export async function postToFacebook(text: string, linkUrl: string, beforeSend: () => Promise<void>): Promise<string> {
  const { pageId, pageToken } = getFacebookPageCredentials();

  // Publish to Page feed with link attachment so Facebook crawler fetches og:image
  const endpoint = `https://graph.facebook.com/v21.0/${pageId}/feed`;

  const params = new URLSearchParams();
  params.append('access_token', pageToken);
  params.append('message', text);
  if (linkUrl) {
    params.append('link', linkUrl);
  }

  await beforeSend();
  const res = await fetch(endpoint, {
    method: 'POST',
    body: params,
  });

  const data = (await res.json()) as { id?: unknown; post_id?: unknown; error?: unknown };
  if (!res.ok || data.error) {
    throw new Error(`Facebook API error: ${JSON.stringify(data.error || data)}`);
  }

  const postId = data.id || data.post_id;
  if (typeof postId !== 'string' || postId.trim().length === 0) {
    throw new Error(`Facebook API response did not include a post ID: ${JSON.stringify(data)}`);
  }
  return postId;
}

// ── Deploy-quiet gate ──

// Social crawlers scrape new post URLs within minutes of publishing. If an
// A production deploy is in flight (Cloudflare Worker / legacy App Hosting), the
// scrape fails and the miss is cached for days — the #1 observed cause of
// cardless posts. So before publishing, wait for any in-flight production
// rollout to finish. If the status API is unavailable or the rollout takes
// too long, continue to the exact preview check below; that check can rotate
// to another job instead of terminating the posting run.
async function waitForQuietDeploy(): Promise<void> {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY || 'vedangvatsa/Web3-Jobs';
  if (!token) {
    console.log('Deploy gate: no GITHUB_TOKEN, skipping rollout check.');
    return;
  }
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const deadline = Date.now() + 15 * 60 * 1000;
  for (;;) {
    try {
      const headRes = await fetch(`https://api.github.com/repos/${repo}/commits/main`, { headers });
      if (!headRes.ok) throw new Error(`commits API HTTP ${headRes.status}`);
      const headSha = ((await headRes.json()) as any)?.sha;
      if (!headSha) throw new Error('no HEAD sha');
      const checksRes = await fetch(`https://api.github.com/repos/${repo}/commits/${headSha}/check-runs`, { headers });
      if (!checksRes.ok) throw new Error(`check-runs API HTTP ${checksRes.status}`);
      const runs = (((await checksRes.json()) as any)?.check_runs || []) as Array<{ name: string; status: string }>;
      const busy = runs.some(
        (r) =>
          /app hosting/i.test(r.name) &&
          (r.status === 'in_progress' || r.status === 'queued')
      );
      if (!busy) {
        console.log('Deploy gate: no production deploy in flight — prod stable, publishing.');
        return;
      }
      if (Date.now() >= deadline) {
        console.warn('Deploy gate: deploy still in flight after 15 min — proceeding to candidate preview checks.');
        return;
      }
      console.log('Deploy gate: production deploy in flight — waiting 60s before publishing...');
      await new Promise((r) => setTimeout(r, 60000));
    } catch (err) {
      console.warn(`Deploy gate check failed: ${(err as Error).message} — proceeding to candidate preview checks.`);
      return;
    }
  }
}

const PREVIEW_TARGETS = [
  { platform: 'x', suffix: 'x', userAgent: 'Twitterbot/1.0' },
  { platform: 'threads', suffix: 'th', userAgent: 'Meta-ExternalAgent/1.1' },
  { platform: 'bluesky', suffix: 'bsky', userAgent: 'Bluesky/1.0' },
  { platform: 'farcaster', suffix: 'fc', userAgent: 'Warpcast/1.0' },
  { platform: 'linkedin', suffix: 'li', userAgent: LINKEDIN_BOT_UA },
  { platform: 'facebook', suffix: 'fb', userAgent: 'facebookexternalhit/1.1' },
] as const;

// ── Main Scheduling & Selection ──

export async function main(options: {store?: ReturnType<typeof createSocialStateStore>} = {}) {
  const args = process.argv.slice(2);
  const isDryRun = args.includes('--dry-run');
  const platformIdx = args.indexOf('--platform');
  const platform = platformIdx !== -1 ? args[platformIdx + 1]?.toLowerCase() || 'all' : 'all';
  const slugIdx = args.indexOf('--slug');
  const targetSlug = slugIdx !== -1 ? args[slugIdx + 1] : null;

  if (platform === 'instagram') throw new Error('Instagram is video-only. Use post-job-videos-social.yml (two Reels per run, six per day).');
  if (platform !== 'all' && platform !== 'both' && !isSocialPlatform(platform)) {
    throw new Error(`Unsupported social platform: ${platform}`);
  }
  const requestedPlatforms: readonly SocialPlatform[] = platform === 'all' || platform === 'both'
    ? SOCIAL_PLATFORMS
    : [platform];
  const posting = createJobSocialSlotGuard();

  console.log(`\n========================================`);
  console.log(` Social Job Poster [${isDryRun ? 'DRY RUN' : 'LIVE'}]`);
  console.log(` Target Platform: ${platform.toUpperCase()}`);
  console.log(`========================================\n`);

  const store = options.store || createSocialStateStore({file: path.join(__dirname, 'jobs-social-posted.json')});
  const state = await store.loadState(!isDryRun);
  const save = () => store.saveState(state);
  if (!isDryRun) {
    await save();
    if (requestedPlatforms.includes('x')) await reconcilePendingXPosts(state, save, targetSlug);
    await reconcilePendingThreadsPosts(state, save);
    if (requestedPlatforms.includes('linkedin')) await reconcilePendingLinkedInPosts(state, save, targetSlug);
    if (reconcileCompletedPendingSlugs(state)) await save();
    posting.assertOpen();
  }

  const jobs = await loadJobs();
  const postedSet = new Set(state.postedSlugs);

  // Find next unposted job
  let selectedJob: Job | null = null;

  if (targetSlug) {
    selectedJob = jobs.find((j) => j.slug === targetSlug) || null;
    if (!selectedJob) {
      console.error(`Requested job slug "${targetSlug}" not found in cache.`);
      process.exit(1);
    }
    if (!isDryRun && !publishableRequestedPlatforms(state, targetSlug, requestedPlatforms).length
      && state.history.some(entry => entry.slug === targetSlug && requestedPlatforms.includes(entry.platform as SocialPlatform)
        && entry.verification && entry.verification !== 'verified')) {
      throw new Error(`Requested job ${targetSlug} is blocked by pending or quarantined deliveries; read-only reconciliation required`);
    }
  } else if (platform === 'all' || platform === 'both') {
    // Full rotation runs should keep LinkedIn and other link-card feeds moving.
    // Pending retries (often X-only backlog) must not starve new job posts.
    selectedJob = pickNextUnpostedJob(jobs, state, postedSet);
    if (selectedJob) {
      console.log(`Selected new job for social rotation: ${selectedJob.company} / ${selectedJob.title}.`);
    } else {
      const pendingLinkCards = findPendingJob(state, jobs, requestedPlatforms);
      if (pendingLinkCards) {
        selectedJob = pendingLinkCards;
        console.log(`Retrying incomplete link-card publish for ${selectedJob.company} / ${selectedJob.title}.`);
      }
    }

    if (!selectedJob) {
      console.log('No eligible unposted jobs remain. Skipping.');
      return;
    }
  } else {
    const pendingLinkCards = findPendingJob(state, jobs, requestedPlatforms);
    if (pendingLinkCards) {
      selectedJob = pendingLinkCards;
      console.log(`Retrying incomplete link-card publish for ${selectedJob.company} / ${selectedJob.title}.`);
    } else {
      selectedJob = pickNextUnpostedJob(jobs, state, postedSet);
      if (selectedJob) {
        console.log(`Selected new job for social rotation: ${selectedJob.company} / ${selectedJob.title}.`);
      }
    }

    if (!selectedJob) {
      console.log('No eligible unposted jobs remain. Skipping.');
      return;
    }
  }

  // Rotation picker reused for catch-up rounds: next unposted job whose
  // company differs from `excludeCompany`, advancing state.lastIndex.
  const pickNextJob = (excludeCompany: string, excludeSlug: string, excludedSlugs = new Set<string>()): Job | null => {
    const totalJobs = jobs.length;
    const posted = new Set(state.postedSlugs);
    posted.add(excludeSlug);
    for (let i = 0; i < totalJobs; i++) {
      const candidate = jobs[i];
      if (
        isFreshRotationJob(state, candidate.slug, posted) &&
        !excludedSlugs.has(candidate.slug) &&
        candidate.company.toLowerCase() !== excludeCompany
      ) {
        state.lastIndex = (i + 1) % totalJobs;
        return candidate;
      }
    }
    for (let i = 0; i < totalJobs; i++) {
      const candidate = jobs[i];
      if (isFreshRotationJob(state, candidate.slug, posted) && !excludedSlugs.has(candidate.slug)) {
        state.lastIndex = (i + 1) % totalJobs;
        return candidate;
      }
    }
    return null;
  };

  // Default to 1 job per slot (3/day across morning/afternoon/evening) so Buffer stays
  // well within its 3,000-request/month API quota. Opt back into 2/slot via BUFFER_POST_SECOND_JOB=true.
  const catchUpArmed = process.env.BUFFER_POST_SECOND_JOB === 'true' && !targetSlug && (platform === 'all' || platform === 'both');
  if (catchUpArmed) {
    console.log('Second job armed: each network posts two openings on its own.');
  } else if (!targetSlug && (platform === 'all' || platform === 'both')) {
    console.log('Quota-friendly cadence: posting 1 job opening per slot (3/day).');
  }

  const jobsToPost: Job[] = [selectedJob as Job];
  const rejectedPreviewSlugs = new Set<string>();
  const incompletePublications: string[] = [];
  let checkedCandidates = 0;
  for (let round = 0; round < jobsToPost.length; round++) {
    const currentJob = jobsToPost[round];
    const { company, title, slug } = currentJob;
    const shouldPostAll = platform === 'all' || platform === 'both';
    if (++checkedCandidates > MAX_PREFLIGHT_CANDIDATES) {
      console.warn(`Job preflight stopped after ${MAX_PREFLIGHT_CANDIDATES} unverified candidates. Cursor saved; no unverified job was posted.`);
      await save();
      return;
    }
    const preflight = () => assertPublishableJob(currentJob);
    const beforeSend = isDryRun ? preflight : posting.beforeSend(preflight);
    try {
      await beforeSend();
    } catch (error) {
      if (!isDryRun) posting.assertOpen();
      if (targetSlug) throw error;
      console.warn(`Skipped ${slug}: ${(error as Error).message}`);
      rejectedPreviewSlugs.add(slug);
      const replacement = pickNextJob(company.toLowerCase(), slug, new Set([...rejectedPreviewSlugs, ...jobsToPost.map(job => job.slug)]));
      if (!replacement) {
        await save();
        return;
      }
      jobsToPost.splice(round--, 1, replacement);
      continue;
    }

    // Build OG image URL, passing the verified local logo when one exists so
    // the card uses high-res art. PNG twin is preferred because Satori embeds
    // it consistently across cold and warm renders.
    const ogImageUrl = buildJobOgImageUrl({ ...currentJob, department: currentJob.department && typeof currentJob.department === 'object' ? currentJob.department.name : currentJob.department });

    // Formats strictly adhering to:
    //   Company is hiring role
    //
    //   URL/<platform>
    const xUrl = buildSocialShareUrl(slug, 'x');
    const threadsUrl = buildSocialShareUrl(slug, 'th');
    const blueskyUrl = buildSocialShareUrl(slug, 'bsky');
    const farcasterUrl = buildSocialShareUrl(slug, 'fc');
    const linkedinUrl = buildSocialShareUrl(slug, 'li');
    const facebookUrl = buildSocialShareUrl(slug, 'fb');

  const displayCompany = sanitizeCompanyForSocial(company);
  const socialTitle = shortenJobTitleForSocial(title);
  const xPostText = `${displayCompany} is hiring ${socialTitle}\n\n${xUrl}`;
  const threadsPostText = `${displayCompany} is hiring ${socialTitle}: ${threadsUrl}`;
  const blueskyPostText = `${displayCompany} is hiring ${socialTitle}: ${blueskyUrl}`;
  const farcasterPostText = `${displayCompany} is hiring ${socialTitle}\n\n${farcasterUrl}`;
  const linkedinPostText = `${displayCompany} is hiring ${socialTitle}: ${linkedinUrl}`;
  const facebookPostText = `${displayCompany} is hiring ${socialTitle}: ${facebookUrl}`;

  console.log(`Selected Job:`);
  console.log(`  Company : ${company}`);
  console.log(`  Role    : ${title}`);
  console.log(`  Slug    : ${slug}`);
  console.log(`  OG Image: ${ogImageUrl}`);

  // Avoid mixed preview metadata while a production rollout is in flight.
  if (!isDryRun) {
    await waitForQuietDeploy();
    posting.assertOpen();
  }

  // Verify OG Image responds with 200 (hard requirement before broadcasting to social channels)
  let ogGone = false;
  try {
    const ogCheck = await fetch(ogImageUrl, { method: 'HEAD', signal: AbortSignal.timeout(10000) });
    console.log(`OG Image Health Check: HTTP ${ogCheck.status} (${ogCheck.headers.get('content-type') || 'unknown'})`);
    if (ogCheck.status === 410 && !isDryRun && !targetSlug) {
      ogGone = true;
    } else if (!ogCheck.ok) {
      throw new Error(`OG card returned HTTP ${ogCheck.status}: ${ogCheck.statusText}. Waiting for production rollout.`);
    }
  } catch (err) {
    if (!isDryRun) {
      throw new Error(`Blocking social broadcast: OG Image ${ogImageUrl} is not live on production yet: ${(err as Error).message}`);
    }
    console.warn(`Warning: OG Image check encountered error (dry-run):`, (err as Error).message);
  }
  if (ogGone) {
    console.warn(`Skipped ${slug}: OG Image returned HTTP 410 (Gone).`);
    rejectedPreviewSlugs.add(slug);
    const replacement = pickNextJob(company.toLowerCase(), slug, new Set([...rejectedPreviewSlugs, ...jobsToPost.map(job => job.slug)]));
    if (!replacement) {
      await save();
      return;
    }
    jobsToPost.splice(round--, 1, replacement);
    continue;
  }

  // Warm the shared link-preview image.
  for (const warmUrl of [ogImageUrl]) {
    try {
      const warmRes = await fetch(warmUrl);
      await warmRes.arrayBuffer();
      console.log(`OG Image Warm-up: HTTP ${warmRes.status} (${warmUrl.slice(-14)})`);
    } catch (err) {
      console.warn(`Warning: OG warm-up failed:`, (err as Error).message);
    }
  }

  console.log(`\n--- Preview: X @${BUFFER_X_ACCOUNT} via Buffer (${process.env.BUFFER_X_CHANNEL_ID || BUFFER_X_CHANNEL_ID}) ---`);
  console.log(xPostText);
  console.log(`---------------------------------`);

  console.log(`\n--- Preview: Threads Post ---`);
  console.log(threadsPostText);
  console.log(`-----------------------------`);

  console.log(`\n--- Preview: Bluesky Post ---`);
  console.log(blueskyPostText);
  console.log(`-----------------------------`);

  const farcasterTargets = parseFarcasterCastTargets();
  console.log(
    `\n--- Preview: Farcaster (${farcasterTargets.map(farcasterTargetLabel).join(', ') || 'no targets'}) ---`,
  );
  console.log(farcasterPostText);
  console.log(`-----------------------------------------------`);

  console.log(`\n--- Preview: LinkedIn (${activeLinkedInTargets().map((target) => `${target.label} via ${target.transport === 'direct' ? 'LinkedIn API' : 'Buffer'}`).join(' + ')}) ---`);
  console.log(linkedinPostText);
  console.log(`--------------------------------------------------------`);

  console.log(`\n--- Preview: Facebook Page Post (Meta Graph API) ---`);
  console.log(facebookPostText);
  console.log(`----------------------------------------------------\n`);

  if (isDryRun) {
    console.log('DRY RUN active: No posts were published. Instagram is handled by the video workflow.');
    return;
  }

  // Check each network's card on its own. A bad preview skips that
  // network only; the others still publish this job.
   const alreadyPublished = verifiedPlatformsForSlug(state, slug);
   const pendingPlatforms = new Set(
     state.history
        .filter((entry) => entry.slug === slug && entry.verification && entry.verification !== 'verified')
       .map((entry) => entry.platform)
   );
   const blockedThisRound = new Set<SocialPlatform>();
    const shouldPublishPlatform = (name: SocialPlatform) => {
      if (!(platform === name || shouldPostAll)) return false;
      if (blockedThisRound.has(name)) return false;
      if (pendingPlatforms.has(name)) return false;
      return !alreadyPublished.has(name);
    };
   const previewTargets = PREVIEW_TARGETS.filter((target) =>
     shouldPublishPlatform(target.platform as SocialPlatform)
   );
  const verifiedPreviews = new Map<string, LinkedInPreview>();
  for (const target of previewTargets) {
    const preview = await verifySocialServing(slug, company, title, target.suffix, target.userAgent);
    if (!preview) {
      blockedThisRound.add(target.platform as SocialPlatform);
      console.warn(`Preview readiness failed for ${company} / ${title} on ${target.platform}. Skipping that network only.`);
      continue;
    }
    verifiedPreviews.set(target.platform, preview);
  }
   if (!requestedPlatforms.some(shouldPublishPlatform)) {
    if (targetSlug) {
      throw new Error(`Preview readiness failed for explicitly requested job ${slug}; no replacement post was created.`);
    }
    rejectedPreviewSlugs.add(slug);
    const excludedSlugs = new Set([
      ...rejectedPreviewSlugs,
      ...jobsToPost.map((job) => job.slug),
    ]);
    const replacement = pickNextJob(company.toLowerCase(), slug, excludedSlugs);
    if (!replacement) {
      throw new Error('No alternate job produced a correct preview; no incorrect post was published.');
    }
    console.warn(`Preview fallback: replacing ${slug} with ${replacement.slug} (${replacement.company} / ${replacement.title}).`);
    jobsToPost.splice(round, 1, replacement);
    round -= 1;
    continue;
  }

   posting.assertOpen();
   if (requestedPlatforms.some(shouldPublishPlatform) && markSlugPending(state, slug)) {
     await save();
   }

  const now = new Date().toISOString();
  const deliver = (
    name: SocialPlatform, text: string, payload: Record<string, unknown>,
    send: Parameters<typeof deliverSocialPost>[0]['send'],
    details: Partial<SocialHistoryEntry> = {},
    verify?: Parameters<typeof deliverSocialPost>[0]['verify'],
  ) => deliverSocialPost({
    state, save, beforeSend, send, verify,
    entry: {slug, company, title, platform: name, postedAt: now, expectedText: text,
      snapshot: structuredClone({...currentJob}), payload: structuredClone(payload), ...details},
  });

  let postedSuccessCount = 0;
  const attemptedPlatforms = new Set<SocialPlatform>();
  const newlyVerifiedPlatforms = new Set<SocialPlatform>();

   if (shouldPublishPlatform('x')) {
    attemptedPlatforms.add('x');
    try {
      console.log(`Publishing to X @${BUFFER_X_ACCOUNT} via Buffer...`);
      const buffer = xBufferClient();
      const entry = await deliver('x', xPostText, {text: xPostText, channelId: process.env.BUFFER_X_CHANNEL_ID || BUFFER_X_CHANNEL_ID},
        () => buffer.create(xPostText, beforeSend), {provider: 'buffer', account: BUFFER_X_ACCOUNT},
        async id => ({permalink: await buffer.verify(id, xPostText)}));
      console.log(`✓ Published to X via Buffer: ${entry.permalink}`);
      newlyVerifiedPlatforms.add('x');
      postedSuccessCount++;
    } catch (err) {
      if (err instanceof SocialStateError) throw err;
      const message = (err as Error).message;
      if (/HTTP 429\b.*(?:remaining 0|retry-after)/.test(message)) bufferQuotaExhaustedThisRun = true;
      console.error(`✗ Failed to post to X:`, message);
    }
  }

   if (shouldPublishPlatform('threads')) {
    attemptedPlatforms.add('threads');
    try {
      console.log('Publishing to Threads (with link attachment preview)...');
      const entry = await deliver('threads', threadsPostText, {text: threadsPostText, link_attachment: threadsUrl},
        checkpoint => postToThreads(threadsPostText, threadsUrl, beforeSend, checkpoint), {}, async id => {
          const verified = await verifyThreadsPost(id, {slug, company: displayCompany, title, expectedText: threadsPostText});
          return {permalink: verified.permalink, account: verified.username};
        });
        console.log(`✓ Successfully published to Threads! ${entry.permalink}`);
        newlyVerifiedPlatforms.add('threads');
        postedSuccessCount++;
    } catch (err) {
      if (err instanceof SocialStateError) throw err;
      console.error(`✗ Failed to post to Threads:`, (err as Error).message);
    }
  }

   if (shouldPublishPlatform('bluesky')) {
    attemptedPlatforms.add('bluesky');
    try {
      console.log('Publishing to Bluesky...');
      await ensureDescriptionShardLoaded(currentJob as any).catch(() => {});
      const metaDesc = buildUniqueJobMetaDescription(currentJob as any);
      const entry = await deliver('bluesky', blueskyPostText, {text: blueskyPostText, linkUrl: blueskyUrl, ogImageUrl, company, title, description: metaDesc},
        () => postToBluesky(blueskyPostText, blueskyUrl, ogImageUrl, company, title, metaDesc, beforeSend));
      console.log(`✓ Successfully published to Bluesky! Post URI: ${entry.postId}`);
      newlyVerifiedPlatforms.add('bluesky');
      postedSuccessCount++;
    } catch (err) {
      if (err instanceof SocialStateError) throw err;
      console.error(`✗ Failed to post to Bluesky:`, (err as Error).message);
    }
  }

   if (shouldPublishPlatform('farcaster')) {
    attemptedPlatforms.add('farcaster');
    const targets = parseFarcasterCastTargets();
    if (targets.length === 0) {
      console.warn('✗ Farcaster skipped: no targets configured (set FARCASTER_CHANNEL_IDS and/or FARCASTER_POST_TO_PROFILE).');
    } else {
      let farcasterFailures = 0;
      for (const target of targets) {
        if (isFarcasterTargetVerified(state, slug, target)) {
          console.log(`Farcaster ${farcasterTargetLabel(target)} already verified for ${slug}, skipping.`);
          continue;
        }
        try {
          console.log(`Publishing to Farcaster (${farcasterTargetLabel(target)})...`);
          const entry = await deliver('farcaster', farcasterPostText, {text: farcasterPostText, embeds: [{url: farcasterUrl}], ...(target.channelId ? {channel_id: target.channelId} : {})},
            () => postToFarcaster(farcasterPostText, farcasterUrl, target.channelId, beforeSend), {account: target.key});
          console.log(`✓ Farcaster ${farcasterTargetLabel(target)} cast hash: ${entry.postId}`);
          postedSuccessCount++;
        } catch (err) {
          if (err instanceof SocialStateError) throw err;
          farcasterFailures++;
          console.error(
            `✗ Failed to post to Farcaster (${farcasterTargetLabel(target)}):`,
            (err as Error).message,
          );
        }
      }
      if (isFarcasterComplete(state, slug)) {
        newlyVerifiedPlatforms.add('farcaster');
      } else if (farcasterFailures > 0) {
        console.warn('Farcaster incomplete: some targets failed or were skipped; will retry missing targets on next run.');
      }
    }
  }

   if (shouldPublishPlatform('linkedin')) {
    attemptedPlatforms.add('linkedin');
    try {
      console.log('Submitting to configured LinkedIn destinations...');
      const preview = verifiedPreviews.get('linkedin') || null;
      if (!preview) {
        console.error('✗ LinkedIn publish skipped by readiness gate (see above). Not marking as posted.');
      } else {
        const targets = activeLinkedInTargets();
        if (linkedInTargets().length !== targets.length) {
          console.warn('Personal LinkedIn token is expired or expiring; that destination is skipped until it is reauthorized.');
        }
        for (const target of targets) {
          if (hasLinkedInReceipt(state.history, slug, target)) continue;
          if (target.transport !== 'direct' && bufferQuotaExhaustedThisRun) {
            console.warn(`LinkedIn ${target.label}: skipped because Buffer quota is exhausted this run.`);
            continue;
          }
          try {
            const link = {url: linkedinUrl, title: preview.title, description: preview.description || undefined, thumbnail: preview.image};
            const entry = await deliver('linkedin', linkedinPostText, {text: linkedinPostText, link, target},
              () => target.transport === 'direct'
                ? new PersonalLinkedInClient(personalLinkedInConfig(), posting.guardRestMutations(fetch)).create(linkedinPostText, link, beforeSend)
                : postToLinkedInBuffer(target, linkedinPostText, link, beforeSend),
              {account: target.channelId, provider: target.transport === 'direct' ? 'linkedin-direct' : 'buffer'},
              target.transport === 'direct' ? undefined : id => verifyLinkedInBuffer(target, id, linkedinPostText, {attempts: 2}));
            console.log(`LinkedIn ${target.label}: ${entry.verification} ${entry.postId}`);
            postedSuccessCount++;
          } catch (error) {
            if (error instanceof SocialStateError) throw error;
            console.error(`LinkedIn ${target.label}: ${(error as Error).message}`);
          }
        }
        if (targets.every(target => hasLinkedInReceipt(state.history, slug, target))) newlyVerifiedPlatforms.add('linkedin');
      }
    } catch (err) {
      if (err instanceof SocialStateError) throw err;
      console.error(`✗ Failed to post to LinkedIn:`, (err as Error).message);
    }
  }

   if (shouldPublishPlatform('facebook')) {
    attemptedPlatforms.add('facebook');
    try {
      console.log('Publishing to Facebook Page (Meta Graph API link feed)...');
       const preview = verifiedPreviews.get('facebook');
       if (!preview) throw new Error('Facebook publish skipped because its preview was not verified');
       await refreshFacebookPreview(facebookUrl, preview, beforeSend);
      const entry = await deliver('facebook', facebookPostText, {message: facebookPostText, link: facebookUrl},
        () => postToFacebook(facebookPostText, facebookUrl, beforeSend));
      console.log(`✓ Successfully published to Facebook! Post ID: ${entry.postId}`);
      newlyVerifiedPlatforms.add('facebook');
      postedSuccessCount++;
    } catch (err) {
      if (err instanceof SocialStateError) throw err;
      console.error(`✗ Failed to post to Facebook:`, (err as Error).message);
    }
  }

   const verifiedPlatforms = verifiedPlatformsForSlug(state, slug);
   const allPlatformsSucceeded = SOCIAL_PLATFORMS.every((name) => verifiedPlatforms.has(name));

   const completionChanged = allPlatformsSucceeded && markSlugComplete(state, slug);

   if (postedSuccessCount > 0 || completionChanged) {
      await save();
      console.log(`\nState saved (${postedSuccessCount} platforms newly verified${allPlatformsSucceeded ? '; all platforms complete' : ''}). Done.`);
   } else {
     console.warn(`\nNo new platform succeeded for ${slug}. State remains incomplete and will retry missing platforms.`);
  }

   const missingPlatforms = requestedPlatforms.filter((name) => {
     return !verifiedPlatforms.has(name);
   });
   if (missingPlatforms.length > 0) {
     incompletePublications.push(`${slug}: ${missingPlatforms.join(', ')}`);
     if (postedSuccessCount === 0) {
       throw new Error(`Incomplete social publish for ${slug}; awaiting verified posts on: ${missingPlatforms.join(', ')}`);
     }
     console.warn(
       `Partial publish for ${slug}; still missing ${missingPlatforms.join(', ')} but ${postedSuccessCount} platform(s) succeeded this run.`,
     );
   }

    // A second, different-company job. Any network that posted the first
    // opening posts this one too. Networks that failed stay on the first.
    if (
      round === 0 &&
      jobsToPost.length === 1 &&
      catchUpArmed &&
      postedSuccessCount > 0
    ) {
      const next = pickNextJob(typeof company === 'string' ? company.toLowerCase() : '', slug);
      if (next) {
        console.log(`\nCatch-up: queueing second job (${next.company} / ${next.title}).`);
        jobsToPost.push(next);
      }
    }
  }
  if (incompletePublications.length) throw new Error(`Unverified social deliveries remain: ${incompletePublications.join('; ')}. Receipts retained for read-only reconciliation.`);
}

if (require.main === module) main().catch((err) => {
  console.error('Fatal error in social job poster:', err);
  process.exit(1);
});
