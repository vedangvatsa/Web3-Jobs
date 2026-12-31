import type { Job, Company } from '@/types';
import { getJobs } from './jobs';
import { repairFlattenedJobParagraphs } from './job-paragraph-formatting';
import { formatJobStructuredContent } from './job-structured-content';
import { transformOutsideVerbatim } from './preserve-verbatim';
import { fetchJobById, fetchJobBySlug } from './job-by-slug-record';
import { isJobAgeEligible } from './job-age-policy.mjs';
import * as cheerio from 'cheerio';
import { linkifyPlainCtaUrlsInEscapedText, linkifyPlainCtaUrlsInHtml } from './linkify-cta-urls';
import { cleanPublishText, cleanPublishHtml } from './noslop';
import { isGeneralOrPlaceholderJobTitle } from './job-filters';
import { getJobSourceIssue } from './job-source-policy';
import {
  decodeEntityEscapedMarkup,
  sanitizeJobDescriptionHtml,
} from './sanitize-html';
import { headingEchoesJobTitle } from './strip-leading-job-title';
export { headingEchoesJobTitle } from './strip-leading-job-title';
import { COMPANY_RICH_ABOUT } from './company-profiles';
import { stripThirdPartyCommunityUrls } from './community-link-sanitizer';
import {
  getJobDescriptionShardFilename,
  getJobDescriptionShardIndex,
  JOB_DESCRIPTION_SHARDS_DIRECTORY,
  type JobDescriptionShard,
} from './job-description-shards';
import { ensureDescriptionShardLoaded, getCachedDescriptionShard } from './job-description-shard-loader';

export { getJobSlug, getOneWordRole } from './job-slugs';
import { getJobContentKey, getJobSlug, getCompanySlug, getOneWordRole, normalizeJobLink } from './job-slugs';
import { cleanJobLocation } from './job-location';

import legacyArchiveJson from '../../content/legacy-slugs-archive.json';

export interface ArchivedSlugRecord {
  id?: string;
  link?: string;
  company?: string;
  title?: string;
  newSlug?: string;
  retiredReason?: string;
  recoveredFromMisattribution?: boolean;
}

let legacyArchiveCache: Record<string, ArchivedSlugRecord> | null = null;

function loadLegacyArchive(): Record<string, ArchivedSlugRecord> {
  if (legacyArchiveCache !== null) return legacyArchiveCache;
  legacyArchiveCache = legacyArchiveJson as Record<string, ArchivedSlugRecord>;
  return legacyArchiveCache;
}

function loadDescriptionShard(job: Job): JobDescriptionShard {
  const filename = getJobDescriptionShardFilename(getJobDescriptionShardIndex(job));
  const fromRemoteCache = getCachedDescriptionShard(filename);
  if (fromRemoteCache) return fromRemoteCache;
  return { version: 1, descriptions: {}, aliases: {} };
}

const runtimeRawContentByKey = new Map<string, string>();

function rememberRuntimeRawContent(job: Job, raw: string): void {
  const key = getJobContentKey(job);
  if (!key || plainTextFromHtml(raw).length < 100) return;
  runtimeRawContentByKey.set(key, raw);
}

export function getCachedRawContent(job: Job, _shardsPath = JOB_DESCRIPTION_SHARDS_DIRECTORY): string {
  const contentKey = getJobContentKey(job);
  const runtime = contentKey ? runtimeRawContentByKey.get(contentKey) : undefined;
  if (runtime) {
    return sanitizeJobDescriptionHtml(runtime, job.company, job.title);
  }
  const shard = loadDescriptionShard(job);
  const slugKey = job.slug;
  const raw = [getJobContentKey(job), job.id, slugKey]
    .filter((key): key is string => Boolean(key))
    .map((key) => shard.descriptions[shard.aliases[key] || key])
    .find((content) => typeof content === 'string')
    || job.description
    || '';
  return sanitizeJobDescriptionHtml(raw, job.company, job.title);
}

function plainTextFromHtml(value: string): string {
  if (!value) return '';
  return decodeDoubleEscapedHtml(value)
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

const FABRICATED_CONTENT_MARKERS = [
  'leading organisation in the Web3 and blockchain ecosystem',
  'passion for the Web3 space',
  'dynamic and collaborative environment where you can grow your career',
  'fast-paced environment, collaborating with talented colleagues',
];

export function hasSubstantialJobContent(job: Job): boolean {
  if (isGeneralOrPlaceholderJobTitle(job?.title)) return false;
  const raw = getCachedRawContent(job);
  if (!raw) return false;
  const text = plainTextFromHtml(raw);
  if (text.length < 100) return false;
  return !FABRICATED_CONTENT_MARKERS.some((marker) => text.includes(marker));
}

/** True when the page body is synthesized fallback copy (not employer ATS text). */
export function isGenericJobTemplateHtml(html: string): boolean {
  if (
    html.includes('Role Overview &amp; Responsibilities') ||
    html.includes('Role Overview & Responsibilities') ||
    (html.includes('What to Expect</h3>') && html.includes('Drive key projects and deliverables'))
  ) {
    return true;
  }
  return (
    html.includes('Position Overview</h3>') &&
    html.includes('Application &amp; Next Steps</h3>') &&
    html.includes('Use <strong>Apply Now</strong> above to open')
  );
}

function applyJobDescriptionProseClasses(html: string): string {
  return html
    .replace(/<h3(?![^>]*\bclass=)/gi, '<h3 class="text-lg font-bold tracking-tight text-foreground mt-6"')
    .replace(/<h4(?![^>]*\bclass=)/gi, '<h4 class="text-base font-semibold text-foreground mt-4"')
    .replace(/<p(?![^>]*\bclass=)/gi, '<p class="text-muted-foreground leading-relaxed"')
    .replace(/<ul(?![^>]*\bclass=)/gi, '<ul class="list-disc pl-5 space-y-2 my-4 text-muted-foreground"')
    .replace(/<li(?![^>]*\bclass=)/gi, '<li class="leading-relaxed"');
}

/** Plain employer text when block extraction fails — never inject unstyled ATS HTML. */
function renderEmployerDescriptionFallback(job: Job, raw: string): string {
  const formatted = formatJobContent(raw);
  const formattedPlain = plainTextFromHtml(formatted);
  if (formattedPlain.length >= 80) {
    return cleanPublishHtml(applyJobDescriptionProseClasses(formatted));
  }

  const sanitized = sanitizeJobDescriptionHtml(raw, job.company);
  const plain = plainTextFromHtml(sanitized);
  if (plain.length < 80) return buildUniqueJobPageContent(job, raw);

  const paragraphs = plain.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  let html = '<div class="space-y-6">';
  for (const paragraph of paragraphs.length > 0 ? paragraphs : [plain]) {
    html += `<p class="text-muted-foreground leading-relaxed">${escapeHtml(paragraph)}</p>`;
  }
  html += '</div>';
  return cleanPublishHtml(html);
}

/**
 * Strip all hyperlinks and raw URLs from job bodies while preserving grammatical completeness.
 */
export function stripHyperlinksFromJobHtml(html: string): string {
  if (!html) return '';
  let s = html;

  // 1. Phrasing fixes and removal of link calls-to-action & URL pointer lines
  s = s.replace(/<li[^>]*>\s*<h[1-6][^>]*>\s*関連リンク\s*<\/h[1-6]>[\s\S]*?<\/li>/gi, '');
  s = s.replace(/<h[1-6][^>]*>\s*関連リンク\s*<\/h[1-6]>\s*(?:<ul[^>]*>[\s\S]*?<\/ul>)?/gi, '');
  s = s.replace(/<a\b[^>]*>\s*地図で確認\s*<\/a>/gi, '');
  s = s.replace(/<li[^>]*>\s*<a\b[^>]*>(?:キャリアサイト|Company Deck|Wantedly stories|公式X|公式Instagram)<\/a>[\s\S]*?<\/li>/gi, '');

  // Strip standalone ATS / application URL paragraphs ("To apply for this position, please submit... [url]")
  s = s.replace(/<p[^>]*>\s*To apply for this position,?\s*please submit your application through the following link:?\s*<\/p>\s*<p[^>]*>\s*[a-z0-9.-]+\.[a-z]{2,}\/[^\s<>]+\s*<\/p>(?:\s*<p[^>]*>\s*Only applications submitted through this link will be considered\.?\s*<\/p>)?/gi, '');
  s = s.replace(/<p[^>]*>\s*(?:jobs\.ashbyhq\.com|keyrock\.com\/careers|[a-z0-9.-]+\.[a-z]{2,}\/careers)\/[^\s<>]*\s*<\/p>/gi, '');
  s = s.replace(/<p[^>]*>\s*keyrock\.com\/careers\s*<\/p>/gi, '');
  s = s.replace(/<li[^>]*>\s*(?:x\.com|fomo\.family)\/[^\s<>]+\s*<\/li>/gi, '');

  // Strip sentences that direct users to external URLs, forms, or portals
  s = s.replace(/(?:<p[^>]*>|<li>)?\s*All open roles are listed on our official careers page:[^\n<]*(?:<\/p>|<\/li>)?/gi, '');
  s = s.replace(/(?:<p[^>]*>|<li>)?\s*Official careers listing:\s*[^\n<]*(?:<\/p>|<\/li>)?/gi, '');
  s = s.replace(/(?:<p[^>]*>|<li>)?\s*To learn more,?\s*visit\s*https?:\/\/\S+(?:<\/p>|<\/li>)?/gi, '');
  s = s.replace(/(?:<p[^>]*>|<li>)?\s*Explore more opportunities at:\s*[^\n<]*(?:<\/p>|<\/li>)?/gi, '');
  s = s.replace(/(?:<p[^>]*>|<li>)?\s*Only apply directly through our careers webpage\s*\([^)]*\)\s*or\s*[^\n<]*(?:<\/p>|<\/li>)?/gi, '');
  s = s.replace(/(?:<p[^>]*>|<li>)?\s*Find out more about all of our perks &amp; benefits at\s*[^\n<]*(?:<\/p>|<\/li>)?/gi, '');
  s = s.replace(/(?:<p[^>]*>|<li>)?\s*How to Apply:\s*Apply online at\s*[^\n<]*(?:<\/p>|<\/li>)?/gi, '');
  s = s.replace(/(?:<p[^>]*>|<li>)?\s*To view our benefits at a glance,?\s*please visit the following link:\s*[^\n<]*(?:<\/p>|<\/li>)?/gi, '');
  s = s.replace(/(?:<p[^>]*>|<li>)?\s*Learn more about how we work:\s*[^\n<]*(?:<\/p>|<\/li>)?/gi, '');
  s = s.replace(/(?:<p[^>]*>|<li>)?\s*Learn about our commitment to [^.<]*at\s*[a-z0-9.-]+\.[a-z]{2,}\/[^\s<>]*(?:<\/p>|<\/li>)?/gi, '');
  s = s.replace(/(?:<p[^>]*>|<li>)?\s*Learn more:\s*goldmansachs\.com\/careers\/footer\/disability-statement\.[a-z\s]+(?:<\/p>|<\/li>)?/gi, '');
  s = s.replace(/Learn more at ey\.com\/us\/careers\.?/gi, '');
  s = s.replace(/(?:<p[^>]*>|<li>)?\s*To learn more please visit:\s*coinspaid\.com\/about-us\s*&amp;\s*coinspaid\.com\/careers(?:<\/p>|<\/li>)?/gi, '');
  s = s.replace(/\(RSVP here:\s*partiful\.com\/e\/[^\s)<>]+\)?/gi, '');

  // Strip sentences that invite clicking or external link following
  s = s.replace(/(?:^|(?<=[.!?]\s+))[^.!?]*\b(?:click here|click this link|apply online at|apply at https?|visit the following link|visit our careers page)\b[^.!?]*[.!?]?\s*/gi, '');
  s = s.replace(/(?:^|(?<=[.!?]\s+))[^.!?]*\bthrough this (?:form|link|portal)\b[^.!?]*[.!?]?\s*/gi, '');

  // Strip E-Verify and Right to Work poster lines
  s = s.replace(/In addition, Uniswap Labs participates in E-Verify\.?\s*You can view the E-Verify poster[^.]*and the Right to Work poster[^.]*\./gi, '');
  s = s.replace(/You can view the E-Verify poster[^.]*and the Right to Work poster[^.]*\./gi, '');

  // Policy references
  s = s.replace(/at\s+drw\.com\/(?:privacy-notice|california-privacy-notice)\.?/gi, 'on the official DRW privacy portal.');
  s = s.replace(/at\s+GS\.com\/careers\.?/gi, 'on the Goldman Sachs careers portal.');
  s = s.replace(/at\s+goldmansachs\.com\/[^\s<>"')]+\.?/gi, 'on the official Goldman Sachs website.');
  s = s.replace(/except as set forth within the following policy:\s*https?:\/\/\S+/gi, 'except as set forth within the official company policy.');
  s = s.replace(/\b(?:careers|benefits|about-us)\s+at\s+[a-z0-9.-]+\.[a-z]{2,}\/[^\s<>"')]+/gi, 'via the official company portal');
  s = s.replace(/paxos\.com\/careers/gi, 'the official Paxos careers site');

  // Strip empty headers left orphaned by removed apply sections (e.g. <h3>How to Apply</h3> when body is removed)
  s = s.replace(/<h[1-6][^>]*>\s*(?:How to Apply|Apply Now|Apply)\s*<\/h[1-6]>\s*(?=<h[1-6]|<\/div>|$)/gi, '');

  // 2. Convert remaining <a ...>Label</a> -> Label (or drop if label was a raw URL)
  s = s.replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, (_match, label) => {
    const cleanLabel = label.replace(/<[^>]+>/g, '').trim();
    if (/^https?:\/\//i.test(cleanLabel)) {
      return '';
    }
    return cleanLabel;
  });

  // 3. Remove any remaining raw URLs in body copy
  s = s.replace(/\(?\s*https?:\/\/[^\s<>"')\]]+[\s\)]*/gi, '');

  // 4. Tidy hanging prepositions or punctuation left behind
  s = s.replace(/\b(?:at|via|on|from|visit)\s*([.,;])/gi, '$1');
  s = s.replace(/\s{2,}/g, ' ');
  s = s.replace(/\s+([.,;:!?])/g, '$1');
  s = s.replace(/([.,;])\s*([.,])/g, '$1');
  s = s.replace(/<p[^>]*>\s*<\/p>/gi, '');
  s = s.replace(/<li[^>]*>\s*<\/li>/gi, '');

  return s;
}

const jobDetailHtmlInflight = new Map<string, Promise<string>>();

/** Load shard (with ATS fallback) and render job detail HTML for the page. */
export async function buildJobDetailContentHtml(job: Job): Promise<string> {
  const slug = job.slug || getJobSlug(job);
  const inflight = jobDetailHtmlInflight.get(slug);
  if (inflight) return inflight;

  const work = (async () => {
    // HTML-safe strip: organizer Telegram/WhatsApp/Discord community links
    // never reach job pages (Safe Browsing social-engineering flag 2026-11-12).
    const raw = stripThirdPartyCommunityUrls(await getOrFetchRawJobContent(job));
    const synthesized = buildSynthesizedJobContent(job, raw);
    return stripHyperlinksFromJobHtml(synthesized);
  })();

  jobDetailHtmlInflight.set(slug, work);
  try {
    return await work;
  } finally {
    jobDetailHtmlInflight.delete(slug);
  }
}

export async function jobPageShouldIndex(job: Job, contentHtml: string): Promise<boolean> {
  if (isGenericJobTemplateHtml(contentHtml)) return false;
  return hasSubstantialJobContent(job);
}

export function getCachedJobSummary(job: Job, maxLength = 155): string | null {
  if (!hasSubstantialJobContent(job)) return null;
  const text = plainTextFromHtml(getCachedRawContent(job));
  const clean = stripThirdPartyCommunityUrls(text);
  if (clean.length <= maxLength) return clean;
  const clipped = clean.slice(0, maxLength - 1);
  const lastSpace = clipped.lastIndexOf(' ');
  return `${clipped.slice(0, lastSpace > 80 ? lastSpace : clipped.length).trim()}...`;
}

const ROLE_FAMILY_RULES: Array<[string, RegExp]> = [
  ['engineering', /engineer|developer|software|frontend|backend|full.?stack|protocol|smart contract|devops|infrastructure/i],
  ['security', /security|risk|fraud|trust|compliance/i],
  ['data', /data|analytics|quant|research|machine learning|ml engineer/i],
  ['product', /product|program manager|project manager|roadmap/i],
  ['design', /design|creative|ux|user experience/i],
  ['marketing', /marketing|content|brand|growth|seo|communications/i],
  ['sales', /sales|account executive|business development|partnerships/i],
  ['operations', /operations|support|customer success|people|human resources|recruit/i],
  ['legal and finance', /legal|counsel|finance|accounting|treasury|tax/i],
  ['community', /community|developer relations|developer advocate|ecosystem/i],
];

const COMMON_ROLE_WORDS = new Set([
  'about', 'company', 'team', 'role', 'work', 'working', 'will', 'you', 'your', 'our', 'with',
  'from', 'that', 'this', 'for', 'and', 'the', 'are', 'have', 'has', 'not', 'who', 'what',
  'their', 'they', 'than', 'into', 'across', 'more', 'their', 'years', 'experience', 'required',
  'preferred', 'including', 'responsibilities', 'qualifications', 'requirements', 'benefits',
]);

function inferRoleFamily(job: Job): string {
  const roleText = `${job.title} ${getDepartmentLabel(job) || ''}`;
  return ROLE_FAMILY_RULES.find(([, pattern]) => pattern.test(roleText))?.[0] || 'specialist';
}

function getDepartmentLabel(job: Job): string | null {
  if (typeof job.department === 'string' && job.department.trim()) return job.department.trim();
  if (Array.isArray(job.department)) {
    const values = job.department.filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
    if (values.length > 0) return values.join(', ');
  }
  return null;
}

function extractRoleSignals(job: Job, sourceText: string): string[] {
  const signals = new Set<string>();
  const department = getDepartmentLabel(job);
  if (department) signals.add(department);

  // Keep only recognizable, source-derived nouns/technologies. We never copy
  // a source sentence; these short labels are used to make the role brief
  // specific without republishing employer-authored prose.
  const knownTerms = sourceText.match(/\b(?:API|APIs|AI|ML|SQL|SDK|DeFi|NFT|DAO|EVM|Web3|Ethereum|Solana|Rust|Go|Python|TypeScript|JavaScript|React|Kotlin|Swift|Golang|Docker|Kubernetes|GraphQL|Postgres|PostgreSQL|AWS|GCP|Azure|Figma|Salesforce|Jira)\b/g) || [];
  for (const term of knownTerms) {
    const normalized = term.replace(/\s+/g, ' ').trim();
    if (normalized.length < 3 || COMMON_ROLE_WORDS.has(normalized.toLowerCase())) continue;
    signals.add(normalized);
    if (signals.size >= 5) break;
  }

  if (signals.size === 0) signals.add(inferRoleFamily(job));
  return [...signals].slice(0, 5);
}

function getJobSourceHost(link?: string): string {
  if (!link) return 'the employer site';
  try {
    return new URL(link).hostname.replace(/^www\./, '');
  } catch {
    return 'the employer site';
  }
}

function editorializeParagraph(text: string, job: Job): string {
  const t = text.trim();
  if (!t) return '';
  if (t.length < 180) return t;
  const sentences = t.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (sentences.length <= 1) return t.slice(0, 500);
  // Keep original prose intact for official posting presentation
  if (sentences.length >= 2) {
    return `${sentences[0].trim()} ${sentences[1].trim()}`.slice(0, 500);
  }
  return t.slice(0, 500);
}

function getSectionIntro(heading: string, job: Job): string | null {
  return null;
}

function formatLeverSalaryRange(range: { min?: number; max?: number; currency?: string; interval?: string } | undefined): string {
  if (!range?.min || !range.max) return '';
  const interval = range.interval?.replace(/-/g, ' ').replace('salary', '').trim();
  return `<p>Salary: ${range.currency || 'USD'} ${range.min.toLocaleString()} - ${range.currency || 'USD'} ${range.max.toLocaleString()}${interval ? ` ${interval}` : ''}</p>`;
}

/**
 * Detailed but not verbatim: renders every section/bullet from the employer
 * posting, wrapped in original editorial framing (intro sentences per section,
 * synthesized openers for long prose). Short factual bullets are kept as facts;
 * long prose paragraphs are editorialized rather than copied verbatim. This
 * keeps the page useful and index-worthy without being a mirror of the ATS.
 */
export async function getOrFetchRawJobContent(job: Job): Promise<string> {
  await ensureDescriptionShardLoaded(job);
  const cached = getCachedRawContent(job);
  const isFlattened = Boolean(cached && cached.length > 200 && !cached.includes('\n') && !cached.includes('<p') && !cached.includes('<div') && !cached.includes('<li') && !cached.includes('<h'));
  if (cached && plainTextFromHtml(cached).length >= 100 && !isFlattened) {
    rememberRuntimeRawContent(job, cached);
    return cached;
  }
  const fetched = await fetchJobOriginalContent(job);
  if (plainTextFromHtml(fetched).length >= 100 && !fetched.includes('Role Overview &amp; Responsibilities')) {
    rememberRuntimeRawContent(job, fetched);
  }
  return fetched;
}

function spinJobPostingBlock(text: string, type: 'h3' | 'h4' | 'p' | 'li', isAboutSection: boolean): string {
  let cleaned = text.trim();
  if (!cleaned) return '';

  if (type === 'h4') {
    return cleaned.replace(/[:]+$/, '');
  }

  if (type === 'h3') {
    const lower = cleaned.toLowerCase();
    // Canonical renames. When the source heading carries substantial extra
    // prose beyond the canonical phrase (e.g. "Responsibilities span the
    // following areas"), the canonical name is kept ONLY if it covers most of
    // the text; otherwise the author's fuller heading is preserved verbatim so
    // no words are silently dropped (the old code returned just the canonical
    // name and deleted the remainder).
    const mappings: Array<[RegExp, string]> = [
      [/^(what you will do|what you.?ll do|key responsibilities|responsibilities|core responsibilities|essential duties|duties|your role|what the role entails)/i, 'Key Responsibilities'],
      [/^(what we (?:are|.?re) looking for|requirements|qualifications|required qualifications|key requirements|minimum qualifications|basic qualifications|you.?ll excel in this role|you will excel in this role|required)/i, 'Qualifications & Requirements'],
      [/^(who you are|who you.?re|about you|candidate profile|profile|what you bring)/i, 'Candidate Profile & Mindset'],
      [/^(bonus points|bonus if you have|nice to have|preferred qualifications|preferred skills|plus points|what.?s nice to have)/i, 'Preferred / Nice-to-Have Qualifications'],
      [/^(our benefits|company benefits)/i, 'Company Benefits'],
      [/^(what we offer|benefits|perks|compensation|rewards|why join us|life at|our perks|perks that empower you)/i, 'Perks & Compensation'],
      [/^(you.?ll know you.?re winning|how success is measured|what success looks like|measuring success)/i, 'What Success Looks Like'],
      [/^(why this role matters|why you.?ll love)/i, "Why This Role Matters & What's In It For You"],
      [/^(the opportunity|opportunity|the mission|mission|(?:r)?ole overview|job summary|position summary)/i, 'The Opportunity & Scope'],
      [/^(about the organization|about the foundation)/i, 'About the Organization'],
      [/^(about us|about the company|who we are|company overview)/i, 'About the Company'],
    ];
    for (const [pattern, canonical] of mappings) {
      if (pattern.test(lower)) {
        const stripped = cleaned.replace(/[:]+$/, '').trim();
        if (stripped.length > canonical.length + 12) return stripped;
        return canonical;
      }
    }
    return cleaned.replace(/[:]+$/, '');
  }

  if (type === 'p' || type === 'li') {
    return cleaned;
  }

  return cleaned;
}

export function buildSynthesizedJobContent(job: Job, rawContentOverride?: string): string {
  const raw = rawContentOverride
    ? sanitizeJobDescriptionHtml(rawContentOverride, job.company)
    : getCachedRawContent(job);
  if (raw && (raw.startsWith('<div class="space-y-6">') || raw.startsWith('<div class="space-y-'))) {
    if (isGenericJobTemplateHtml(raw)) return buildJobContentFallbackHtml(job);
    return repairFlattenedJobParagraphs(cleanPublishHtml(applyJobDescriptionProseClasses(raw)));
  }
  const plainLen = plainTextFromHtml(raw).length;
  if (!raw || plainLen < 100) return buildJobContentFallbackHtml(job);

  const blocks = cleanAndExtractBlocks(raw, job);
  if (blocks.length === 0) {
    return renderEmployerDescriptionFallback(job, raw);
  }

  const location = cleanJobLocation(job.location) || 'the employer-specified location';
  const department = getDepartmentLabel(job);
  const isDeptSameAsCompany = department && department.toLowerCase().trim() === job.company.toLowerCase().trim();
  const teamLine = department && !isDeptSameAsCompany ? ` in ${escapeHtml(department)}` : '';

  let html = '<div class="space-y-6">';

  let currentListOpen = false;
  let isAboutSection = false;
  let pendingHeading: string | null = null;
  let pendingIntro: string | null = null;
  let bodyStarted = false;

  const flushList = () => {
    if (currentListOpen) { html += '</ul>'; currentListOpen = false; }
  };

  // Normalized text of the last emitted h3: ATS postings (esp. Lever `lists`)
  // often repeat a section heading back-to-back ("Key Responsibilities" x2).
  // Emitting the repeat splits one list in two; the repeat is dropped and its
  // items merge under the first. Only CONSECUTIVE repeats merge — a different
  // heading in between means a genuinely new section, which stays faithful.
  let lastEmittedH3Norm = '';
  const normHeading = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
  // True when the pending heading came from a trailing-label split (below)
  // rather than a real heading block: a subsequent REAL heading supersedes
  // it (dropped, never rendered as a lone header).
  let pendingIsTrailLabel = false;

  const emitPendingHeading = () => {
    if (pendingHeading) {
      html += pendingHeading;
      if (pendingIntro) html += `<p class="text-sm text-muted-foreground mb-3">${pendingIntro}</p>`;
      pendingHeading = null;
      pendingIntro = null;
      pendingIsTrailLabel = false;
    }
  };
  const dropTrailPendingHeading = () => {
    if (pendingIsTrailLabel) {
      pendingHeading = null;
      pendingIntro = null;
      pendingIsTrailLabel = false;
    }
  };

  const emitParagraphHtml = (text: string) => {
    if (text.trim()) {
      emitPendingHeading();
      html += `<p class="text-muted-foreground leading-relaxed">${text}</p>`;
      bodyStarted = true;
    }
  };

  for (const block of blocks) {
    if (block.type === 'html') {
      flushList();
      dropTrailPendingHeading();
      emitPendingHeading();
      html += block.text;
      bodyStarted = true;
      continue;
    }
    if (block.type === 'h3' || block.type === 'h4') {
      flushList();
      dropTrailPendingHeading();
      emitPendingHeading();
      const isH3 = block.type === 'h3';
      if (isH3) isAboutSection = /about|who we are|company overview|mission/i.test(block.text);
      const spunHeading = spinJobPostingBlock(block.text, block.type, isAboutSection).replace(/[:]+$/, '').trim();
      // Safety net: a heading that somehow still carries a paragraph (>140
      // chars) is demoted to a paragraph rather than rendered as a giant <h3>.
      if (!spunHeading || spunHeading.length > 140) {
        if (spunHeading) emitParagraphHtml(renderInlineMd(escapeHtml(spunHeading)));
        continue;
      }
      const norm = normHeading(spunHeading);
      if (isH3 && norm && norm === lastEmittedH3Norm) continue;
      if (!isH3) lastEmittedH3Norm = '';
      // Skip title-echo headings ("WEEX-Backend Engineer (Java)" as an <h3>):
      // the page H1 already carries the title, so echo headings only add noise.
      if (isH3 && job?.title && headingEchoesJobTitle(job.title, spunHeading)) continue;
      // Greenhouse often stacks "Who we are" → About the Company, then "About {Company}".
      if (isH3 && job?.company) {
        const companyNorm = normHeading(job.company);
        const aboutCompanyNorm = normHeading(`About ${job.company}`);
        const isCompanyAboutHeading = norm === aboutCompanyNorm || norm === companyNorm;
        if (
          isCompanyAboutHeading &&
          (lastEmittedH3Norm === 'aboutthecompany' || lastEmittedH3Norm === 'whoweare')
        ) {
          isAboutSection = true;
          continue;
        }
      }
      const intro = isH3 ? getSectionIntro(spunHeading, job) : null;
      const rendered = renderInlineMd(escapeHtml(spunHeading));
      pendingHeading = isH3
        ? `<h3 class="text-xl font-bold tracking-tight text-foreground mt-8 mb-3">${rendered}</h3>`
        : `<h4 class="text-lg font-semibold tracking-tight text-foreground mt-6 mb-2">${rendered}</h4>`;
      pendingIntro = intro || null;
      pendingIsTrailLabel = false;
      if (isH3 && norm) lastEmittedH3Norm = norm;
      bodyStarted = true;
      continue;
    }
    if (block.type === 'li') {
      const spunText = spinJobPostingBlock(block.text, 'li', isAboutSection);
      let text = renderInlineMd(escapeHtml(spunText));
      text = text.replace(/^[-*•·▪–—\u2010-\u2015]\s+/, '');
      // Trailing section labels glued to the last bullet ("...temperatures
      // Safety Requirements", "...skills Physical requirements and work
      // environment") become a pending sub-heading for what follows instead
      // of dangling inside the bullet. The trimmed bullet renders first under
      // the current section; the label stays pending (dropped silently if a
      // real heading or nothing follows, so lone headers never render).
      // (First label word must be capitalized: lowercase tails like "...meets
      // all safety requirements" are prose, not labels. Later words accept
      // either case: "...Physical requirements and work environment".)
      const trailLabel = text.match(/^(.*?\S)\s+((?:Safety Requirements|Physical Demands|Physical [Rr]equirements|About the (?:Company|Role|Team))(?:\s+and\s+(?:[Ww]ork [Ee]nvironment|Safety Requirements|Physical Demands))?)\s*$/);
      if (trailLabel && trailLabel[1].length > 20) {
        text = trailLabel[1];
        const headColon = text.match(/^([A-Za-z0-9\s/&-]+):(\s+.*)$/);
        if (headColon && headColon[1].length < 40) text = `<strong>${headColon[1]}:</strong>${headColon[2]}`;
        emitPendingHeading();
        if (!currentListOpen) { html += '<ul class="list-disc pl-5 space-y-2 my-4">'; currentListOpen = true; }
        html += `<li>${text}</li>`;
        flushList();
        pendingHeading = `<h4 class="text-lg font-semibold tracking-tight text-foreground mt-6 mb-2">${renderInlineMd(escapeHtml(trailLabel[2]))}</h4>`;
        pendingIntro = null;
        pendingIsTrailLabel = true;
        continue;
      }
      const colonMatch = text.match(/^([A-Za-z0-9\s/&-]+):(\s+.*)$/);
      if (colonMatch && colonMatch[1].length < 40) text = `<strong>${colonMatch[1]}:</strong>${colonMatch[2]}`;
      emitPendingHeading();
      if (!currentListOpen) { html += '<ul class="list-disc pl-5 space-y-2 my-4">'; currentListOpen = true; }
      html += `<li>${text}</li>`;
      bodyStarted = true;
      continue;
    }

    // Paragraph branch: intercept markdown headings and bullet lines that slipped through
    if (block.type === 'p' && /^#{2,4}\s+/.test(block.text)) {
      flushList();
      dropTrailPendingHeading();
      emitPendingHeading();
      const hText = block.text.replace(/^#{2,4}\s+/, '').replace(/[:]+$/, '').trim();
      const rendered = renderInlineMd(escapeHtml(hText));
      pendingHeading = `<h3 class="text-xl font-bold tracking-tight text-foreground mt-8 mb-3">${rendered}</h3>`;
      continue;
    }

    if (block.type === 'p' && /^[-*•·▪–—\u2010-\u2015]\s+/.test(block.text)) {
      let text = renderInlineMd(escapeHtml(block.text));
      text = text.replace(/^[-*•·▪–—\u2010-\u2015]\s+/, '');
      const colonMatch = text.match(/^([A-Za-z0-9\s/&-]+):(\s+.*)$/);
      if (colonMatch && colonMatch[1].length < 40) text = `<strong>${colonMatch[1]}:</strong>${colonMatch[2]}`;
      emitPendingHeading();
      if (!currentListOpen) { html += '<ul class="list-disc pl-5 space-y-2 my-4">'; currentListOpen = true; }
      html += `<li>${text}</li>`;
      continue;
    }

    flushList();
    const spunPara = spinJobPostingBlock(block.text, 'p', isAboutSection);
    if (!bodyStarted && job?.title && headingEchoesJobTitle(job.title, spunPara)) continue;
    const text = renderInlineMd(escapeHtml(spunPara));
    if (text.trim()) {
      emitPendingHeading();
      html += `<p class="text-muted-foreground leading-relaxed">${text}</p>`;
      bodyStarted = true;
    }
  }
  flushList();
  // Real section headings (Application Guidelines, etc.) must still render
  // when the ATS posting ends on that heading or the following copy is
  // stripped as boilerplate. Trailing-label splits stay silent.
  if (pendingIsTrailLabel) {
    pendingHeading = null;
    pendingIntro = null;
    pendingIsTrailLabel = false;
  } else {
    emitPendingHeading();
  }
  html += '</div>';
  // Fuse back-to-back lists (e.g. after a duplicate-heading merge) so one
  // section renders as one continuous bullet list, not two stacked ones.
  html = html.replace(/<\/ul>\s*<ul[^>]*>/g, '');
  const cleanedHtml = repairFlattenedJobParagraphs(cleanPublishHtml(html.replace(/#{2,}HEADING###/g, '')));
  const visibleText = plainTextFromHtml(cleanedHtml);
  const minVisibleChars = 180;
  if (visibleText.length >= minVisibleChars) return cleanedHtml;
  if (visibleText.length >= 100 && blocks.length >= 2) return cleanedHtml;
  if (plainLen >= 100) return renderEmployerDescriptionFallback(job, raw);
  return buildJobContentFallbackHtml(job, raw);
}

/** Last-resort job body when ATS/shard text is missing or too short — uses company profile when available. */
export function buildJobContentFallbackHtml(job: Job, employerHtml = ''): string {
  const sourceText = plainTextFromHtml(employerHtml || getCachedRawContent(job));
  const family = inferRoleFamily(job);
  const signals = extractRoleSignals(job, sourceText);
  const title = escapeHtml(job?.title || 'Role');
  const companyName = escapeHtml(job?.company || 'Company');
  const companySlug = getCompanySlug(job?.company || '');
  const companyAbout = companySlug
    ? COMPANY_RICH_ABOUT[companySlug] ||
      COMPANY_RICH_ABOUT[companySlug.replace(/-labs$|-foundation$/, '')]
    : undefined;
  const location = escapeHtml(cleanJobLocation(job?.location) || 'Remote / Hybrid');
  const department = escapeHtml(getDepartmentLabel(job) || family);

  const focus = signals.length > 1
    ? `${signals.slice(0, -1).join(', ')}, and ${signals.at(-1)}`
    : signals[0];

  let html = `<div class="space-y-6">`;

  if (companyAbout) {
    html += `<div class="rounded-xl border border-border/50 bg-muted/30 p-6 space-y-3">
      <h3 class="text-lg font-semibold text-foreground">About ${companyName}</h3>
      <p class="text-sm leading-relaxed text-muted-foreground">${escapeHtml(companyAbout)}</p>
    </div>`;
  }

  html += `<div class="space-y-4">
    <h3 class="text-lg font-semibold text-foreground">Position Overview</h3>
    <p class="text-sm leading-relaxed text-muted-foreground">
      <strong>${companyName}</strong> is recruiting for a <strong>${title}</strong> role (${department}).
      This opening is listed for <strong>${location}</strong> and sits within ${companyName}'s ${escapeHtml(family)} workstream on Web3 and blockchain products.
    </p>`;

  if (focus) {
    html += `<p class="text-sm leading-relaxed text-muted-foreground">
      Based on the posting title and team context, likely focus areas include <strong>${escapeHtml(focus)}</strong>.
      Full requirements, compensation bands, and interview steps are maintained on ${companyName}'s official careers site.
    </p>`;
  }

  html += `<div class="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
      <div class="p-4 rounded-lg border border-border/40 bg-card">
        <div class="text-xs font-medium text-muted-foreground uppercase tracking-wider">Department</div>
        <div class="text-sm font-semibold text-foreground mt-1">${department}</div>
      </div>
      <div class="p-4 rounded-lg border border-border/40 bg-card">
        <div class="text-xs font-medium text-muted-foreground uppercase tracking-wider">Location / Setup</div>
        <div class="text-sm font-semibold text-foreground mt-1">${location}</div>
      </div>
    </div>

    <h3 class="text-lg font-semibold text-foreground mt-6">Application &amp; Next Steps</h3>
    <p class="text-sm leading-relaxed text-muted-foreground">
      Use <strong>Apply Now</strong> above to open ${companyName}'s live application page.
      That source lists the authoritative job description, eligibility, and any updates published after this listing was indexed.
    </p>
  </div></div>`;

  return cleanPublishHtml(html);
}

/** @deprecated Prefer {@link buildJobContentFallbackHtml} — kept for scripts/tests that reference the old name. */
export function buildUniqueJobPageContent(job: Job, employerHtml = ''): string {
  return buildJobContentFallbackHtml(job, employerHtml);
}

/** Strip ATS heading labels that survive plain-text extraction (no colon). */
function stripJobPreviewBoilerplate(text: string, job: Job): string {
  const company = (job.company || '').trim();
  const escapedCompany = company.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');

  let out = text
    .replace(/\bWho we are\s+/gi, ' ')
    .replace(/\bAbout the team\s+/gi, ' ')
    .replace(/\bAbout us\s+/gi, ' ');

  out = out.replace(/^About\s+(?:this role|the role|the opportunity|you|our team|our company)\s+/i, '');

  // Greenhouse/Lever: "About StripeStripe is…" or "About WarpWarp is…" (label + brand glued).
  out = out.replace(/^About\s+([A-Za-z0-9][A-Za-z0-9&.'-]{1,48}?)\1\b/i, '$1 ');

  if (escapedCompany) {
    out = out.replace(new RegExp(`\\bAbout (?:the )?${escapedCompany}\\s+`, 'gi'), '');
    out = out.replace(new RegExp(`^${escapedCompany}\\s+${escapedCompany}\\b`, 'i'), `${company} `);
    out = out.replace(
      new RegExp(`^About\\s+${escapedCompany}${escapedCompany}\\b`, 'i'),
      `${company} `,
    );
  }

  // Sub-brand lines: "About Aura by Hex TrustAura by Hex Trust is…"
  out = out.replace(/^About\s+[A-Za-z0-9][^.!?]{0,120}?\b([A-Za-z0-9][A-Za-z0-9\s.'-]{4,60}?)\1\b/i, '$1 ');

  return out.replace(/\s+/g, ' ').trim();
}

export function buildUniqueJobMetaDescription(job: Job): string {
  const raw = getCachedRawContent(job);
  let text = plainTextFromHtml(raw);

  if (text && text.length >= 40) {
    const title = (job.title || '').trim();
    const company = (job.company || '').trim();
    const escapedTitle = title.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const escapedCompany = company.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');

    // Strip boilerplate headers, ATS preambles, and repeated titles
    text = text
      .replace(new RegExp('^\\s*' + escapedTitle + '[:\\s-]*', 'i'), '')
      .replace(/^Role Overview:?\s*/i, '')
      .replace(/^Position Overview:?\s*/i, '')
      .replace(/^Job Description:?\s*/i, '')
      .replace(/^About the (role|position|job):?\s*/i, '')
      .replace(new RegExp('^About (the )?' + escapedCompany + '[:\\s-]*', 'i'), '')
      .replace(/^About (the )?[^:]{2,35}:\s*/i, '')
      .replace(/^Overview:?\s*/i, '')
      .replace(/^Company Description:?\s*/i, '')
      .replace(/^Who we are:?\s*/i, '')
      .replace(/^Responsibilities:?\s*/i, '')
      .replace(/^Key Responsibilities:?\s*/i, '')
      .replace(new RegExp('^\\s*' + escapedTitle + '[:\\s-]*', 'i'), '')
      .replace(/^Role Overview:?\s*/i, '')
      .trim();

    text = stripJobPreviewBoilerplate(text, job);

    // Protect common abbreviations from splitting sentences falsely
    const normalized = text.replace(/\b(Inc|Corp|Ltd|Co|No|vs|approx|e\.g|i\.e)\.\s+/g, '$1_DOT_ ');
    const rawSentences = normalized.match(/[^.!?]+[.!?]+/g) || [];
    const sentences = rawSentences.map((s) => s.replace(/_DOT_\s+/g, '. ').trim());

    const isJunk = (s: string) => {
      return (
        /equal opportunity|affirmative action|accommodations|privacy notice|background check|cookie|upgrade your browser|browser is not supported|all qualified applicants|without regard to|veteran status|disability status|screen reading technology|compatible screen reader/i.test(s) ||
        s.length < 40
      );
    };

    let longFallback: string | null = null;
    // Scan first 8 sentences for an ideal, complete sentence between 50 and 155 characters
    for (const s of sentences.slice(0, 8)) {
      let clean = s
        .replace(/^(Role Overview|Responsibilities|About the role|Position Overview|Job Description):?\s*/i, '')
        .replace(/^About [^:]{2,35}:\s*/i, '')
        .replace(/.*?\b(Who we are|About us|About the company|About our team):?\s*/i, '')
        .replace(/^[^a-zA-Z0-9"'(]+/, '')
        .trim();

      clean = stripJobPreviewBoilerplate(clean, job);

      if (/^About\b/i.test(clean)) continue;

      if (isJunk(clean)) continue;

      if (clean.length >= 50 && clean.length <= 155) {
        if (!/[.!?]$/.test(clean)) clean += '.';
        return clean;
      }

      if (!longFallback && clean.length > 155) {
        const trimmed = clean.slice(0, 152).replace(/\s+\S*$/, '').replace(/[,;:\s-]+$/, '');
        if (trimmed.length >= 60) {
          longFallback = `${trimmed}...`;
        }
      }
    }

    if (longFallback) return longFallback;
  }

  // Graceful, informative, word-boundary-safe fallback under 155 characters
  const trimAtWord = (text: string, maxLen: number): string => {
    if (text.length <= maxLen) return text;
    const cut = text.slice(0, maxLen).replace(/\s+\S*$/, '').replace(/[,;:\-\/&]+$/, '').trim();
    return cut || text.slice(0, maxLen).trim();
  };
  const cleanTitle = (job.title || 'Role').replace(/\s*[\(\[].*?[\)\]]/g, '').trim() || (job.title || 'Role').trim();
  const shortTitle = trimAtWord(cleanTitle, 52);
  const company = job.company?.trim() || 'the team';
  const loc = cleanJobLocation(job.location || (job.isRemote ? 'Remote' : ''));
  const locSuffix = loc && !shortTitle.toLowerCase().includes(loc.toLowerCase()) ? ` (${trimAtWord(loc, 28)})` : '';

  const opt1 = `${shortTitle} at ${company}${locSuffix}. View role details, requirements, and apply directly on Hashtag Web3.`;
  if (opt1.length <= 155) return opt1;

  const opt2 = `Join ${company} as ${shortTitle}${locSuffix}. View responsibilities, requirements, and apply directly.`;
  if (opt2.length <= 155) return opt2;

  const opt3 = `Explore the ${trimAtWord(cleanTitle, 40)} role at ${company} on Hashtag Web3.`;
  if (opt3.length <= 155) return opt3;

  return `Explore this ${company} opening on Hashtag Web3.`;
}

/**
 * Resolves a job by its short slug.
 */
export type JobSlugResolution =
  | { kind: 'exact'; job: Job; canonicalSlug: string }
  | { kind: 'unknown'; job: null; canonicalSlug: null };


function isUsableArchiveLink(link?: string): link is string {
  if (!link || typeof link !== 'string') return false;
  const t = link.trim();
  if (!/^https?:\/\//i.test(t)) return false;
  try {
    const host = new URL(t).hostname.toLowerCase();
    // Internal fallbacks carry no source identity — never redirect off them.
    if (host === 'hashtagweb3.com' || host.endsWith('.hashtagweb3.com')) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Pure identity match: find the live job that is the same source posting as
 * an archived slug record (same normalized employer URL). Used to 308 old
 * slugs to the live canonical instead of serving stale copies or 404ing.
 */
const normalizedLinkCache = new Map<string, string>();
function normalizedLinkCached(link: string): string {
  let v = normalizedLinkCache.get(link);
  if (v === undefined) {
    v = normalizeJobLink(link);
    if (normalizedLinkCache.size > 50000) normalizedLinkCache.clear();
    normalizedLinkCache.set(link, v);
  }
  return v;
}

/**
 * Find the live job that corresponds to an archived/retired slug so old slugs
 * redirect seamlessly to the new slug instead of 404ing.
 */
export function findLiveJobForArchived(
  archived: ArchivedSlugRecord,
  liveJobs: Job[]
): Job | null {
  if (getJobSourceIssue(archived)) return null;
  liveJobs = liveJobs.filter(job => isJobAgeEligible(job) && !getJobSourceIssue(job));
  if (isUsableArchiveLink(archived.link)) {
    const wanted = normalizedLinkCached(archived.link!);
    return liveJobs.find(job => job.link && normalizedLinkCached(job.link) === wanted) || null;
  }
  // 1. Direct newSlug pointer
  if (archived.newSlug) {
    const target = liveJobs.find((j) => j.slug === archived.newSlug && archived.id === j.id && (!archived.company || archived.company.toLowerCase().trim() === j.company.toLowerCase().trim()));
    if (target) return target;
  }

  // 2. Exact job ID match
  if (archived.id) {
    const target = liveJobs.find((j) => j.id === archived.id && (!archived.company || j.company.toLowerCase().trim() === archived.company.toLowerCase().trim()));
    if (target) return target;
  }

  return null;
}

/** Root paths reserved for historical job links. */
export function getLegacyJobSlugs(): string[] {
  return Object.keys(loadLegacyArchive()).map((slug) => slug.toLowerCase().trim());
}

export function getRemediatedJobSlugs(): string[] {
  return Object.entries(loadLegacyArchive()).filter(([, record]) => !!getJobSourceIssue(record) || record.recoveredFromMisattribution).map(([slug]) => slug);
}

export function isRetiredJobSlug(slug: string): boolean {
  const record = loadLegacyArchive()[slug.toLowerCase().trim()];
  return !!record && !!getJobSourceIssue(record);
}

export function isRemediatedJobSlug(slug: string): boolean {
  const record = loadLegacyArchive()[slug.toLowerCase().trim()];
  return !!record && (!!getJobSourceIssue(record) || !!record.recoveredFromMisattribution);
}

export async function resolveJobSlug(slug: string): Promise<JobSlugResolution> {
  const cleanSlug = slug.toLowerCase().trim();

  const exact = await fetchJobBySlug(cleanSlug);
  if (exact) {
    return { kind: 'exact', job: exact, canonicalSlug: exact.slug! };
  }

  // Root URLs may use employer posting ids; map id → canonical short slug.
  const byId = await fetchJobById(cleanSlug);
  if (byId?.slug) {
    return { kind: 'exact', job: byId, canonicalSlug: byId.slug };
  }

  const legacyMap = loadLegacyArchive();
  const archived = legacyMap[cleanSlug];
  if (archived) {
    if (getJobSourceIssue(archived)) return { kind: 'unknown', job: null, canonicalSlug: null };
    if (archived.newSlug) {
      const targetJob = await fetchJobBySlug(archived.newSlug);
      if (targetJob?.slug && findLiveJobForArchived(archived, [targetJob])) {
        return { kind: 'exact', job: targetJob, canonicalSlug: targetJob.slug };
      }
    }
    const allJobs = await getJobs();
    const live = findLiveJobForArchived(archived, allJobs);
    if (live?.slug) {
      return { kind: 'exact', job: live, canonicalSlug: live.slug };
    }
    return { kind: 'unknown', job: null, canonicalSlug: null };
  }

  return { kind: 'unknown', job: null, canonicalSlug: null };
}

export async function getJobBySlug(slug: string): Promise<Job | null> {
  const resolved = await resolveJobSlug(slug);
  return resolved.job;
}

/**
 * Returns all jobs with their short, pretty slugs.
 */
export async function getAllJobsWithSlugs(): Promise<{ job: Job; slug: string }[]> {
  const jobs = await getJobs();
  return jobs.map((job) => ({
    job,
    slug: getJobSlug(job),
  }));
}

/**
 * Clean up HTML tags and extract structured block elements using Cheerio.
 */
function cleanAndExtractBlocks(html: string, job?: Job): Array<{ type: 'h3' | 'h4' | 'p' | 'li' | 'html'; text: string }> {
  const decoded = transformOutsideVerbatim(transformOutsideVerbatim(html, decodeEntityEscapedMarkup), prepareJobBlockMarkup);
  let $ = cheerio.load(decoded);

  // If a scoped job description container exists (e.g. Ripple / custom ATS wrapper dumps), focus on it
  if ($('.single-job-content').length > 0) {
    const sub = $('.single-job-content').html();
    if (sub) $ = cheerio.load(sub);
  }

  return extractJobBlocks($, html, job);
}

function prepareJobBlockMarkup(html: string): string {
  let decoded = linkifyPlainCtaUrlsInHtml(html.replace(/&nbsp;/g, ' '));

  // Normalize non-breaking hyphens (\u2010, \u2011, \u2012)
  decoded = decoded.replace(/[\u2010\u2011\u2012]/g, '-');

  // Pre-split markdown headings: "## Heading", "### Heading", "<p>## Heading</p>"
  decoded = decoded.replace(/(?:<p>|<br\s*\/?>|\n|^)\s*#{1,6}\s+([^<\n]+?)(?:<\/p>|\n|$)/gi, '\n\n###HEADING###$1\n');

  // Strip trailing dash after period before line/tag break
  decoded = decoded.replace(/\.\s*[-–—\u2010-\u2015]\s*(?=<\/p>|\n|$)/g, '.');

  // Pre-split headings that collide with sentence end or start of text.
  // NOTE: the space-separated (colon-less) form must only fire when the next
  // character is truly uppercase. The pattern carries the /i flag, which also
  // makes [A-Z0-9] lookaheads match lowercase — so the check is re-done here
  // with a case-SENSITIVE test. Without this, mid-sentence phrases like
  // "Responsibilities span..." lose the header word to a phantom heading and
  // orphan the remainder ("span the following areas:") as a fragment.
  const headerWords = 'Requirements|Responsibilities|Core Responsibilities|Key Responsibilities|Qualifications|What you will do|What you.ll do|What we.re looking for|Candidate Profile|Who you are|Benefits|Perks|Compensation|About the company|About the role|Working terms|Skills|Mission|What we offer';
  decoded = decoded.replace(
    new RegExp(`(?:^|([.!?]))\\s*(${headerWords})\\s*(?::\\s*|\\s+(?=[A-Z0-9]))[-*•·▪]?\\s*`, 'gi'),
    (full: string, p1: string, p2: string, offset: number, whole: string) => {
      const tail = full.slice(full.toLowerCase().lastIndexOf(p2.toLowerCase()) + p2.length);
      if (!tail.includes(':')) {
        // Strictly require an uppercase/digit boundary. In particular a "<"
        // (tag) does NOT qualify: the header word may sit inside markup
        // mid-phrase ("...skills <strong>requirements</strong> and..."),
        // where splitting eats the word and orphans the rest.
        const nextChar = whole[offset + full.length] || '';
        if (!/[A-Z0-9]/.test(nextChar)) return full;
      }
      return (p1 ? `${p1}\n\n` : '') + `###HEADING###${p2}\n`;
    },
  );

  decoded = cleanPublishText(decoded);

  // Pre-split Chinese bracket headings like 【岗位职责】 or 【任职要求】
  decoded = decoded.replace(/(?:<br\s*\/?>|\n|^)\s*([【\[][^】\]]+[】\]])/g, '\n\n###HEADING###$1\n');
  decoded = decoded.replace(/(?:<br\s*\/?>|\n)\s*(\d+[、．])/g, '\n- $1');

  // Pre-split inline bullets (run after cleanPublishText so converted dashes are caught)
  decoded = decoded.replace(/([;\.\?!])\s*[-*•·▪–—\u2010-\u2015]\s+([A-Z0-9])/g, '$1\n- $2');
  decoded = decoded.replace(/([a-z0-9\)])\s*\.-\s*([A-Z])/g, '$1.\n- $2');
  decoded = decoded.replace(/:\s*[-*•·▪–—\u2010-\u2015]\s+([A-Z0-9])/g, ':\n- $1');
  decoded = decoded.replace(/([;\.\?!:])\s*\*\s+([A-Z0-9])/g, '$1\n- $2');

  return decoded;
}

function cleanJobHyperlinks($: cheerio.CheerioAPI): void {
  // 1. Unwrap Proofpoint URLDefense and trailing punctuation in anchors
  $('a').each((_, a) => {
    const $a = $(a);
    let href = ($a.attr('href') || '').trim();
    let text = $a.text().trim();

    if (href.includes('urldefense.com/v3/__') || href.includes('urldefense.proofpoint.com/v2/url?u=')) {
      const matchV3 = href.match(/__([^_]+)__;/);
      const matchV2 = href.match(/[?&]u=([^&]+)/);
      if (matchV3) href = matchV3[1];
      else if (matchV2) href = decodeURIComponent(matchV2[1]);
      $a.attr('href', href);
      text = text.replace(/\s*\[[^\]]+\]$/, '').trim();
      $a.text(text);
    }

    if (/[.,;:!?]$/.test(text) && !/\.[a-z]{2,4}$/i.test(text) && /^https?:\/\//i.test(text)) {
      const punct = text.slice(-1);
      text = text.slice(0, -1).trim();
      if (href.endsWith(punct)) href = href.slice(0, -1);
      $a.attr('href', href);
      $a.text(text);
      $a.after(punct);
    }
  });

  // 2. Pattern: Strong/Bold/Em label ending with colon followed immediately by raw URL link
  // e.g. <strong>Tomasz Tungus from Theory Ventures:</strong> <a href="url">url</a>
  $('strong, b, em').each((_, el) => {
    const $labelEl = $(el);
    const labelText = $labelEl.text().trim();
    if (!labelText.endsWith(':')) return;

    let nextNode = el.next;
    while (nextNode && nextNode.type === 'text' && !nextNode.data.trim()) {
      nextNode = nextNode.next;
    }
    if (nextNode && nextNode.type === 'tag' && nextNode.name === 'a') {
      const $a = $(nextNode);
      const href = ($a.attr('href') || '').trim();
      const aText = $a.text().trim().replace(/\)+$/, '');
      if (/^https?:\/\//i.test(aText)) {
        let afterA = nextNode.next;
        let isAtEnd = true;
        while (afterA) {
          if (afterA.type === 'text' && afterA.data.trim()) { isAtEnd = false; break; }
          if (afterA.type === 'tag') { isAtEnd = false; break; }
          afterA = afterA.next;
        }
        if (isAtEnd) {
          const cleanLabel = labelText.replace(/:\s*$/, '').trim();
          $labelEl.text(cleanLabel);
          $labelEl.wrap(`<a href="${href}" target="_blank" rel="noopener noreferrer nofollow" class="text-primary hover:underline"></a>`);
          $a.remove();
        }
      }
    }
  });

  // 3. Pattern: Element or text followed by ( <a href="url">url</a> ) or (<a href="url">url)</a>
  $('a').each((_, el) => {
    const $a = $(el);
    let href = ($a.attr('href') || '').trim();
    let aText = $a.text().trim();
    if (!/^https?:\/\//i.test(aText)) return;

    const prevNode = el.prev;
    const nextNode = el.next;

    let hasOpenParen = false;
    let prevTextNode: any = null;
    if (prevNode && prevNode.type === 'text' && /\(\s*$/.test(prevNode.data)) {
      hasOpenParen = true;
      prevTextNode = prevNode;
    }

    let hasCloseParen = false;
    let nextTextNode: any = null;
    if (nextNode && nextNode.type === 'text' && /^\s*\)/.test(nextNode.data)) {
      hasCloseParen = true;
      nextTextNode = nextNode;
    } else if (aText.endsWith(')')) {
      const openCount = (aText.match(/\(/g) || []).length;
      const closeCount = (aText.match(/\)/g) || []).length;
      if (closeCount > openCount) {
        hasCloseParen = true;
        aText = aText.replace(/\)+$/, '');
        if (href.endsWith(')')) href = href.replace(/\)+$/, '');
        $a.attr('href', href);
        $a.text(aText);
      }
    }

    if (hasOpenParen && hasCloseParen) {
      prevTextNode.data = prevTextNode.data.replace(/\(\s*$/, '').trimEnd();
      if (nextTextNode) {
        nextTextNode.data = nextTextNode.data.replace(/^\s*\)/, '');
      }

      let targetElement = prevTextNode.prev;
      while (targetElement && targetElement.type === 'text' && !targetElement.data.trim()) {
        targetElement = targetElement.prev;
      }

      if (targetElement && (targetElement.name === 'strong' || targetElement.name === 'b' || targetElement.name === 'em')) {
        const $target = $(targetElement);
        $target.wrap(`<a href="${href}" target="_blank" rel="noopener noreferrer nofollow" class="text-primary hover:underline"></a>`);
        $a.remove();
      } else {
        const textBefore = prevTextNode.data;
        const clauseMatch = textBefore.match(/(?:^|[,;.]\s+)([^,;.]{4,80})$/);
        if (clauseMatch) {
          const phrase = clauseMatch[1];
          const beforePhrase = textBefore.slice(0, textBefore.lastIndexOf(phrase));
          prevTextNode.data = beforePhrase;
          $a.replaceWith(`<a href="${href}" target="_blank" rel="noopener noreferrer nofollow" class="text-primary hover:underline">${phrase.trim()}</a>`);
        } else {
          try {
            const parsed = new URL(href);
            const cleanDisplay = parsed.hostname.replace(/^www\./, '') + (parsed.pathname === '/' ? '' : parsed.pathname);
            $a.text(cleanDisplay);
            prevTextNode.data += ' (';
            if (nextTextNode) nextTextNode.data = ')' + nextTextNode.data;
            else $a.after(')');
          } catch {
            $a.remove();
          }
        }
      }
    }
  });

  // 4. Any remaining raw URLs as link text: clean them so they don't show "https://" or trailing "/"
  $('a').each((_, el) => {
    const $a = $(el);
    let text = $a.text().trim();
    if (/^https?:\/\//i.test(text)) {
      try {
        const parsed = new URL(text);
        const cleanDisplay = parsed.hostname.replace(/^www\./, '') + (parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/$/, '')) + (parsed.search || '') + (parsed.hash || '');
        $a.text(cleanDisplay);
      } catch {}
    }
  });
}

function extractJobBlocks($: cheerio.CheerioAPI, html: string, job?: Job): Array<{ type: 'h3' | 'h4' | 'p' | 'li' | 'html'; text: string }> {
  // Remove non-content tags and navigation / apply button boilerplate
  $('script, style, iframe, noscript, svg, button, form, input, select, nav, footer, header, .navbar, .logo, .role-back, .apply-row, .role-meta, .job-details-content__sidebar, .job-details-content__apply-section, .share-links, .fb-xfbml-parse-ignore, [class*="share-button"], [class*="social-share"], [class*="sharethis"], [class*="addthis"], #apply, .h-header, .h-header-content, .h-header-menu, .custom-footer, .custom-footer-social-link, .boards-cookie-banner, .hosted-job-header, .hosted-job-office-locations, .hosted-job-preheader, [data-component="pf-popover"], [data-controller*="clipboard"], .credit, .sr-only, .visually-hidden').remove();

  const structures: string[] = [];
  $('em,i').each((_, el) => {
    const note = $(el);
    const parent = note.parent();
    if (note.parents('table,pre,blockquote,ol,ul').length) return;
    if (!/^\*\S/.test(note.text().trim()) || !parent.is('p,div') || parent.text().trim() !== note.text().trim()) return;
    const formatted = note.clone();
    formatted.html((formatted.html() || '').replace(/^\s*\*(?=\S)/, ''));
    structures.push(formatJobStructuredContent(`<p>${$.html(formatted)}</p>`));
    parent.replaceWith(`\n###STRUCTURE:${structures.length - 1}###\n`);
  });
  const structureNodes = $('table, pre, blockquote, ol, ul').toArray()
    .filter(el => el.tagName !== 'ul' || $(el).find('ul,ol').length > 0);
  const structureSet = new Set(structureNodes);
  $(structureNodes).filter((_, el) => !$(el).parents().toArray().some(parent => structureSet.has(parent))).each((_, el) => {
    structures.push(formatJobStructuredContent($.html(el)));
    $(el).replaceWith(`\n###STRUCTURE:${structures.length - 1}###\n`);
  });

  $('h1 br,h2 br,h3 br,h4 br,h5 br,h6 br').replaceWith(' ');

  // Flatten definition lists (Workday metadata: <dt>locations</dt>
  // <dd>New York</dd>) with explicit separators — otherwise text extraction
  // fuses them into "locationsNew York".
  $('dt').each((_, el) => {
    const t = $(el).text().trim();
    $(el).replaceWith(t ? `\n${t}: ` : '\n');
  });
  $('dd').each((_, el) => {
    const t = $(el).text().trim();
    $(el).replaceWith(t ? `${t}\n` : '\n');
  });

  // Format pay transparency containers (e.g. Greenhouse .content-pay-transparency)
  // so "Pay Range" and the range amount become a clean bold labeled line.
  // Handle individual .pay-input first to prevent outer container from concatenating multiple zones into one text node.
  $('.pay-input').each((_, el) => {
    const $el = $(el);
    const $title = $el.find('.title');
    const $range = $el.find('.pay-range');
    if ($title.length && $range.length) {
      const title = $title.text().trim().replace(/:+$/, '') || 'Pay Range';
      let range = $range.text().trim().replace(/[—–]/g, ' - ').replace(/\s+-\s+/g, ' - ');
      $el.replaceWith(`\n<p><strong>${title}:</strong> ${range}</p>\n`);
    }
  });

  $('.content-pay-transparency').each((_, el) => {
    const $el = $(el);
    const $title = $el.find('.title');
    const $range = $el.find('.pay-range');
    if ($title.length && $range.length) {
      const title = $title.text().trim().replace(/:+$/, '') || 'Pay Range';
      let range = $range.text().trim().replace(/[—–]/g, ' - ').replace(/\s+-\s+/g, ' - ');
      $title.remove();
      $range.replaceWith(`\n<p><strong>${title}:</strong> ${range}</p>\n`);
    }
  });

  // Normalize styled bold spans (e.g. BambooHR, Greenhouse inline span styles) to <strong>
  $('span').each((_, el) => {
    const style = $(el).attr('style') || '';
    if (/font-weight:\s*(?:bold|[6-9]00)/i.test(style) && $(el).text().trim()) {
      $(el).replaceWith(`<strong>${$(el).html() || ''}</strong>`);
    }
  });

  cleanJobHyperlinks($);

  // Separate adjacent inline elements with a space BEFORE text extraction:
  // ATS markup like <span>locations</span><span>Hong Kong</span> (or
  // "Engineering</h3><p>Engineering") otherwise concatenates to
  // "locationsHong Kong". Labels are trimmed at use sites, and block
  // whitespace collapses downstream, so the extra spaces are harmless.
  $('span, a, strong, b, em, i, u, small, label, font').each((_, el) => {
    $(el).append(' ');
  });

  // Strip links pointing to internal career lists or apply endpoints, handle empty anchors cleanly
  $('a').each((_, el) => {
    const $el = $(el);
    const href = ($el.attr('href') || '').trim();
    const label = $el.text().trim();
    if (!label) {
      // Image-only links ("explore our [logo] for more"): keep the image alt
      // text so the sentence doesn't dangle. Otherwise drop silently — host
      // names of share-widget pixels ("facebook.com") must never become
      // visible body copy.
      const imgAlt = $el.find('img').attr('alt')?.trim();
      $el.replaceWith(imgAlt ? ` ${imgAlt} ` : ' ');
      return;
    }
    if (!href || !/^https?:\/\//i.test(href) || /fillout\.com|apply/i.test(href) || /←|all open roles/i.test(label)) {
      $el.replaceWith(` ${label} `);
      return;
    }
    // Drop RTE junk links: self-referential bare-domain links ("Next.js" ->
    // http://next.js) and common-word mislinks ("us." -> http://us.how/).
    // Text is always preserved; only the bogus hyperlink is removed.
    try {
      const parsed = new URL(href);
      const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
      const labelNorm = label.replace(/[.\s]+$/g, '').toLowerCase();
      const bareWord = label.replace(/[^a-z]/gi, '').toLowerCase();
      const isRootPath = parsed.pathname === '/' || parsed.pathname === '';
      if (/^\d+(\.\d+)*$/.test(host)) {
        $el.replaceWith(` ${label} `);
        return;
      }
      if (isRootPath && (host === labelNorm || (label.trim().length <= 4 && ['us', 'me', 'we', 'our', 'you'].includes(bareWord)))) {
        $el.replaceWith(` ${label} `);
        return;
      }
    } catch { /* keep link if URL unparseable */ }
    $el.replaceWith(` ⇧JOBLINK:${href}⁄${label}⇩ `);
  });

  // Unwrap redundant nested bolds (<b><strong>X</strong></b>, <strong><strong>X</strong></strong>)
  // so split headings merge cleanly and inner bolds don't masquerade as standalone blocks.
  let nestedBold = $('strong strong, strong b, b strong, b b');
  while (nestedBold.length > 0) {
    nestedBold.each((_, el) => {
      $(el).replaceWith($(el).contents());
    });
    nestedBold = $('strong strong, strong b, b strong, b b');
  }

  // Split leading <p><strong>Heading:</strong><br><br>Body...</p> and glued <p><strong>About ...</strong> Body...</p> into heading + body
  $('p').each((_, pEl) => {
    const html = $(pEl).html() || '';
    const m = html.match(/^\s*<(?:strong|b)(?:\s+[^>]*)?>([^<]{3,80}?)<\/(?:strong|b)>\s*(?:<br\s*\/?>\s*)+([\s\S]+)$/i);
    if (m) {
      const heading = m[1].replace(/&nbsp;/gi, ' ').replace(/:$/, '').trim();
      if (heading.length >= 3 && !/[.!]$/.test(heading)) {
        $(pEl).replaceWith(`\n###HEADING###${heading}\n<p>${m[2]}</p>`);
      }
      return;
    }
    const inlineAbout = html.match(/^\s*<(?:strong|b)(?:\s+[^>]*)?>([^<]{5,60}?)<\/(?:strong|b)>\s*([\s\S]+)$/i);
    if (inlineAbout) {
      const heading = inlineAbout[1].replace(/&nbsp;/gi, ' ').replace(/:$/, '').trim();
      const body = inlineAbout[2].trimStart();
      if (/^about\s+\S/i.test(heading) && !/[.!?,;]$/.test(heading) && /^[A-Z]/.test(body)) {
        $(pEl).replaceWith(`\n###HEADING###${heading}\n<p>${body}</p>`);
      }
    }
  });

  // Convert standalone <strong> or <b> section headers into explicit heading markers.
  // ATS editors often split one heading across adjacent bold elements
  // (<strong>About the O</strong><strong>pportunity</strong>); merge those
  // first so the heading is tested (and emitted) whole instead of orphaning
  // a fragment ("pportunity...") as body text.
  $('strong, b').each((_, el) => {
    const $el = $(el);
    if ($el.parents('h1,h2,h3,h4,h5,h6,strong,b').length) return;
    let combined = $el.text();
    let mergedSiblings = false;
    // Climb through single-child wrappers (<b><strong>X</strong></b>) so the
    // scan continues at the phrase level, not the nesting level.
    const climb = (): any => {
      let n: any = ($el[0] as any).next;
      let scope: any = ($el[0] as any).parent;
      while (!n && scope && scope.type === 'tag' && !/^(p|div|li|h[1-6]|td|th|tr|tbody|table|ul|ol|body|html)$/i.test(scope.name || '')) {
        n = scope.next;
        scope = scope.parent;
      }
      return n;
    };
    let node: any = climb();
    while (node) {
      if (node.type === 'text') {
        if (node.data.trim() !== '') break;
        node = node.next;
        continue;
      }
      // Whitespace-only wrappers between split bolds (<span> </span>) are
      // dropped so the merge isn't blocked by formatting spans.
      if (node.type === 'tag' && node.name !== 'strong' && node.name !== 'b') {
        if ($(node).text().trim() !== '') break;
        const doomed: any = node;
        node = node.next;
        $(doomed).remove();
        continue;
      }
      if (node.type === 'tag' && (node.name === 'strong' || node.name === 'b')) {
        const piece = $(node).text();
        // Tight-join mid-word fragments ("O"+"pportunity", "e"+"Bay"): the
        // previous chunk ends in a lone single letter, which is never a
        // complete word (except a/I, which are excluded). Boundary spaces
        // appended for tag-concat separation are trimmed before testing so
        // they don't force a false space.
        const frag = combined.trimEnd().match(/(?:^|\s)([A-Za-z])$/)?.[1];
        const tight = !!frag && !/[aAI]/.test(frag) && /^[a-z]/.test(piece.trimStart());
        if (tight) combined = combined.trimEnd();
        combined += (tight ? '' : ' ') + piece;
        const doomed: any = node;
        node = node.next;
        $(doomed).remove();
        mergedSiblings = true;
        continue;
      }
      break;
    }
    const text = combined.trim();
    if (mergedSiblings && text) {
      // Keep the merged words in the DOM even when they are not a heading;
      // otherwise the removed siblings' text would be lost.
      $el.text(combined);
    }
    if (/\$\d/.test(text)) return;
    // A single (unmerged) bold phrase only counts as a heading when it stands
    // alone in its parent block. Mid-sentence emphasis ("learn more about
    // the company below") must never split the sentence into heading +
    // orphan fragments. Multi-strong merges are exempt: adjacent bolds are a
    // heading container by construction.
    let standsAlone = mergedSiblings;
    if (!standsAlone) {
      const $parent = $el.parent();
      if ($parent.length > 0) {
        if (/\$\d/.test($parent.text())) return;
        const $pc = $parent.clone();
        $pc.find('strong,b').remove();
        standsAlone = $pc.text().trim() === '';
      }
    }
    if (!standsAlone) return;
    if (/^(application guidelines|use of ai in our hiring process)$/i.test(text)) {
      $el.replaceWith(`\n###HEADING###${text}\n`);
      return;
    }
    // Single generic words ("What", "About", "Bonus") are heading fragments,
    // not headings — headifying them orphans the rest ("What" + "you'll do
    // Payroll..."). Only complete single-word sections qualify alone.
    const isMultiWord = /\s/.test(text);
    const isStandaloneSection = /^(overview|responsibilities|requirements|qualifications|benefits|perks|compensation|values|culture|profile|skills|mission|location|department|salary|schedule|team)$/i.test(text);
    if (text.length > 2 && text.length < 80 && !text.includes('.') && !text.includes(';') && !text.includes(',') && !/\$\d/.test(text) && (isMultiWord || isStandaloneSection)) {
      const isKnownHeading = /^(about|overview|why|what|responsibilities|essential|duties|requirements|required|qualifications|benefits|our\s+(?:benefits|perks|values|culture|team|mission|company|story)|perks|compensation|values|culture|profile|who|skills|bonus|location|physical demands|reports to|salary|employment type|job type|work location|schedule|department$|team$|requisition|disclaimer|visa sponsorship|work authorization|role|the role|the team|your impact|how to apply|the opportunity|opportunity|nice to have|who you are|who we are|how we work|how we hire|why work with us|position summary|role summary|job summary|about the organization|about the foundation|about the team|about the role|role overview|position overview|about you|what you.?ll do|what you will do|what we.?re looking for|working terms|ai usage)/i.test(text);
      const isTitleCaseBlockHeading = standsAlone && isMultiWord && text.length >= 6 && text.length < 70 && !text.endsWith(':') && /^[A-Z]/.test(text) && !/^(note|please|click|apply|visit|see|read)\b/i.test(text);
      if (isKnownHeading || isTitleCaseBlockHeading) {
        $(el).replaceWith(`\n###HEADING###${text}\n`);
      }
    }
  });

  // Normalize all explicit heading tags to heading markers
  $('h1, h2, h3, h4, h5, h6').each((_, el) => {
    const text = $(el).text().trim();
    if (text) {
      $(el).replaceWith(`\n###HEADING###${text}\n`);
    }
  });

  // Normalize list items (process bottom-up so container <li> tags don't flatten nested elements)
  $('br,hr').each((_, el) => {
    $(el).replaceWith($(el).parents('li').length ? '⇧JOBBR⇩' : '\n###BLOCK###\n');
  });
  $('li').get().reverse().forEach((el) => {
    const $el = $(el);
    if ($el.find('li, h1, h2, h3, h4, h5, h6').length > 0) return;
    const text = $el.text().trim();
    if (text) {
      const items = text
        .split(/\s+[•·]\s+|\s+\*\s+(?=[A-Z0-9])|(?<=\.)\s+[-*•·▪–—\u2010-\u2015]\s+(?=[A-Z])/)
        // ATS-fused dash chains ("Afines. - Experiencia...") split further;
        // ranges ("1 - 3 years") and hyphens ("full-time") are untouched.
        .flatMap((item) => splitFusedDashItems(item))
        .map((item) => item.replace(/^[-*•·▪–—\u2010-\u2015]\s+/, '').replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      $el.replaceWith(items.map((item) => `\n- ${item}\n`).join(''));
    }
  });

  // Append newlines after block containers and headings
  $('p, div, section, article, h1, h2, h3, h4, h5, h6').each((_, el) => {
    $(el).prepend('\n###BLOCK###\n');
    $(el).append('\n###BLOCK###\n');
  });

  const fullText = $('body').text();
  const rawBlocks: Array<{ type: 'h3' | 'h4' | 'p' | 'li' | 'html' | 'boundary'; text: string }> = [];

  const MAJOR_HEADING_REGEX = /^(?:the opportunity|about (?:the |our )?(?:company|organization|foundation|team|us|you|the role)|about this job|our impact|your impact|how you will fulfill your potential|who (?:you are|we are)|what (?:you(?:'ll| will) do|you(?:'ll| will) be doing|you bring|we(?:'re| are) looking for|we look for|we offer)|responsibilities|key responsibilities|core responsibilities|the role|role overview|requirements|key requirements|qualifications|minimum qualifications|basic qualifications|preferred qualifications|required|nice to have|bonus points|benefits|perks|compensation|our values|culture|company culture|working terms|hiring process|our interview process|interview process|where we work|how to apply|your journey with us|you(?:'ll| will) excel in this role(?: if you)?|you(?:'ll| will) know you(?:'re| are) winning(?: when)?|why this role matters(?: & what(?:'s| is) in it for you)?|perks that empower you|ready to build what(?:'s| is) next\??)[:]?$/i;

  const INTRO_LEADIN_REGEX = /^(?:here(?:'s| is) what.*|in this role.*|as an? \w+.*|we are looking for someone who.*|our ideal candidate.*|your responsibilities will include.*|key deliverables include.*|you will be responsible for.*|duties include.*|responsibilities include.*)[:]?$/i;

  // Isolate structure placeholders onto their own lines. Text extraction can
  // fuse "…processes. ###STRUCTURE:0###" onto one line after boilerplate
  // stripping; the marker must not leak into rendered paragraph text.
  const lines = fullText
    .replace(/###STRUCTURE:(\d+)###/g, '\n###STRUCTURE:$1###\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const structure = /^###STRUCTURE:(\d+)###$/.exec(line);
    if (structure) {
      rawBlocks.push({ type: 'html', text: structures[Number(structure[1])] });
      continue;
    }
    if (line === '###BLOCK###') {
      rawBlocks.push({ type: 'boundary', text: '' });
      continue;
    }

    // Strip boilerplate sentences (privacy-consent footers, equal-opportunity
    // boilerplate) before classification so the remainder re-classifies
    // naturally; skip the line if nothing substantive remains.
    if (!line.includes('###HEADING###')) {
      const stripped = stripBoilerplateSentences(line);
      if (!stripped) continue;
      if (stripped !== line) {
        line = stripped;
        lines[i] = stripped;
      }
      // Help-center page-dump artifacts (nav menus, bylines, signup promos)
      if (isNavMenuDump(line)) continue;
      if (/^By:\s*.+\|\s*\d*\s*$/.test(line)) continue;
      if (/find us on\s*:?\s*$/i.test(line) && line.length < 60) continue;
    }

    if (line.includes('###HEADING###')) {
      // Marker may sit mid-line when a heading <strong> was inline inside a
      // paragraph; split so the lead-in stays a paragraph and the marker
      // portion becomes the heading.
      const [before, ...rest] = line.split('###HEADING###');
      const beforeText = before.replace(/[:]+$/, '').trim();
      if (beforeText) {
        rawBlocks.push({ type: 'p', text: beforeText });
      }
      const hText = rest.join('').replace(/[:]+$/, '').trim();
      // Equal-opportunity headers and share/footer headings are boilerplate,
      // never section headings — drop them outright (their body sentences
      // are stripped separately).
      if (/^(?:equal opportunity|(?:e\s+)?e?eo|eeoc)\b/i.test(hText)) continue;
      if (/^(share(\s+on|\s+this)?|follow us|connect with us)\s*:?\s*$/i.test(hText)) continue;
      if (hText && hText.length < 100) {
        rawBlocks.push({ type: 'h3', text: hText });
      } else if (hText) {
        rawBlocks.push({ type: 'p', text: hText });
      }
      continue;
    }

    // Direct markdown header: "## Heading", "### Heading"
    const mdHeaderMatch = line.match(/^#{2,4}\s+(.*)$/);
    if (mdHeaderMatch) {
      const hText = mdHeaderMatch[1].replace(/[:]+$/, '').trim();
      if (/^(?:equal opportunity|(?:e\s+)?e?eo|eeoc)\b/i.test(hText)) continue;
      if (hText && hText.length < 100) {
        rawBlocks.push({ type: 'h3', text: hText });
        continue;
      }
    }

    // Oracle Higher postings use lowercase "o" as a nested bullet marker.
    if (/^o\s+\S/i.test(line)) {
      rawBlocks.push({ type: 'li', text: line.replace(/^o\s+/i, '').trim() });
      continue;
    }

    // Skip decorative divider lines (____, ----, ====, ****)
    if (/^[-_=*~\u2022\u00b7\u2013\u2014\u2010-\u2015\s]{3,}$/.test(line)) continue;

    // Skip leaked / non-content noise
    if (/^#LI-[A-Z0-9-]+$/i.test(line)) continue;
    if (/^Skip to (main content|navigation|search)\b/i.test(line.trim())) continue;
    if (/^Need screen reading technology\?/i.test(line.trim())) continue;
    if (/\bcompatible screen reader\b.*\bview the\b.*tutorial\b/i.test(line.trim())) continue;
    if (/^:+\s*$/.test(line.trim())) continue;
    if (/^page is loaded\.?\s*$/i.test(line.trim())) continue;
    if (/^It Pays to Work Here\.?$/i.test(line.trim())) continue;
    if (/^←\s*All open roles/i.test(line.trim())) continue;
    if (/^(Apply|Apply now|Share|Copy|Link|Share to|Job openings|Full-time|Part-time|Contract|Remote)$/i.test(line.trim())) continue;
    if (/^(Powered by|English|Українська|Polski|Español|Português|Deutsch|Slovenčina|Magyar)$/i.test(line.trim())) continue;
    if (/^By:\s*/i.test(line.trim())) continue;
    if (/^Related articles\b/i.test(line.trim())) continue;
    if (/^(share(\s+on|\s+this)?|follow us|connect with us)\s*:?\s*$/i.test(line.trim())) continue;
    if (/^(job description|position description|job overview)[:]?$/i.test(line.trim())) continue;
    // Social-link farm paragraphs (help-center / ATS footers like "Share on
    // Terms of service Privacy Cookies"): a paragraph that is almost entirely
    // links is a footer, never prose.
    if ((line.match(/⇧JOBLINK:/g) || []).length >= 3 && line.replace(/⇧JOBLINK:[^⇩]*⇩/g, '').trim().length < 80) continue;
    if ((line.match(/⇧JOBLINK:/g) || []).length >= 4 && (line.replace(/⇧JOBLINK:[^⇩]*⇩/g, '').trim().length < 300) && ((line.match(/\|/g) || []).length >= 3 || /find us on|follow us|supported platforms|join our community/i.test(line))) continue;
    if (/^This (?:job opening|position) is verified from/i.test(line.trim())) continue;
    if (/Click (?:<strong>)?Apply Now(?:<\/strong>)? to submit your application/i.test(line.trim())) continue;
    if (/submit your application directly via/i.test(line.trim())) continue;
    if (/^Location.*Type/i.test(line.trim())) continue;
    if (/For the complete documentation index/i.test(line.trim())) continue;
    if (/This page is also available as (?:Markdown|HTML|PDF)/i.test(line.trim())) continue;
    if (/^Previous\s*.*Next\s*/i.test(line.trim())) continue;
    if (/^Last updated \d+ (?:month|day|year)s? ago/i.test(line.trim())) continue;
    if (/^Was this (?:page )?helpful\?/i.test(line.trim())) continue;
    if (/vacancies are published on this (?:website|job board)/i.test(line.trim())) continue;
    if (/information on other sites may be inaccurate or outdated/i.test(line.trim())) continue;
    if (/apply directly through our official careers website/i.test(line.trim())) continue;
    const cleanLine = line.replace(/⇧JOBLINK:[^⇩⁄]*⁄([^⇩]*)⇩/g, '$1').replace(/[⇧⇩]/g, '').trim();
    if (/Candidate Privacy Notice/i.test(cleanLine)) continue;
    if (/By submitting (?:your|an?|the)?\s*application.*consent.*(?:personal data|privacy policy)/i.test(cleanLine)) continue;
    if (/consent to the (?:collection|use|processing|disclosure) of your personal data/i.test(cleanLine)) continue;
    if (/(?:access|view|read) our privacy policy (?:at|via)/i.test(cleanLine)) continue;
    if (/visit our (?:careers? page|website) for more (?:exciting )?opportunities/i.test(cleanLine)) continue;
    if (/join us to grow, innovate, and contribute meaningfully/i.test(cleanLine)) continue;
    if (/be part of our talented team/i.test(cleanLine)) continue;
    if (/^We(?:'re| are) proud to be an? (?:Equal Opportunity|inclusive) Employer/i.test(cleanLine)) continue;
    if (/Difference makes us stronger and better/i.test(cleanLine)) continue;
    if (/^Ready to join us\??$/i.test(cleanLine)) continue;
    if (/^Are you up for the challenge\?\s*Apply today/i.test(cleanLine)) continue;
    if (/Let's innovate, disrupt, and lead together!?/i.test(cleanLine)) continue;
    if (/^duties include(?:, but are not limited to)?:?$/i.test(cleanLine)) continue;
    if (/^(?:(?:E\s+)?E?EOC?|Equal Opportunity)(?:\s+Employer)?[:.]?$/i.test(cleanLine)) continue;
    if (/^Notice:\s*$/i.test(cleanLine)) continue;
    if (/Due to the (?:large amount|high volume) of (?:the )?applications/i.test(cleanLine)) continue;
    if (/Feel free to send (?:your|you) CV to/i.test(cleanLine)) continue;
    if (/This role is remote and engaged through our [^.]*entity/i.test(cleanLine)) continue;
    if (/Apply now, and our Recruitment team will contact you/i.test(cleanLine)) continue;
    if (job?.title && headingEchoesJobTitle(job.title, line.trim())) continue;
    if (job?.department && typeof job.department === 'string' && line.trim().toLowerCase() === job.department.trim().toLowerCase()) continue;

    // Bullet item (exclude markdown bold `**` lines from matching single `*` bullet)
    const bulletMatch = line.match(/^(?:(?!\*\*)[-*•·▪–—\u2010-\u2015])\s*(.*)$/);
    if (bulletMatch) {
      const bulletItems = bulletMatch[1]
        .split(/\s+[•·]\s+|\s+\*\s+(?=[A-Z0-9])|(?<=\.)\s+[-*•·▪–—\u2010-\u2015]\s+(?=[A-Z])/)
        .flatMap((item) => splitFusedDashItems(item))
        .map((item) => item.replace(/^[-*•·▪–—\u2010-\u2015]\s*/, '').trim())
        .filter(Boolean);
      for (const item of bulletItems) {
        // A previous bullet ending with a trailing dash usually soft-wraps
        // ("full- / time role") — but a capitalized, standalone next item
        // ("afines.- / Experiencia requerida...") is a NEW bullet whose
        // stray dash must be stripped instead of fused.
        const last = rawBlocks[rawBlocks.length - 1];
        if (last && last.type === 'li' && /[-–—\u2010-\u2015]$/.test(last.text)) {
          const looksContinuation = /^[a-z]/.test(item) || item.length < 40;
          if (looksContinuation) {
            last.text = last.text.replace(/[-–—\u2010-\u2015]+$/, '').trim() + ' - ' + item;
          } else {
            last.text = last.text.replace(/[-–—\u2010-\u2015]+$/, '').trim();
            rawBlocks.push({ type: 'li', text: item });
          }
        } else {
          rawBlocks.push({ type: 'li', text: item });
        }
      }
      continue;
    }

    // Numbered subheading check: "1) Risk Measurement & Monitoring (BAU)" or "1. Partner Relationship"
    const numSubheadingMatch = line.match(/^(\d+)[\.\)]\s+([A-Z][^.!?]{2,80})$/);
    if (numSubheadingMatch) {
      const nextLine = lines[i + 1] || '';
      const isNextBullet = /^[-*•·▪–—\u2010-\u2015]/.test(nextLine);
      const isNextNum = /^\d+[\.\)]/.test(nextLine);
      if (isNextBullet || (!isNextNum && nextLine.length > 25)) {
        rawBlocks.push({ type: 'h4', text: line.replace(/[:]+$/, '').trim() });
        continue;
      }
    }

    // Numbered list item: "1. Develop..." or "1、开发..."
    const numMatch = line.match(/^\d+[\.\)丶、．]\s*(.*)$/);
    if (numMatch && numMatch[1].trim()) {
      for (const item of splitFusedDashItems(numMatch[1].trim())) {
        rawBlocks.push({ type: 'li', text: item });
      }
      continue;
    }

    // Fused section-label split (single-line form; the merged-blocks form is
    // handled again after the merge pass below).
    if (line.length > 90) {
      const leadSplit = line.match(LEAD_SPLIT_RE);
      if (leadSplit) {
        rawBlocks.push({ type: 'h3', text: leadSplit[1] });
        const rest = line.slice(leadSplit[0].length).trim();
        if (rest) rawBlocks.push({ type: 'p', text: rest });
        continue;
      }
    }

    // Standalone heading line detection. The colon arm rejects sentence
    // fragments ("Span the following areas:") — a label rarely has a
    // determiner as its second word.
    if (
      line.length < 80 &&
      !INTRO_LEADIN_REGEX.test(line) &&
      (
        MAJOR_HEADING_REGEX.test(line) ||
        (job?.company && line.replace(/[:?]$/, '').trim().toLowerCase() === `why ${job.company}`.toLowerCase()) ||
        (line.endsWith(':') && /^[A-Z]/.test(line) && !line.includes('. ') && !line.includes('; ') && !/^[A-Z][a-z]+\s+(the|a|an|following|these|those|this|that|your|our|their|its|his|her)\b/.test(line)) ||
        /^(?:ready to build what's next|why join us|who we are|what we offer)\??$/i.test(line)
      )
    ) {
      rawBlocks.push({ type: 'h3', text: line.replace(/[:]+$/, '').trim() });
      continue;
    }

    // Continuation check: if previous block is li or p, and this line continues it
    const lastBlock = rawBlocks[rawBlocks.length - 1];
    if (lastBlock) {
      if (lastBlock.type === 'li') {
        const isLiContinuation =
          /^[a-z]/.test(line) ||
          !/[.!?:]$/.test(lastBlock.text) ||
          (/^(?:and|or|including|with|to|for|in|on|at|by|from|as|such as|plus|across|into|through|via)\b/i.test(line) && !/[.!?:]$/.test(lastBlock.text)) ||
          /[,\-–—(\/\\]$/.test(lastBlock.text);

        if (isLiContinuation) {
          lastBlock.text += ' ' + line;
          continue;
        }
      } else if (lastBlock.type === 'p') {
        const isParaContinuation =
          /^[a-z]/.test(line) ||
          !/[.!?:]$/.test(lastBlock.text) ||
          /^(?:and|or|including|with|to|for|in|on|at|by|from|as|such as|plus|across|into|through|via)\b/i.test(line);

        if (isParaContinuation) {
          lastBlock.text += ' ' + line;
          continue;
        }
      }
    }

    rawBlocks.push({ type: 'p', text: line });
  }

  // Merge any accidental fragment blocks into the previous block.
  // Headings are NEVER merge targets: a paragraph starting with a
  // continuation word ("As the role...", "At Ethena...") or a lowercase
  // token ("eToro is...") is a new block, not a heading continuation.
  // Merging those swallowed whole paragraphs into <h3> on 400+ pages.
  const blocks: Array<{ type: 'h3' | 'h4' | 'p' | 'li' | 'html'; text: string }> = [];
  let sourceBoundary = false;
  for (const block of rawBlocks) {
    if (block.type === 'boundary') {
      sourceBoundary = true;
      continue;
    }
    const prev = blocks[blocks.length - 1];
    if (
      !sourceBoundary &&
      prev &&
      (prev.type === 'p' || prev.type === 'li') &&
      block.type === 'p' &&
      (
        /^[a-z]/.test(block.text) ||
        /^(?:including|and|or|with|to|for|in|on|at|by|from|as|such as|plus|across|into|through|via)\b/i.test(block.text) ||
        (prev.type === 'p' && !/[.!?:]$/.test(prev.text) && prev.text.length < 120) ||
        (prev.type === 'li' && /[,\-–—(\/\\]$/.test(prev.text))
      )
    ) {
      prev.text += ' ' + block.text;
    } else {
      blocks.push({ type: block.type, text: block.text });
    }
    sourceBoundary = false;
  }

  // Re-strip boilerplate on MERGED blocks: trigger phrases split across source
  // lines ("Riot is an equal | opportunity employer.") evade the per-line
  // pass and only become visible after merging. Drop blocks emptied by it.
  for (let bi = blocks.length - 1; bi >= 0; bi--) {
    const b = blocks[bi];
    if (b.type !== 'p' && b.type !== 'li') continue;
    const rest = stripBoilerplateSentences(b.text);
    if (!rest) {
      blocks.splice(bi, 1);
    } else {
      b.text = rest;
    }
  }

  // Drop help-center nav-menu paragraphs that only assembled AFTER short menu
  // lines merged above (per-line length guards can't see the merged result).
  for (let bi = blocks.length - 1; bi >= 0; bi--) {
    if (blocks[bi].type === 'p' && isNavMenuDump(blocks[bi].text)) {
      blocks.splice(bi, 1);
    }
  }

  // Split fused section labels that only assembled after the merge above
  // ("How We Work We're remote-first..." from adjacent label/content divs).
  for (let bi = 0; bi < blocks.length; bi++) {
    const b = blocks[bi];
    if (b.type !== 'p' || b.text.length <= 90) continue;
    const m = b.text.match(LEAD_SPLIT_RE);
    if (!m) continue;
    const rest = b.text.slice(m[0].length).trim();
    if (!rest) continue;
    blocks.splice(bi, 1, { type: 'h3', text: m[1] }, { type: 'p', text: rest });
    bi++;
  }

  // Split trailing dash-chains inside paragraphs ("...spoken English. -
  // Bonus: visa help"): ATS dash-bullets that lost their line breaks. Only
  // the TAIL is peeled — ". - Capital…" segments (<140 chars, a single
  // sentence) become list items; the head stays a paragraph. Ranges
  // ("1 - 3 years") and mid-prose dashes never match (no preceding period).
  for (let bi = 0; bi < blocks.length; bi++) {
    const b = blocks[bi];
    if (b.type !== 'p') continue;
    const items: string[] = [];
    let head = b.text;
    for (;;) {
      const m = head.match(/^(.*)\.\s+-\s+([A-Z][\s\S]{5,140})$/);
      if (!m) break;
      const tail = m[2].trim();
      if (/[.?!]\s+[A-Z]/.test(tail)) break;
      items.unshift(tail);
      head = `${m[1].trim()}.`;
      if (items.length >= 12) break;
    }
    if (items.length > 0 && head.length >= 30) {
      const nb: typeof blocks = [{ type: 'p', text: head }, ...items.map((text) => ({ type: 'li' as const, text }))];
      blocks.splice(bi, 1, ...nb);
      bi += nb.length - 1;
    }
  }

  // Fallback if parsing produced nothing
  if (blocks.length === 0) {
    const textOnly = cleanPublishText(html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
    if (textOnly) {
      blocks.push({ type: 'p', text: textOnly });
    }
  }

  // Deduplicate identical blocks (e.g., duplicated About Us 🚀 sections)
  const seen = new Set<string>();
  const deduped: typeof blocks = [];
  for (const b of blocks) {
    const key = `${b.type}:${cleanPublishText(b.text).toLowerCase().replace(/\s+/g, ' ').trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(b);
  }

  return deduped;
}

function escapeHtml(value: string | undefined | null): string {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Lightweight feed description: plain-text excerpt wrapped in a single <p>.
 * Deliberately avoids cheerio (buildSynthesizedJobContent costs ~50ms/job —
 * 500 jobs blows past edge/worker CPU limits). Fast path for XML feeds.
 */
export function buildFeedDescription(job: Job, maxLen = 350): string {
  const raw = getCachedRawContent(job) || '';
  let text = raw
    .replace(/<script[\s\S]*?<\/script\s*>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  // Drop leftover tag soup from malformed ATS markup. (&lt;/&gt; stay
  // encoded: they are correct HTML and decoding them could eat real text.)
  text = text.replace(/(<[^>]*>)+/g, ' ').replace(/\s+/g, ' ').trim();
  if (text.length < 100) {
    text = `${job.title} at ${job.company}${job.location ? ` (${job.location})` : ''}. ${text}`.trim();
  }
  if (text.length > maxLen) {
    const cut = text.slice(0, maxLen);
    const sent = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
    text = (sent > maxLen * 0.4 ? cut.slice(0, sent + 1) : cut).trim();
  }
  return `<p>${escapeHtml(text)}</p>`;
}

/**
 * Shared inline-markdown renderer for ALREADY-ESCAPED text. Applies to every
 * block type (h3/h4/p/li): previously headings skipped this, leaking raw
 * `**bold**` markers into <h3> on dozens of pages (e.g. `**expanding**`).
 */
const STRIPPED_LINK_MARKER = '⇧STRIPPED_LINK⇩';

function stripJobLinkLabel(label: string): string {
  const trimmed = (label || '').trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed)) return STRIPPED_LINK_MARKER;
  if (/^(?:learn more|read more|click here|apply here|here|more info|see more|view more|details)\.?$/i.test(trimmed)) {
    return STRIPPED_LINK_MARKER;
  }
  return trimmed;
}

function cleanStrippedLinks(text: string): string {
  return text
    // Remove entire sentences that are just CTAs pointing to a stripped link/URL
    .replace(/(?:^|(?<=[.!?]\s+))[^.!?]*\b(?:click|visit|apply|see|read|learn|check|view|find out|for more (?:info|information|details))\b[^.!?]*⇧STRIPPED_LINK⇩[^.!?]*[.!?]?/gi, '')
    // Remove dangling prepositions/connectors immediately before a stripped link
    .replace(/(?:,\s*|\s+)(?:at|on|via|through|from|to|in|by)\s*⇧STRIPPED_LINK⇩/gi, '')
    .replace(/⇧STRIPPED_LINK⇩/g, '')
    .replace(/\(\s*\)/g, '')
    .replace(/,\s*([.!?])/g, '$1')
    .replace(/\s+([,.:;!?])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s+/g, ' ')
    .trim();
}

function renderInlineMd(escaped: string): string {
  const replaced = linkifyPlainCtaUrlsInEscapedText(escaped)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])__([^_]+)__/g, '$1<strong>$2</strong>')
    .replace(/\*\*/g, '')
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label) => stripJobLinkLabel(label))
    .replace(/⇧JOBLINK:([^⇧⁄]+)⁄([^⇧]*)⇩/g, (_m, _url: string, label: string) => stripJobLinkLabel(label))
    .replace(/[^\s<>]*⁄(https?:\/\/[^\s<>]+)⇩/g, STRIPPED_LINK_MARKER)
    .replace(/⇧JOBBR⇩/g, '<br>')
    .replace(/[⇧⇩]/g, (m) => (m === '⇧' || m === '⇩' ? m : ''));
  return cleanStrippedLinks(replaced).replace(/[⇧⇩]/g, '');
}

/**
 * Splits ATS-fused dash chains inside list-bound text:
 * "Fluent English. - Nice to have: - Prior crypto experience" ->
 * ["Fluent English.", "Nice to have: Prior crypto experience"].
 * Only splits after `.`/`:` + dash + Capital, so ranges ("1 - 3 years"),
 * hyphens ("full-time") and prose ("Austin - Remote") are untouched.
 */
function splitFusedDashItems(text: string): string[] {
  const folded = text.replace(/:\s*[-–—\u2010-\u2015]\s+(?=[A-Z])/g, ': ');
  return folded
    .split(/\.\s*[-–—\u2010-\u2015]\s+(?=[A-Z])/)
    .map((part, i, arr) => (i < arr.length - 1 ? `${part.trim()}.` : part.trim()))
    .map((part) => part.replace(/^[-*•·▪–—\u2010-\u2015]\s+/, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/**
 * Boilerplate sentences stripped per line before block classification, so the
 * remainder re-classifies naturally. Covers ATS privacy-consent footers and
 * equal-opportunity boilerplate (the meta-description builder already treats
 * these as junk; the body must too).
 */
const S_CHAR = '(?:⇧JOBLINK:[^⇩]*⇩|⇧JOBBR⇩|[^.!?])';
const makeBoilerSentenceRe = (pattern: string) =>
  new RegExp(`(^|[.!?]\\s*)${S_CHAR}*?\\b(?:${pattern})\\b${S_CHAR}*(?:[.!?]+|\\s*$)`, 'gi');

const BOILER_SENTENCE_RES: RegExp[] = [
  makeBoilerSentenceRe('page is loaded'),
  makeBoilerSentenceRe('by submitting (?:your|an?|the)?\\s*application(?: to us)?,?\\s*(?:you )?consent'),
  /\bby submitting a job application,\s*you confirm that you have read and agree to our\s*\.\s*$/gi,
  makeBoilerSentenceRe('please consider your application as unsuccessful'),
  makeBoilerSentenceRe('equal opportunity employers?'),
  makeBoilerSentenceRe('all qualified applicants'),
  makeBoilerSentenceRe('affirmative action'),
  new RegExp(`(^|[.!?]\\s*)${S_CHAR}*?\\bwithout regard to\\b${S_CHAR}*?(?:race|color|religion|sex|national origin)${S_CHAR}*(?:[.!?]+|\\s*$)`, 'gi'),
  makeBoilerSentenceRe('verify identity and eligibility'),
  makeBoilerSentenceRe('diverse and inclusive workplace'),
  makeBoilerSentenceRe('committed to creating an inclusive environment'),
  makeBoilerSentenceRe('inclusive environment for all employees'),
  makeBoilerSentenceRe('does not make [\\w\\s]*decisions on the basis of'),
  makeBoilerSentenceRe('do not discriminate'),
  makeBoilerSentenceRe('celebrat\\w+ (?:our |the )?(?:diverse|differences)'),
  makeBoilerSentenceRe('reasonable accommodation(?:s)?'),
  makeBoilerSentenceRe('qualified individuals with disabilities'),
  makeBoilerSentenceRe('require assistance to complete your application'),
  /[^.!?]*\bNeed screen reading technology\?[\s\S]*?tutorial\b[^.!?]*[.!?]*/gi,
];

function stripBoilerplateSentences(line: string): string {
  let out = line;
  for (const re of BOILER_SENTENCE_RES) {
    re.lastIndex = 0;
    out = out.replace(re, '$1 ');
  }
  // Standalone recruiter-timeline / signup-promo sentences
  out = out.replace(/Sign up for a \w+ account now:?\s*/gi, ' ');
  // Help-article bylines embedded mid-line ("By: WEEX | 0 ...")
  out = out.replace(/\bBy:\s*[A-Za-z0-9_.)(-]+\s*\|\s*\d+/gi, ' ');
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Fused section-label openers ("About the Role Bybit is seeking...",
 * "How We Work We're remote-first..."): a heading glued to its paragraph at
 * a tag boundary. Only fragmentary openers qualify — grammatical starts
 * ("The Team is...", "About the company, we...") stay prose.
 */
const LEAD_SPLIT_RE = /^(About the (?:Company|Role|Team|Organization|Foundation)|About Us|Position Summary|Role Summary|Job Summary|The Position|Ideal Candidate|Desired Candidate|Preferred Candidate|How We Work|Why Work With Us|What We Offer|Who We Are|How We Hire|What You.ll Do|Your Mission|Your Impact)\s*[-:—]?\s*(?=[A-Z][\s\S]{40,})/;

/** Help-center nav keywords: a long period-less line hitting 3+ is a menu dump, not prose. */
const NAV_MENU_KWS = [
  'popular topics', 'latest articles', 'featured articles', 'latest updates',
  'announcements', 'community channels', 'account security', 'terms of use',
  'deposit/withdrawal', 'getting started', 'how-to guides', 'quick buy',
  'download the app', 'copy trading', 'futures guide', 'spot trading',
];

function isNavMenuDump(line: string): boolean {
  // Drop link URLs but KEEP their labels: help-center menu items ARE links,
  // and wiping the labels too would erase the very keywords we count (the
  // href dots would otherwise also fake sentence ends and exempt the dump).
  const deLinked = line.replace(/⇧JOBLINK:[^⇩⁄]*⁄([^⇩]*)⇩/g, ' $1 ').replace(/https?:\/\/\S+/g, ' ');
  if (deLinked.length < 200) return false;
  const lower = deLinked.toLowerCase();
  let hits = 0;
  for (const kw of NAV_MENU_KWS) {
    if (lower.includes(kw)) hits++;
  }
  // 6+ distinct menu terms never co-occur in genuine prose — even when the
  // blob absorbed a real sentence (with periods) at its edge.
  if (hits >= 6) return true;
  return hits >= 3 && !/[.!?]/.test(deLinked);
}

/**
 * Formats employer-provided content without changing its meaning or pretending
 * that mechanical phrase swaps create original editorial copy.
 */
function formatJobContent(originalHtml: string): string {
  const blocks = cleanAndExtractBlocks(originalHtml);
  
  let currentListOpen = false;
  let html = '<div class="space-y-6">';

  for (const block of blocks) {
    let text = escapeHtml(block.text);
    text = text
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(])__([^_]+)__/g, '$1<strong>$2</strong>')
      .replace(/\*\*/g, '')
      .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label) => stripJobLinkLabel(label))
      .replace(/\u21E7JOBLINK:([^⇧\u2044]+)\u2044([^⇧]*)\u21E9/g, (_, _url, label) => stripJobLinkLabel(label))
      .replace(/[^\s<>]*⁄(https?:\/\/[^\s<>]+)⇩/g, STRIPPED_LINK_MARKER)
      .replace(/⇧JOBBR⇩/g, '<br>');
    text = cleanStrippedLinks(text).replace(/[⇧⇩]/g, '');

    // Check if block is a markdown heading that slipped into a paragraph
    if (block.type === 'p' && /^#{2,4}\s+/.test(text)) {
      if (currentListOpen) {
        html += '</ul>';
        currentListOpen = false;
      }
      const hText = text.replace(/^#{2,4}\s+/, '').trim();
      html += `<h3 class="text-lg font-bold tracking-tight text-foreground mt-6">${hText}</h3>`;
      continue;
    }

    // Check if block starts with a bullet marker (even if classified as 'p')
    const isBullet = block.type === 'li' || (block.type === 'p' && /^[-*•·▪–—\u2010-\u2015]\s+/.test(text));

    if (isBullet) {
      text = text.replace(/^[-*•·▪–—\u2010-\u2015]\s+/, '');
      if (!currentListOpen) {
        html += '<ul class="list-disc pl-5 space-y-2 my-4 text-muted-foreground">';
        currentListOpen = true;
      }

      // If item starts with "Label: Description", format label as bold
      const colonMatch = text.match(/^([A-Za-z0-9\s/&-]+):(\s+.*)$/);
      if (colonMatch && colonMatch[1].length < 40) {
        text = `<strong>${colonMatch[1]}:</strong>${colonMatch[2]}`;
      }

      html += `<li>${text}</li>`;
    } else {
      if (currentListOpen) {
        html += '</ul>';
        currentListOpen = false;
      }
      
      if (block.type === 'h3') {
        html += `<h3 class="text-lg font-bold tracking-tight text-foreground mt-6">${text}</h3>`;
      } else if (block.type === 'h4') {
        html += `<h4 class="text-base font-semibold text-foreground mt-4">${text}</h4>`;
      } else {
        html += `<p class="text-muted-foreground leading-relaxed">${text}</p>`;
      }
    }
  }

  if (currentListOpen) {
    html += '</ul>';
  }

  html += '</div>';
  return html.replace(/#{2,}HEADING###/g, '');
}

/**
 * Reads cached employer content and, for a newly discovered posting, attempts a
 * read-only fetch from the original ATS. Cache refresh scripts persist content;
 * request-time rendering never rewrites the deployment filesystem.
 */
export async function fetchJobOriginalContent(job: Job): Promise<string> {
  await ensureDescriptionShardLoaded(job);
  let rawContent = getCachedRawContent(job);
  const isFlattened = Boolean(rawContent && rawContent.length > 200 && !rawContent.includes('\n') && !rawContent.includes('<p') && !rawContent.includes('<div') && !rawContent.includes('<li') && !rawContent.includes('<h'));
  if (isFlattened) {
    rawContent = '';
  }

  if (rawContent.length < 100) {
    const url = job.link || '';
    try {
      // 1. Greenhouse Board URL or Query Param
      let ghBoard = '';
      let ghJobId = '';

      const ghMatch = url.match(/greenhouse\.io\/([^\/]+)\/jobs\/(\d+)/i);
      if (ghMatch) {
        ghBoard = ghMatch[1];
        ghJobId = ghMatch[2];
      } else {
        const ghJidMatch = url.match(/gh_jid=(\d+)/i) || url.match(/\/positions\/(\d+)/i) || url.match(/\/job\/(\d+)/i);
        if (ghJidMatch) {
          ghJobId = ghJidMatch[1];
          ghBoard = (job.company || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        }
      }

      if (ghBoard && ghJobId) {
        const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${ghBoard}/jobs/${ghJobId}`, {
          next: { revalidate: 86400 },
          headers: { 'User-Agent': 'HashtagWeb3/1.0' },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.content) {
            rawContent = data.content;
          }
        }
      }

      // 2. Lever URL
      if (!rawContent) {
        const leverMatch = url.match(/jobs\.lever\.co\/([^\/]+)\/([a-f0-9-]+)/i);
        if (leverMatch) {
          const [, org, leverId] = leverMatch;
          const res = await fetch(`https://api.lever.co/v0/postings/${org}/${leverId}`, {
            next: { revalidate: 86400 },
            headers: { 'User-Agent': 'HashtagWeb3/1.0' },
          });
          if (res.ok) {
            const data = await res.json();
            let html = '';
            if (data.opening) html += data.opening;
            if (data.description) html += data.description;
            if (data.descriptionBody) html += data.descriptionBody;
            if (data.lists && Array.isArray(data.lists)) {
              for (const list of data.lists) {
                html += `<h3>${list.text}</h3>${list.content}`;
              }
            }
            if (data.salaryDescription) html += data.salaryDescription;
            html += formatLeverSalaryRange(data.salaryRange);
            if (data.additional) html += data.additional;
            if (!html && typeof data.text === 'string' && data.text.trim().length > 40) {
              html = `<p>${data.text.trim()}</p>`;
            }
            if (html.length > 50) {
              rawContent = html;
            }
          }
        }
      }

      // 3. Ashby URL
      if (!rawContent) {
        const ashbyMatch = url.match(/jobs\.ashbyhq\.com\/([^\/]+)\/([a-f0-9-]+)/i);
        if (ashbyMatch) {
          const [, org, ashbyId] = ashbyMatch;
          const res = await fetch('https://jobs.ashbyhq.com/api/non-user-graphql?op=ApiJobPosting', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'Mozilla/5.0',
            },
            body: JSON.stringify({
              operationName: 'ApiJobPosting',
              variables: {
                organizationHostedJobsPageName: org,
                jobPostingId: ashbyId,
              },
              query: 'query ApiJobPosting($organizationHostedJobsPageName: String!, $jobPostingId: String!) { jobPosting(organizationHostedJobsPageName: $organizationHostedJobsPageName, jobPostingId: $jobPostingId) { title descriptionHtml employmentType } }',
            }),
            next: { revalidate: 86400 },
          });
          if (res.ok) {
            const data = await res.json();
            const html = data?.data?.jobPosting?.descriptionHtml;
            if (html && html.length > 50) {
              rawContent = html;
            }
          }
        }
      }

      // 3b. Custom-domain Ashby (e.g. morpho.org/jobs/ashby-<role>-<UUID>)
      // Some companies embed Ashby postings on their own domain with a UUID in the path
      if (!rawContent) {
        const uuidMatch = url.match(/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i);
        if (uuidMatch && !url.includes('jobs.ashbyhq.com') && !url.includes('jobs.lever.co') && !url.includes('greenhouse.io')) {
          const ashbyId = uuidMatch[1];
          // Infer org from hostname: morpho.org -> morpho, walletconnect.org -> walletconnect
          let orgSlug = '';
          try {
            const parsedUrl = new URL(url);
            orgSlug = parsedUrl.hostname.replace(/^www\./, '').split('.')[0];
          } catch {}
          if (orgSlug) {
            try {
              const res = await fetch('https://jobs.ashbyhq.com/api/non-user-graphql?op=ApiJobPosting', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
                body: JSON.stringify({
                  operationName: 'ApiJobPosting',
                  variables: { organizationHostedJobsPageName: orgSlug, jobPostingId: ashbyId },
                  query: 'query ApiJobPosting($organizationHostedJobsPageName: String!, $jobPostingId: String!) { jobPosting(organizationHostedJobsPageName: $organizationHostedJobsPageName, jobPostingId: $jobPostingId) { title descriptionHtml employmentType } }',
                }),
                next: { revalidate: 86400 },
              });
              if (res.ok) {
                const data = await res.json();
                const html = data?.data?.jobPosting?.descriptionHtml;
                if (html && html.length > 50) {
                  rawContent = html;
                }
              }
            } catch {}
          }
        }
      }

      // 3c. Workday URL (supports locale prefixes, e.g. /en-US/External/job/slug)
      if (!rawContent) {
        const workdayHostMatch = url.match(/([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com\/(.+)/i);
        if (workdayHostMatch) {
          const [, tenant, wdShard, pathTail] = workdayHostMatch;
          const pathParts = pathTail.split('?')[0].split('/').filter(Boolean);
          const jobIndex = pathParts.findIndex((part) => part.toLowerCase() === 'job');
          if (jobIndex >= 1 && jobIndex + 1 < pathParts.length) {
            const site = pathParts[jobIndex - 1];
            const jobPath = pathParts.slice(jobIndex + 1).join('/');
            try {
              const endpoint = `https://${tenant}.${wdShard}.myworkdayjobs.com/wday/cxs/${tenant}/${site}/job/${jobPath}`;
              const res = await fetch(endpoint, {
                headers: {
                  Accept: 'application/json',
                  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
                },
                next: { revalidate: 86400 },
              });
              if (res.ok) {
                const data = await res.json();
                const desc = data?.jobPostingInfo?.jobDescription;
                if (desc && desc.length > 50) {
                  rawContent = desc;
                }
              }
            } catch {}
          }
        }
      }

      // 3c2. BambooHR (e.g. mercuryo.bamboohr.com/careers/448)
      if (!rawContent) {
        const bambooMatch = url.match(/https?:\/\/([a-z0-9-]+)\.bamboohr\.com\/careers\/(\d+)/i);
        if (bambooMatch) {
          const [, board, openingId] = bambooMatch;
          try {
            const res = await fetch(`https://${board}.bamboohr.com/careers/${openingId}/detail`, {
              headers: { Accept: 'application/json', 'User-Agent': 'HashtagWeb3/1.0' },
              next: { revalidate: 86400 },
            });
            if (res.ok) {
              const data = await res.json() as {
                result?: { jobOpening?: { description?: string } };
              };
              const desc = data?.result?.jobOpening?.description;
              if (desc && desc.length > 50) {
                rawContent = desc;
              }
            }
          } catch {}
        }
      }

      // 3c3. Workable short links (apply.workable.com/j/SHORTCODE) — board from source tag [board]
      if (!rawContent) {
        const workableMatch = url.match(/apply\.workable\.com\/j\/([A-Z0-9]+)/i);
        const boardFromSource = job.source?.match(/\[([^\]]+)\]\s*$/)?.[1]?.toLowerCase();
        if (workableMatch && boardFromSource) {
          const shortcode = workableMatch[1];
          try {
            const res = await fetch(
              `https://apply.workable.com/api/v1/accounts/${boardFromSource}/jobs/${shortcode}`,
              { headers: { Accept: 'application/json', 'User-Agent': 'HashtagWeb3/1.0' }, next: { revalidate: 86400 } },
            );
            if (res.ok) {
              const data = await res.json() as {
                description?: string;
                requirements?: string;
                benefits?: string;
              };
              const html = [data.description, data.requirements, data.benefits].filter(Boolean).join('\n');
              if (html.length > 50) {
                rawContent = html;
              }
            }
          } catch {}
        }
      }

      // 3d. Hurma URL (e.g. whitebit.hurma.work/public-vacancies/1174)
      if (!rawContent) {
        const hurmaMatch = url.match(/([a-z0-9-]+)\.hurma\.work\/public-vacancies\/(\d+)/i);
        if (hurmaMatch) {
          const [, subdomain, vacancyId] = hurmaMatch;
          try {
            const endpoint = `https://${subdomain}.hurma.work/api/v1/public-vacancies/${vacancyId}`;
            const res = await fetch(endpoint, {
              headers: {
                'Accept': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
              },
              next: { revalidate: 86400 },
            });
            if (res.ok) {
              const data = await res.json();
              const desc = data?.data?.description_html;
              if (desc && desc.length > 50) {
                rawContent = desc;
              }
            }
          } catch {}
        }
      }

      // 4. Fallback: Direct HTML fetch
      if (!rawContent && url.startsWith('http')) {
        const res = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          },
          next: { revalidate: 86400 },
        });
        if (res.ok) {
          const htmlText = await res.text();
          // Guard: never cache full page dumps; only bounded article extracts
          const contentMatch = htmlText.length > 200000 ? null :
            htmlText.match(/<article[\s\S]*?<\/article>/i) ||
                               htmlText.match(/<main[\s\S]*?<\/main>/i) ||
                               htmlText.match(/<div[^>]*class="[^"]*(?:job-description|posting-content|description|job-details)[^"]*"[\s\S]*?<\/div>/i);
          if (contentMatch && contentMatch[0].length > 200) {
            rawContent = contentMatch[0];
          }
        }
      }
    } catch (err) {
      console.error(`[job-fetcher] Error fetching content for ${job.title} at ${job.company}:`, err);
    }
  }

  if (!rawContent || plainTextFromHtml(rawContent).length < 80) {
    return buildJobContentFallbackHtml(job);
  }

  const formatted = formatJobContent(decodeDoubleEscapedHtml(rawContent));
  rememberRuntimeRawContent(job, formatted);
  return formatted;
}

/**
 * Some ATS responses / cache writes store markup entity-escaped; without this
 * the page renders raw HTML source as visible text (class names, tags).
 */
function decodeDoubleEscapedHtml(html: string): string {
  return decodeEntityEscapedMarkup(html);
}
