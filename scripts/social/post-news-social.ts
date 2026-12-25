#!/usr/bin/env npx tsx
/**
 * Automated News Social Poster (X and LinkedIn via Buffer Queue)
 *
 * Posts verified, published news articles to X and LinkedIn by queuing them in Buffer.
 * Uses mode: 'addToQueue' so Buffer automatically spaces out news posts from job opening posts.
 *
 * Captions are intentionally kept short, concise, and in simple, easy-to-understand plain English.
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { parseGeminiJsonResponse } from './gemini-json.mjs';
import {
  cappedBufferRetryDelayMs,
  formatBufferRateLimitDetail,
  isBufferQuotaExhausted,
} from './buffer-rate-limit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../');

try { dotenv.config({ path: path.join(rootDir, '.env') }); } catch {}
try { dotenv.config({ path: path.join(rootDir, '.env.local'), override: true }); } catch {}

export const DEFAULT_BUFFER_X_CHANNEL = '6ab62682ea19ca0bdee284bd';
export const DEFAULT_BUFFER_LINKEDIN_CHANNEL = '69c5b139af47dacb695b5feb';
export const DEFAULT_BUFFER_ORG_ID = '69c5b0f799d3bd8de475e25a';
export const SITE_URL = 'https://hashtagweb3.com';

const GEMINI_MODELS = [
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-latest',
];

export interface NewsArticle {
  slug: string;
  title: string;
  description: string;
  category: string;
  publishedDate: string;
  image?: string;
}

export interface NewsSocialReceipt {
  slug: string;
  platform: 'x' | 'linkedin';
  channelId: string;
  postId: string;
  status: string;
  slot?: string;
  date?: string;
  queuedAt: string;
}

export interface NewsSocialState {
  history: NewsSocialReceipt[];
}

export interface Captions {
  summary: string;
  xFullText: string;
  linkedInFullText: string;
}

export const ACRONYM_MAP: [RegExp, string][] = [
  [/\bFederal Reserve and Office of the Comptroller of the Currency\b/gi, 'US bank regulators'],
  [/\bFederal Reserve and OCC\b/gi, 'US bank regulators'],
  [/\bFed and OCC\b/gi, 'US bank regulators'],
  [/\bOffice of the Comptroller of the Currency\b/gi, 'US bank regulators'],
  [/\bOCC\b/g, 'US bank regulators'],
  [/\bCommodity Futures Trading Commission\b/gi, 'US regulators'],
  [/\bCFTC\b/g, 'US regulators'],
  [/\bSecurities and Exchange Commission\b/gi, 'US securities regulators'],
  [/\bSEC\b/g, 'US securities regulators'],
  [/\bNational Bank of Ukraine\b/gi, "Ukraine's central bank"],
  [/\bUkraine's National Bank\b/gi, "Ukraine's central bank"],
  [/\bNational Bank\b/gi, 'central bank'],
  [/\bNBU\b/g, "Ukraine's central bank"],
  [/\bLegislative Council\b/gi, 'lawmakers'],
  [/\bdesignated contract markets\b/gi, 'crypto futures exchanges'],
  [/\bfederally registered futures exchanges\b/gi, 'crypto futures exchanges'],
  [/\bDCMs?\b/gi, 'crypto futures exchanges'],
  [/\bOECD Crypto-Asset Reporting Framework\b/gi, 'global crypto tax rules'],
  [/\bCARF\b/g, 'global crypto tax rules'],
  [/\bDraft Law No\.\s*[0-9a-z-]+\b/gi, 'a new crypto bill'],
  [/\bdomestic geographic restrictions\b/gi, 'state-by-state location bans'],
  [/\b\$(6\.34|6)\s*billion security incident\b/gi, 'the Binance security breach'],
];

/**
 * Load published news articles from content/articles-index.json, sorted by date descending.
 */
export function loadPublishedNewsArticles(articlesIndexPath?: string): NewsArticle[] {
  const file = articlesIndexPath || path.join(rootDir, 'content/articles-index.json');
  if (!fs.existsSync(file)) return [];
  const articles: NewsArticle[] = JSON.parse(fs.readFileSync(file, 'utf8'));
  return articles
    .filter((a) => a.category === 'News' && Boolean(a.slug && a.title))
    .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''));
}

/**
 * Clean text to ensure simple, plain English without buzzwords or fluff.
 */
export function sanitizePlainEnglish(text: string): string {
  return String(text || '')
    .replace(/[""]/g, '"')
    .replace(/['']/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Replace unexplained regulatory acronyms and jargon with plain English.
 * Strips all hashtags and extra punctuation.
 */
export function simplifyJargon(text: string): string {
  let res = String(text || '');
  for (const [pattern, replacement] of ACRONYM_MAP) {
    res = res.replace(pattern, replacement);
  }
  return res
    .replace(/\bregulators officials\b/gi, 'regulators')
    .replace(/,\s*Reuters reported\.?/gi, '')
    .replace(/#\w+/g, '')
    .replace(/#/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Truncate text cleanly on word boundaries.
 */
export function truncateWords(text: string, maxLen: number): string {
  const clean = sanitizePlainEnglish(text);
  if (clean.length <= maxLen) return clean;
  const sub = clean.slice(0, maxLen - 3);
  const lastSpace = sub.lastIndexOf(' ');
  return (lastSpace > 20 ? sub.slice(0, lastSpace) : sub).trim() + '...';
}

/**
 * Fallback caption generator using standard simple title and description.
 * Ensures 1-2 lines with context (who, what, why) and zero hashtags.
 */
export function fallbackCaptions(article: NewsArticle): Captions {
  const cleanT = simplifyJargon(article.title);
  const cleanD = simplifyJargon(article.description);

  let summary = cleanD;
  if (!summary || summary.length > 205) {
    const whyMatch = cleanD.match(/\b(following|because|after|to ask about|objecting to|requiring|warning that)\b.*/i);
    if (whyMatch && cleanT.length + whyMatch[0].length + 1 <= 200) {
      summary = `${cleanT} ${whyMatch[0]}`.trim();
    } else if (cleanD.length > 205) {
      summary = truncateWords(cleanD, 205);
    } else {
      summary = cleanT;
    }
  }

  // Remove trailing colons or punctuation
  summary = summary.replace(/[.:;,]+$/, '').trim();

  const xUrl = `${SITE_URL}/${article.slug}`;
  const linkedInUrl = `${SITE_URL}/${article.slug}/li`;

  return {
    summary,
    xFullText: `${summary}: ${xUrl}`,
    linkedInFullText: `${summary}: ${linkedInUrl}`,
  };
}

/**
 * Generate short, concise, simple captions using Gemini with fallback.
 */
export async function generateNewsCaptions(
  article: NewsArticle,
  apiKey?: string,
  fetchFn: typeof fetch = fetch,
): Promise<Captions> {
  const fallback = fallbackCaptions(article);
  if (!apiKey) return fallback;

  const prompt = `Write a 1-to-2 line news update for social media (X and LinkedIn).
Explain WHO was involved, WHAT happened, and WHY it happened so anyone can understand the full context in 5 seconds.

STRICT RULES:
1. NO HASHTAGS. Do not use # anywhere.
2. Exactly 1 or 2 sentences total (maximum 200 characters).
3. NO unexplained acronyms (e.g. NEVER use OCC, CFTC, DCM, NBU, CARF, SEC alone. Replace with "US bank regulators", "US financial regulators", "crypto futures exchanges", "Ukraine's central bank", "global crypto tax rules").
4. Always explain the context: what caused the event or why it matters.
5. Simple plain English only. No buzzwords, no hype, no corporate jargon.

Article Title: ${article.title}
Article Summary: ${article.description}

Output ONLY JSON matching:
{
  "summary": "1 or 2 plain-English sentences explaining who, what, and why in simple words without acronyms or hashtags"
}`;

  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetchFn(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 512,
              responseMimeType: 'application/json',
            },
          }),
          signal: AbortSignal.timeout(15000),
        },
      );
      if (!res.ok) continue;
      const data = await res.json();
      const { value } = parseGeminiJsonResponse(data, 'object');
      if (value && typeof value === 'object') {
        let summary = simplifyJargon(sanitizePlainEnglish((value as Record<string, string>).summary || ''));
        summary = summary.replace(/[.:;,]+$/, '').trim();
        if (summary.length > 210) {
          summary = truncateWords(summary, 205).replace(/[.:;,]+$/, '').trim();
        }

        if (summary) {
          const xUrl = `${SITE_URL}/${article.slug}`;
          const linkedInUrl = `${SITE_URL}/${article.slug}/li`;

          return {
            summary,
            xFullText: `${summary}: ${xUrl}`,
            linkedInFullText: `${summary}: ${linkedInUrl}`,
          };
        }
      }
    } catch {
      // Continue to next model on error
    }
  }

  return fallback;
}

/** Slugs already present on Buffer, per channel (local ledger can lag one side). */
export type LiveBufferCoverage = Set<string> | { x?: Set<string>; linkedin?: Set<string> };

/**
 * Pick the newest unposted news article.
 */
export function pickNextNewsArticle(
  articles: NewsArticle[],
  history: NewsSocialReceipt[],
  platform: 'x' | 'linkedin' | 'all' = 'all',
  forceSlug?: string,
  liveBufferSlugs?: LiveBufferCoverage,
): NewsArticle | null {
  if (forceSlug) {
    return articles.find((a) => a.slug === forceSlug) || null;
  }

  const postedX = new Set(history.filter((h) => h.platform === 'x').map((h) => h.slug));
  const postedLinkedIn = new Set(history.filter((h) => h.platform === 'linkedin').map((h) => h.slug));

  if (liveBufferSlugs instanceof Set) {
    for (const slug of liveBufferSlugs) {
      if (platform === 'all' || platform === 'x') postedX.add(slug);
      if (platform === 'all' || platform === 'linkedin') postedLinkedIn.add(slug);
    }
  } else if (liveBufferSlugs) {
    for (const slug of liveBufferSlugs.x ?? []) postedX.add(slug);
    for (const slug of liveBufferSlugs.linkedin ?? []) postedLinkedIn.add(slug);
  }

  for (const article of articles) {
    if (platform === 'x' && !postedX.has(article.slug)) return article;
    if (platform === 'linkedin' && !postedLinkedIn.has(article.slug)) return article;
    if (platform === 'all' && (!postedX.has(article.slug) || !postedLinkedIn.has(article.slug))) {
      return article;
    }
  }

  return null;
}

/**
 * Fetch recent post texts from a Buffer channel to detect already queued/sent articles
 */
export async function fetchChannelRecentTexts(
  token: string,
  channelId: string,
  orgId = process.env.BUFFER_ORG_ID || DEFAULT_BUFFER_ORG_ID,
  fetchFn: typeof fetch = fetch,
): Promise<string[]> {
  const query = `
    query GetRecentTexts($org: OrganizationId!) {
      posts(first: 50, input: { organizationId: $org, filter: { channelIds: ["${channelId}"] } }) {
        edges {
          node {
            text
          }
        }
      }
    }
  `;
  try {
    const res = await fetchFn('https://api.buffer.com', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables: { org: orgId } }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { data?: { posts?: { edges?: Array<{ node: { text: string } }> } } };
    return data.data?.posts?.edges?.map((e) => e.node?.text).filter(Boolean) as string[] || [];
  } catch {
    return [];
  }
}

/**
 * Queue a post into Buffer using mode: 'addToQueue'.
 */
export async function queuePostToBuffer(params: {
  token: string;
  channelId: string;
  text: string;
  linkAttachment?: { url: string; title?: string; description?: string };
  fetchFn?: typeof fetch;
}): Promise<string> {
  const input: Record<string, unknown> = {
    channelId: params.channelId,
    text: params.text,
    schedulingType: 'automatic',
    mode: 'addToQueue',
  };

  if (params.linkAttachment) {
    input.metadata = {
      linkedin: {
        linkAttachment: {
          url: params.linkAttachment.url,
          ...(params.linkAttachment.title ? { title: params.linkAttachment.title } : {}),
          ...(params.linkAttachment.description ? { description: params.linkAttachment.description } : {}),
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
            status
          }
        }
        ... on MutationError {
          message
        }
      }
    }
  `;

  const fetcher = params.fetchFn || fetch;
  let res!: Response;
  for (let attempt = 0; attempt <= 3; attempt++) {
    res = await fetcher('https://api.buffer.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.token}`,
      },
      body: JSON.stringify({ query, variables: { input } }),
      signal: AbortSignal.timeout(30000),
    });
    if (res.status !== 429 || attempt === 3 || isBufferQuotaExhausted(res)) break;
    const waitMs = cappedBufferRetryDelayMs(res, 3000 * Math.pow(2, attempt));
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }

  if (!res.ok) {
    const detail = res.status === 429 ? formatBufferRateLimitDetail(res) : '';
    throw new Error(`Buffer API request failed: HTTP ${res.status}${detail}`);
  }
  const data = (await res.json()) as {
    data?: { createPost?: { post?: { id: string; status?: string }; message?: string } };
    errors?: { message: string }[];
  };

  if (data.errors?.length) {
    throw new Error(`Buffer GraphQL error: ${data.errors.map((e) => e.message).join('; ')}`);
  }

  const post = data.data?.createPost?.post;
  if (!post?.id) {
    throw new Error(`Buffer post creation failed: ${data.data?.createPost?.message || 'missing post ID'}`);
  }

  return post.id;
}

/**
 * Load state file
 */
export function loadNewsState(stateFile: string): NewsSocialState {
  if (!fs.existsSync(stateFile)) return { history: [] };
  try {
    return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  } catch {
    return { history: [] };
  }
}

/**
 * Save state file
 */
export function saveNewsState(stateFile: string, state: NewsSocialState): void {
  fs.writeFileSync(stateFile, JSON.stringify(state, null, 2) + '\n', 'utf8');
}

// ── CLI Execution ──

async function run() {
  const args = process.argv.slice(2);
  const isDryRun = args.includes('--dry-run');
  const forceSlug = args.find((_, i, a) => a[i - 1] === '--slug');
  const targetPlatform = (args.find((_, i, a) => a[i - 1] === '--platform') || 'all') as 'x' | 'linkedin' | 'all';

  const bufferToken = process.env.BUFFER_ACCESS_TOKEN;
  const xChannelId = process.env.BUFFER_X_CHANNEL_ID || DEFAULT_BUFFER_X_CHANNEL;
  const linkedInChannelId = process.env.BUFFER_LINKEDIN_CHANNEL_ID || DEFAULT_BUFFER_LINKEDIN_CHANNEL;
  const geminiApiKey = process.env.GEMINI_API_KEY;
  const slot = process.env.SOCIAL_PUBLISH_SLOT || 'manual';
  const date = process.env.SOCIAL_PUBLISH_DATE || new Date().toISOString().slice(0, 10);

  const stateFile = path.join(__dirname, 'news-social-posted.json');
  const state = loadNewsState(stateFile);
  const articles = loadPublishedNewsArticles();

  if (!articles.length) {
    console.log('No published news articles found in content/articles-index.json.');
    return;
  }

  // Quota-friendly cadence: queue at most 1 news article per UTC day per channel unless --slug is forced.
  const requiredPlatforms: Array<'x' | 'linkedin'> = targetPlatform === 'all' ? ['x', 'linkedin'] : [targetPlatform];
  const queuedToday = (platform: 'x' | 'linkedin') =>
    state.history.some((h) => h.platform === platform && (h.date === date || h.queuedAt?.slice(0, 10) === date));
  if (!forceSlug && requiredPlatforms.every(queuedToday)) {
    console.log(`Already queued news for ${requiredPlatforms.join(' & ')} on ${date}; skipping Buffer calls to preserve API quota.`);
    return;
  }

  // Pre-fetch live Buffer channel history to avoid double-posting even if local state was reset/desynced
  const liveXTexts = bufferToken ? await fetchChannelRecentTexts(bufferToken, xChannelId) : [];
  const liveLiTexts = bufferToken ? await fetchChannelRecentTexts(bufferToken, linkedInChannelId) : [];
  const liveCoverage: { x: Set<string>; linkedin: Set<string> } = { x: new Set(), linkedin: new Set() };
  for (const a of articles) {
    if (liveXTexts.some((t) => t.includes(`/${a.slug}`))) liveCoverage.x.add(a.slug);
    if (liveLiTexts.some((t) => t.includes(`/${a.slug}`))) liveCoverage.linkedin.add(a.slug);
  }

  const article = pickNextNewsArticle(articles, state.history, targetPlatform, forceSlug, liveCoverage);
  if (!article) {
    if (forceSlug) {
      console.error(
        `Published news slug "${forceSlug}" was not found in content/articles-index.json. Regenerate the articles index after publishing news.`,
      );
      process.exit(1);
    }
    console.log('All recent news articles have already been queued to X and LinkedIn.');
    return;
  }

  console.log(`Selected article for social queue: "${article.title}" (${article.slug})`);

  const captions = await generateNewsCaptions(article, geminiApiKey);

  console.log('\n--- X Caption ---');
  console.log(captions.xFullText);
  console.log(`Length: ${captions.xFullText.length} chars`);

  console.log('\n--- LinkedIn Caption ---');
  console.log(captions.linkedInFullText);
  console.log(`Length: ${captions.linkedInFullText.length} chars`);

  // Preflight check: Ensure article link and preview shell return HTTP 200 before queuing
  const articleUrl = `${SITE_URL}/${article.slug}/li`;
  try {
    const checkRes = await fetch(articleUrl, {
      method: 'GET',
      headers: { 'User-Agent': 'LinkedInBot/1.0' },
      signal: AbortSignal.timeout(10000),
    });
    if (!checkRes.ok) {
      console.warn(`[PREFLIGHT] Article URL returned HTTP ${checkRes.status}: ${articleUrl}. Skipping queue until deployed.`);
      return;
    }
    console.log(`[PREFLIGHT] Verified article is live (HTTP ${checkRes.status}): ${articleUrl}`);
  } catch (err) {
    console.warn(`[PREFLIGHT] Article check failed: ${(err as Error).message}. Skipping queue.`);
    return;
  }

  if (isDryRun) {
    console.log('\n[DRY RUN] Skipping Buffer GraphQL requests. State remains unchanged.');
    return;
  }

  if (!bufferToken) {
    console.error('BUFFER_ACCESS_TOKEN is missing. Cannot queue post.');
    process.exit(1);
  }

  const now = new Date().toISOString();
  let bufferQuotaExhausted = false;

  // Queue to X
  if (targetPlatform === 'x' || targetPlatform === 'all') {
    const alreadyQueued = state.history.some((h) => h.slug === article.slug && h.platform === 'x');
    const alreadyLiveOnX = liveXTexts.some((t) => t.includes(`/${article.slug}`));
    if ((!alreadyQueued && !alreadyLiveOnX) || forceSlug) {
      try {
        console.log(`\nQueuing to Buffer X channel (${xChannelId})...`);
        const postId = await queuePostToBuffer({
          token: bufferToken,
          channelId: xChannelId,
          text: captions.xFullText,
        });
        console.log(`✓ Queued to X: Buffer Post ID ${postId}`);
        state.history.push({
          slug: article.slug,
          platform: 'x',
          channelId: xChannelId,
          postId,
          status: 'queued',
          slot,
          date,
          queuedAt: now,
        });
      } catch (err) {
        const message = (err as Error).message;
        if (/HTTP 429\b.*(?:remaining 0|retry-after)/.test(message)) bufferQuotaExhausted = true;
        console.error(`✗ Failed to queue to X: ${message}`);
      }
    } else {
      console.log('Article already queued or live on X.');
    }
  }

  // Queue to LinkedIn
  if (targetPlatform === 'linkedin' || targetPlatform === 'all') {
    const alreadyQueued = state.history.some((h) => h.slug === article.slug && h.platform === 'linkedin');
    const alreadyLiveOnLi = liveLiTexts.some((t) => t.includes(`/${article.slug}`));
    if (bufferQuotaExhausted) {
      console.warn('Skipping LinkedIn queue this run because Buffer quota is exhausted.');
    } else if ((!alreadyQueued && !alreadyLiveOnLi) || forceSlug) {
      try {
        console.log(`\nQueuing to Buffer LinkedIn channel (${linkedInChannelId})...`);
        const articleUrl = `${SITE_URL}/${article.slug}/li`;
        const postId = await queuePostToBuffer({
          token: bufferToken,
          channelId: linkedInChannelId,
          text: captions.linkedInFullText,
          linkAttachment: {
            url: articleUrl,
            title: article.title,
            description: article.description,
          },
        });
        console.log(`✓ Queued to LinkedIn: Buffer Post ID ${postId}`);
        state.history.push({
          slug: article.slug,
          platform: 'linkedin',
          channelId: linkedInChannelId,
          postId,
          status: 'queued',
          slot,
          date,
          queuedAt: now,
        });
      } catch (err) {
        console.error(`✗ Failed to queue to LinkedIn: ${(err as Error).message}`);
      }
    } else {
      console.log('Article already queued or live on LinkedIn.');
    }
  }

  saveNewsState(stateFile, state);
  console.log(`\nUpdated state saved to ${stateFile}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run().catch((err) => {
    console.error('Fatal error in news social poster:', err);
    process.exit(1);
  });
}
