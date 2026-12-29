#!/usr/bin/env node

/**
 * Fetches all RSS job feeds and writes results to content/jobs-cache.json.
 * Designed to run via GitHub Actions every 8 hours.
 * The committed cache file is read by getJobs() at runtime (no live RSS fetching).
 */

import * as fs from 'fs';
import * as path from 'path';
import type { JobPostingDateEvidence } from '../src/types';
import Parser from 'rss-parser';
import { load } from 'cheerio';
import {
  getJobContentKey,
  getJobIdentity,
  assignJobSlugsAndSyncLegacyArchive,
} from '../src/lib/job-slugs';
import { loadReservedRootSlugsSync } from '../src/lib/reserved-root-slugs';
import { loadJobLegacyArchive, writeJobLegacyArchive } from './lib/job-slug-assignment';
import {
  buildJobDescriptionAliases,
  readJobDescriptionStore,
  writeJobDescriptionStore,
} from './lib/job-description-store';
import { resolveJobLocation, cleanJobLocation } from '../src/lib/job-location';
import { extractSalaryLabelFromContent } from '../src/lib/job-salary';
import { enrichMultiOfficeLocations } from './lib/enrich-multi-office-locations';
import { assertAtsSourceAllowed, getJobSourceIssue } from '../src/lib/job-source-policy';
import { verifyAshbyEmployer, validateAshbyOrganization } from './lib/ashby-employer-verification';
import { isJobAgeEligible } from '../src/lib/job-age-policy.mjs';
import { preserveOriginalJobDate, normalizeSourcePostingDate } from '../src/lib/job-source-date';
import { readJobDateHistory, writeJobDateHistory } from './lib/job-ingestion-policy';
import { fetchBreezyPrimaryDate } from './lib/breezy-primary-date';
import { leverPrimaryDatePosted } from './lib/lever-primary-date';
import { passesWeb3TitleFilter } from '../src/lib/web3-job-classifier';

interface GetroBoard {
  url: string;
  defaultCompany?: string; // fallback when content doesn't contain company name
}

// Getro SSR returns the 20 most-recently-posted jobs in __NEXT_DATA__.
// With an 8-hour cron + 30-day cache window this is sufficient to capture
// all new postings unless a board publishes >20 jobs in a single 8-hour window.
const GETRO_BOARDS: GetroBoard[] = [
  // --- VC portfolio boards ---
  { url: 'https://jobs.dragonfly.xyz/jobs', defaultCompany: 'Dragonfly' },
  { url: 'https://jobs.polychain.capital/jobs', defaultCompany: 'Polychain Capital' },
  { url: 'https://jobs.electriccapital.com/jobs', defaultCompany: 'Electric Capital' },
  { url: 'https://jobs.blockchaincapital.com/jobs', defaultCompany: 'Blockchain Capital' },
  { url: 'https://jobs.variant.fund/jobs', defaultCompany: 'Variant' },
  { url: 'https://jobs.dcg.co/jobs', defaultCompany: 'DCG' },
  { url: 'https://jobs.framework.ventures/jobs', defaultCompany: 'Framework Ventures' },
  { url: 'https://jobs.multicoin.capital/jobs', defaultCompany: 'Multicoin Capital' },
  { url: 'https://jobs.spartangroup.io/jobs', defaultCompany: 'Spartan Group' },
  { url: 'https://jobs.archetype.fund/jobs', defaultCompany: 'Archetype' },
  { url: 'https://nascent.getro.com/jobs', defaultCompany: 'Nascent' },
  { url: 'https://jobs.placeholder.vc/jobs', defaultCompany: 'Placeholder' },
  // --- Ecosystem boards ---
  { url: 'https://jobs.arbitrum.io/jobs', defaultCompany: 'Arbitrum' },
  { url: 'https://jobs.avax.network/jobs', defaultCompany: 'Avalanche' },
  { url: 'https://jobs.solana.com/jobs', defaultCompany: 'Solana' },
];

const FEED_TIMEOUT_MS = 15000;

// Previously guessed ATS slugs that resolve to unrelated companies (or dead
// boards). Keeping their cached rows would make source counts look healthier
// while publishing jobs outside the site's scope.
const RETIRED_BAD_SOURCES = new Set([
  'greenhouse: guild',
  'greenhouse: gearbox',
  'greenhouse: axiom',
  'ashby: jump',
  'ashby: jane',
  'ashby: electric',
  'ashby: tokenterminal',
  'recruitee: circle',
  'recruitee: harmony',
  'recruitee: bitfinex',
  'recruitee: jump',
  'lever: zeta',
  'lever: cleanspark',
  'lever: celestia',
  'lever: starknet',
  'lever: kraken',
  'lever: big time',
  'lever: neon evm',
  'ashby: foundation',
  'ashby: render network',
  'ashby: lido',
  'ashby: zerodev',
  'ashby: puffer finance',
  'ashby: flipside crypto',
]);

const RETIRED_BAD_BOARD_KEYS = new Set([
  'greenhouse:guild', 'greenhouse:gearbox', 'greenhouse:axiom',
  'greenhouse:nexus', 'greenhouse:sonic', 'greenhouse:spire',
  'greenhouse:foundry', 'greenhouse:galaxy', 'greenhouse:eclipse',
  'greenhouse:alchemy', 'greenhouse:avalabs', 'greenhouse:chainlink',
  'greenhouse:scroll', 'greenhouse:starkware', 'greenhouse:mantlenetwork',
  'greenhouse:worldcoin', 'greenhouse:berachain', 'greenhouse:gnosis',
  'greenhouse:wormhole', 'greenhouse:moralis', 'greenhouse:dydx',
  'greenhouse:pancakeswap', 'greenhouse:farcaster', 'greenhouse:etherscan',
  'lever:zeta', 'lever:starknet', 'lever:serotonin',
  'lever:kraken', 'lever:bigtime', 'lever:neon',
  'lever:mantra',
  'ashby:jump', 'ashby:jane', 'ashby:electric', 'ashby:tokenterminal',
  'ashby:render', 'ashby:lido', 'ashby:zerodev',
  'ashby:puffer', 'ashby:flipsidecrypto', 'ashby:base', 'ashby:compound',
  'ashby:espresso', 'ashby:dapper', 'ashby:lens', 'ashby:safe',
  'ashby:gelato', 'ashby:socket', 'ashby:maple', 'ashby:stacks',
  'ashby:switchboard', 'ashby:sequence', 'ashby:artemis',
  'ashby:delphi',
  'ashby:cosmos', 'ashby:backpack', 'ashby:biconomy', 'ashby:cubist',
  'workable:blast',
  'bamboohr:ramp',
  'recruitee:circle', 'recruitee:harmony', 'recruitee:bitfinex',
  'recruitee:jump', 'recruitee:celestia', 'recruitee:holepunch',
]);

function isRetiredSource(source: string): boolean {
  const normalized = source.toLowerCase();
  if (RETIRED_BAD_SOURCES.has(normalized)) return true;
  const match = normalized.match(/^([^:]+):.*\[([^\]]+)\]$/);
  return Boolean(match && RETIRED_BAD_BOARD_KEYS.has(`${match[1]}:${match[2]}`));
}

// Normalize variant company names to a canonical form
const COMPANY_ALIASES: Record<string, string> = {
  'anchorage': 'Anchorage Digital',
  'layerzero labs': 'LayerZero',
  'layerzero': 'LayerZero',
  '1inch network': '1inch',
  '1inch': '1inch',
  'near protocol': 'NEAR',
  'near': 'NEAR',
  'monad': 'Monad Foundation',
  'monad foundation': 'Monad Foundation',
  'uniswap': 'Uniswap Labs',
  'uniswap labs': 'Uniswap Labs',
  'a16z': 'a16z crypto',
  'a16z crypto': 'a16z crypto',
  'apex protocol': 'ApeX Protocol',
  'injective': 'Injective Labs',
  'injective labs': 'Injective Labs',
  'jito': 'Jito Labs',
  'jito labs': 'Jito Labs',
  'certik (detailed)': 'CertiK',
  'certik': 'CertiK',
  'worldcoin': 'World',
  'world': 'World',
  'dapper labs': 'Dapper Labs',
  'dapper': 'Dapper Labs',
  'offchain labs': 'Arbitrum',
  'offchain': 'Arbitrum',
  'arbitrum foundation': 'Arbitrum',
  'arbitrum': 'Arbitrum',
  'polygon labs': 'Polygon Labs',
  'mysten labs': 'Mysten Labs',
  'sky (makerdao)': 'Sky',
  'maple finance': 'Maple Finance',
  'magic eden': 'Magic Eden',
  'lens protocol': 'Lens Protocol',
  'espresso systems': 'Espresso Systems',
  'pyth network': 'Pyth Network',
  'aave': 'Aave Labs',
  'aave labs': 'Aave Labs',
  'chainlink': 'Chainlink Labs',
  'chainlink labs': 'Chainlink Labs',
  'startale': 'Startale Group',
  'startale group': 'Startale Group',
  'mural pay': 'Mural',
  'cumberland': 'DRW',
  'hedera hashgraph': 'Hedera',
  'stellar development foundation': 'Stellar',
  'brevan howard asset management': 'Brevan Howard',
};

function normalizeCompany(company: string): string {
  const key = company.toLowerCase().trim();
  return COMPANY_ALIASES[key] || company;
}

interface CachedJob {
  id: string;
  title: string;
  company: string;
  link: string;
  date: string;
  dateVerified?: boolean;
  dateSource?: string;
  dateEvidence?: JobPostingDateEvidence;
  source: string;
  slug?: string;
  location?: string;
  isRemote?: boolean;
  workplaceType?: string;
  department?: string;
  salary?: string;
  active?: boolean;
  description?: string;
}

function formatLeverSalaryRange(range: { min?: number; max?: number; currency?: string; interval?: string } | undefined): string {
  if (!range?.min || !range.max) return '';
  const interval = range.interval?.replace(/-/g, ' ').replace('salary', '').trim();
  const currency = range.currency || 'USD';
  return `${currency} ${range.min.toLocaleString()} - ${currency} ${range.max.toLocaleString()}${interval ? ` ${interval}` : ''}`;
}

function cleanCompany(company: string | undefined): string | undefined {
  if (!company) return undefined;
  return company.replace(/<[^>]*>?/gm, '').split('\\n')[0].trim();
}

function cleanTitle(text: string | undefined): string | undefined {
  if (!text) return undefined;
  // Location and team qualifiers distinguish otherwise-identical postings.
  return text
    .replace(/<[^>]*>?/gm, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isDirectSource(source: string): boolean {
  return /^(Greenhouse|Lever|Ashby|Workable|Recruitee|Workday|SmartRecruiters|Breezy|BambooHR|Comeet|Teamtailor|Rippling|Dover|FirstParty|Superteam|Kula|MyNextHire):/i.test(source);
}

function sourceLabel(provider: string, board: string, company: string): string {
  return `${provider}: ${company} [${board}]`;
}

function matchesRefreshedSource(job: CachedJob, provider: string, board: string, company: string): boolean {
  const source = job.source.toLowerCase();
  return source === sourceLabel(provider, board, company).toLowerCase()
    || source === `${provider}: ${company}`.toLowerCase();
}

function combineLeverContent(posting: {
  opening?: string;
  description?: string;
  descriptionBody?: string;
  salaryDescription?: string;
  salaryRange?: { min?: number; max?: number; currency?: string; interval?: string };
  lists?: Array<{ text?: string; content?: string }>;
  additional?: string;
}): string {
  const sections = [posting.opening, posting.description, posting.descriptionBody];
  for (const list of posting.lists || []) {
    if (list.text) sections.push(`<h3>${list.text}</h3>`);
    if (list.content) sections.push(`<ul>${list.content}</ul>`);
  }
  // Some employers put the full role body in Lever's salary-description field.
  // Treat it as source content, but only after the normal sections.
  sections.push(posting.salaryDescription);
  const salary = formatLeverSalaryRange(posting.salaryRange);
  if (salary) sections.push(`<p>Salary: ${salary}</p>`);
  sections.push(posting.additional);
  return sections.filter(Boolean).join('\n');
}

const FABRICATED_DESCRIPTION_MARKERS = [
  'leading organisation in the Web3 and blockchain ecosystem',
  'passion for the Web3 space',
  'dynamic and collaborative environment where you can grow your career',
  'fast-paced environment, collaborating with talented colleagues',
];

function isUsableDescription(content: string | undefined): content is string {
  if (!content || content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length < 200) return false;
  return !FABRICATED_DESCRIPTION_MARKERS.some((marker) => content.includes(marker));
}

import { isConcreteJobOpening, cleanCompanyName } from '../src/lib/job-filters';
import { sanitizeJobDescriptionHtml } from '../src/lib/sanitize-html';

function isConcreteOpening(title: string, link?: string): boolean {
  return isConcreteJobOpening(title, link);
}

interface JsonLdJobPosting {
  '@type'?: string;
  description?: string;
  datePosted?: string;
  title?: string;
}

function extractJsonLdJobPosting(html: string): JsonLdJobPosting | undefined {
  const scripts = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const match of scripts) {
    try {
      const parsed = JSON.parse(match[1]);
      const roots = Array.isArray(parsed) ? parsed : [parsed];
      const entries = roots.flatMap((entry) => (
        Array.isArray(entry?.['@graph']) ? entry['@graph'] : [entry]
      ));
      const posting = entries.find((entry) => entry?.['@type'] === 'JobPosting');
      if (posting) return posting as JsonLdJobPosting;
    } catch {
      // Ignore unrelated or malformed structured-data blocks.
    }
  }
  return undefined;
}

function extractJsonLdJobDescription(html: string): string | undefined {
  const description = extractJsonLdJobPosting(html)?.description;
  return description ? String(description) : undefined;
}

function extractAshbyAppData(html: string): any | undefined {
  const match = html.match(/window\.__appData\s*=\s*(\{[^\n\r]*\});/);
  if (!match) return undefined;
  try {
    return JSON.parse(match[1]);
  } catch {
    return undefined;
  }
}

async function runInBatches<T>(
  items: T[],
  batchSize: number,
  task: (item: T) => Promise<void>,
): Promise<void> {
  for (let index = 0; index < items.length; index += batchSize) {
    await Promise.all(items.slice(index, index + batchSize).map(task));
  }
}

async function refreshJobsCache() {
  console.log('🔄 Refreshing jobs cache from RSS feeds...');
  console.log(`Getro boards to fetch: ${GETRO_BOARDS.length}`);

  const jobMap = new Map<string, CachedJob>();
  const dateHistory = readJobDateHistory();
  const persistedSlugs = new Map<string, string>();
  let existingDescriptions: Record<string, string> = {};
  let existingDescriptionAliases: Record<string, string> = {};
  const refreshedDescriptions = new Map<string, string>();

  const upsertJob = (job: CachedJob): boolean => {
    job = preserveOriginalJobDate(job, dateHistory);
    if (!isJobAgeEligible(job) || getJobSourceIssue(job)) return false;
    const identity = getJobIdentity(job);
    const existing = jobMap.get(identity);
    const nextJob = {
      ...job,
      slug: existing?.slug || persistedSlugs.get(identity) || job.slug,
    };
    jobMap.set(identity, nextJob);
    return !existing;
  };

  const removeJobs = (predicate: (job: CachedJob) => boolean): void => {
    for (const [identity, job] of jobMap) {
      if (predicate(job)) jobMap.delete(identity);
    }
  };

  const removeAggregatorCopiesForCompany = (company: string): void => {
    const canonicalCompany = normalizeCompany(company).toLowerCase();
    removeJobs((job) => (
      !isDirectSource(job.source)
      && normalizeCompany(job.company).toLowerCase() === canonicalCompany
    ));
  };

  const rememberDescription = (job: CachedJob, content: string | undefined): void => {
    if (isUsableDescription(content)) {
      refreshedDescriptions.set(getJobContentKey(job), sanitizeJobDescriptionHtml(content, job.company, job.title));
    }
  };

  try {
    const store = readJobDescriptionStore();
    existingDescriptions = store.descriptions;
    existingDescriptionAliases = store.aliases;
  } catch {
    console.warn('Could not read the existing job description shards; rebuilding them from live sources.');
  }

  const getExistingDescription = (job: CachedJob): string | undefined => {
    for (const key of [getJobContentKey(job), job.id, job.slug]) {
      if (!key) continue;
      const content = existingDescriptions[existingDescriptionAliases[key] || key];
      if (content) return content;
    }
    if (isUsableDescription(job.description)) {
      return sanitizeJobDescriptionHtml(job.description, job.company, job.title);
    }
    return undefined;
  };

  // Load existing cache to preserve jobs that may have dropped from feeds
  const cachePath = path.join(process.cwd(), 'content/jobs-cache.json');
  try {
    if (fs.existsSync(cachePath)) {
      const existing: CachedJob[] = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
      existing.forEach(job => {
        job = preserveOriginalJobDate(job, dateHistory);
        const identity = getJobIdentity(job);
        if (job.slug) persistedSlugs.set(identity, job.slug);
        if (isRetiredSource(job.source) || getJobSourceIssue(job)) return;
        if (isJobAgeEligible(job)) {
          jobMap.set(getJobIdentity(job), job);
        }
      });
      console.log(`Loaded ${jobMap.size} existing jobs within the posting-age policy`);
    }
  } catch (e) {
    console.warn('⚠️ Could not read existing cache, starting fresh');
  }

  // Fetch all Getro boards in parallel
  const fetchStart = Date.now();
  let feedsOk = 0;
  let feedsFailed = 0;
  const configuredDirectSources = new Set<string>();
  const registerDirectSource = (provider: string, board: string, company: string): void => {
    assertAtsSourceAllowed(provider, board);
    configuredDirectSources.add(sourceLabel(provider, board, company).toLowerCase());
  };

  await Promise.all(
    GETRO_BOARDS.map(async (board) => {
      try {
        const response = await fetch(board.url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
          },
          signal: AbortSignal.timeout(FEED_TIMEOUT_MS)
        });
        
        if (!response.ok) throw new Error(`Status ${response.status}`);
        
        const html = await response.text();
        const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
        if (!nextDataMatch) throw new Error('No __NEXT_DATA__ found in HTML');
        
        const nextData = JSON.parse(nextDataMatch[1]);
        const jobsData = nextData?.props?.pageProps?.initialState?.jobs?.found || nextData?.props?.pageProps?.initialState?.jobs?.data || [];
        removeJobs((job) => job.source === board.url);
        
        let added = 0;
        jobsData.forEach((job: any) => {
          const title = cleanTitle(job.title || '');
          const rawCompany = job.organization?.name || board.defaultCompany;
          const company = rawCompany ? normalizeCompany(rawCompany) : undefined;
          const link = job.url || job.application_url || job.job_url;
          
          const isUnsafeLink = link && (
            link.includes('forms.gle') ||
            link.includes('docs.google.com/forms') ||
            link.includes('typeform.com') ||
            link.includes('cal.com') ||
            link.includes('jotform.com') ||
            // Reject support-doc / help-center article URLs — website-discovery
            // feeds sometimes pick up guides (e.g. weex.com/en/help/articles)
            // whose nav menus then dump onto the job page as "description".
            link.includes('/help/articles') ||
            link.includes('/help-center') ||
            link.includes('/support/articles') ||
            link.includes('/knowledge-base') ||
            link.includes('/hc/en-us/articles') ||
            // Reject links to competitor job boards — these are scraped/bad data
            link.includes('web3.career') ||
            link.includes('crypto.jobs') ||
            link.includes('remote3.co') ||
            link.includes('cryptojobslist.com') ||
            link.includes('web3jobboard.com') ||
            link.includes('findweb3.com')
          );

          if (link && title && company && !title.includes('*') && title.split(' ').length <= 15 && !title.toLowerCase().includes('bounty') && !isUnsafeLink) {
            const candidate: CachedJob = {
                id: String(job.id) || link,
                title,
                company,
                link,
                date: job.createdAt ? new Date(job.createdAt * 1000).toISOString() : '',
                source: board.url,
              };
            if (upsertJob(candidate)) added++;
          }
        });
        feedsOk++;
        console.log(`  ✅ ${board.url}: ${jobsData.length} items, ${added} new`);
      } catch (error: any) {
        feedsFailed++;
        console.warn(`  ❌ ${board.url}: ${error.message}`);
      }
    })
  );

  // --- Greenhouse API Sources ---
  const GREENHOUSE_BOARDS = [
    { board: 'cosmoslabs', company: 'Interchain Foundation' },

    { board: 'drivewealth', company: 'DriveWealth' },

    { board: 'stripe', company: 'Stripe' },

    { board: 'messari', company: 'Messari' },

    { board: 'coinbase', company: 'Coinbase' },
    { board: 'openzeppelin', company: 'OpenZeppelin' },
    { board: 'ripple', company: 'Ripple' },
    { board: 'robinhood', company: 'Robinhood' },
    { board: 'bitgo', company: 'BitGo' },
    { board: 'fireblocks', company: 'Fireblocks' },
    { board: 'consensys', company: 'Consensys' },
    { board: 'gemini', company: 'Gemini' },
    { board: 'ondofinance', company: 'Ondo Finance' },
    { board: 'figure', company: 'Figure' },
    { board: 'bvnk', company: 'BVNK' },
    { board: 'hut8', company: 'Hut 8' },
    { board: 'mesh', company: 'Mesh' },
    { board: 'straitsx', company: 'StraitsX' },
    { board: 'digitalassetcorp', company: 'Digital Asset' },
    { board: 'breezecash', company: 'Breeze Cash' },
    { board: 'xapo61', company: 'Xapo Bank' },
    { board: 'strike', company: 'Strike' },
    { board: 'daylight', company: 'Daylight' },
    { board: 'm0dbathenextthingltd', company: 'M0' },
    { board: 'telcoin', company: 'Telcoin' },
    { board: 'validationcloud', company: 'Validation Cloud' },
    { board: 'filecoinfoundation', company: 'Filecoin Foundation' },
    { board: '21shares', company: '21Shares' },
    { board: 'bcbgroup', company: 'BCB Group' },
    { board: 'block', company: 'Block' },
    // --- New web3 Greenhouse feeds ---
    { board: 'b2c2', company: 'B2C2' },
    { board: 'ritual', company: 'Ritual' },
    { board: 'gensyn', company: 'Gensyn' },
    { board: 'copperco', company: 'Copper.co' },
    { board: 'securitize', company: 'Securitize' },
    { board: 'immunefi', company: 'Immunefi' },
    { board: 'burnt', company: 'XION' },
    { board: 'sfox', company: 'SFOX' },
    { board: 'dtcpay', company: 'dtcpay' },
    { board: 'chaincodelabs', company: 'Chaincode Labs' },
    { board: 'aptoslabs', company: 'Aptos Labs' },
    { board: 'layerzerolabs', company: 'LayerZero' },
    { board: 'galaxydigitalservices', company: 'Galaxy Digital' },
    { board: 'mercari', company: 'Mercari' },
    { board: 'bitso', company: 'Bitso' },
    { board: 'bitpanda', company: 'Bitpanda' },
    { board: 'luno', company: 'Luno' },
    { board: 'blockchain', company: 'Blockchain.com' },
    { board: 'nansen', company: 'Nansen' },
    { board: 'nearfoundation', company: 'NEAR' },
    { board: 'digitalcurrencygroup', company: 'DCG' },
    { board: 'jumpcrypto', company: 'Jump Crypto' },
    { board: 'panteracapitalcareers', company: 'Pantera Capital' },
    { board: 'hiro', company: 'Hiro' },
    { board: 'turnkeycareers', company: 'Turnkey' },
    { board: 'zetachain', company: 'ZetaChain' },
    // --- Crypto exchanges ---
    { board: 'okx', company: 'OKX' },
    { board: 'bybit', company: 'Bybit' },
    { board: 'bitmex', company: 'BitMEX' },
    { board: 'binance', company: 'Binance' },
    { board: 'luno', company: 'Luno' },
    // --- New Web3 companies ---
    { board: 'a16z', company: 'a16z' },
    { board: 'securitize', company: 'Securitize' },
    { board: 'copperco', company: 'Copper.co' },
    { board: 'figment', company: 'Figment' },
    { board: 'openzeppelin', company: 'OpenZeppelin' },
    { board: 'immunefi', company: 'Immunefi' },
    { board: 'b2c2', company: 'B2C2' },
    { board: 'brave', company: 'Brave' },
    // --- Apr 2026 expansion ---
    { board: 'ritual', company: 'Ritual' },
    { board: 'flowtraders', company: 'Flow Traders' },
    { board: 'taxbit', company: 'TaxBit' },
    // --- Apr 2026 expansion (wave 2) ---
    { board: 'grayscaleinvestments', company: 'Grayscale' },
    { board: 'zetachain', company: 'ZetaChain' },
    { board: 'complyadvantage', company: 'ComplyAdvantage' },
    { board: 'rampnetwork', company: 'Ramp Network' },
    // --- Apr 2026 expansion (wave 3) ---
    { board: 'orderly', company: 'Orderly Network' },
    // --- Apr 2026 expansion (wave 4) ---
    { board: 'bitpanda', company: 'Bitpanda' },
    { board: 'bitso', company: 'Bitso' },
    { board: 'woo', company: 'WOO Network' },
    { board: 'shakepay', company: 'Shakepay' },
    { board: 'polychaincapital', company: 'Polychain Capital' },
    // --- Massive May 2026 expansion ---
    { board: 'falconx', company: 'FalconX' },
    { board: 'gsrmarkets', company: 'GSR Markets' },
    { board: 'dvtrading', company: 'DV Trading' },
    { board: 'alpaca', company: 'Alpaca' },
    { board: 'dfinity', company: 'DFINITY' },
    { board: 'magic', company: 'Magic' },
    { board: 'helium', company: 'Helium' },
    { board: 'janestreet', company: 'Jane Street' },
    { board: 'drweng', company: 'DRW' },
    // --- Regional Exchanges & Protocols ---
    { board: 'coinme', company: 'Coinme' },
    { board: 'eclipse', company: 'Eclipse' },
    { board: 'caladan', company: 'Caladan' },
    { board: 'groma', company: 'Groma' },
    { board: 'localcoin', company: 'Localcoin' },
    { board: 'elwoodtechnologies', company: 'Elwood Technologies' },
    { board: 'logos', company: 'Logos' },
    // --- Web3 Expansion (Nov 2026) ---
    { board: 'flowdesk', company: 'Flowdesk' },
    { board: 'horizenlabs', company: 'Horizen Labs' },
    { board: 'primexbt', company: 'PrimeXBT' },
    { board: 'd3', company: 'D3 Global' },
    { board: 'casa', company: 'Casa' },
    { board: 'indexindustries', company: 'Index Industries' },
    // --- Web3 Expansion (Nov 2026, wave 2) ---
    { board: 'recall', company: 'Recall Labs' },
    // --- Reviewed Web3 expansion (Greenhouse, ownership-verified in web3-expansion-sources.json) ---
    { board: 'aurosglobal', company: 'Auros' },
    { board: 'dialecticch', company: 'Dialectic' },
    { board: 'ecoinc', company: 'Eco' },
    { board: 'iftother', company: 'Institute of Free Technology' },
    { board: 'makina', company: 'Makina' },
    { board: 'nimbus', company: 'Nimbus' },
    // --- Web3 batch expansion (+50 employers, Nov 2026) — Greenhouse (12) ---
    { board: 'jumptrading', company: 'Jump Trading' },
    { board: 'openfx', company: 'OpenFX' },
    { board: 'veniceai', company: 'Venice AI' },
    { board: 'cipherminingtechnologiesinc', company: 'Cipher Mining' },
    { board: 'fortitudeminingllc', company: 'Fortitude Mining' },
    { board: 'nomina', company: 'Nomina' },
    { board: 'socket', company: 'Socket' },
    { board: 'yuma', company: 'Yuma' },
    { board: 'parallel', company: 'Parallel' },
    { board: 'proof', company: 'Proof' },
    { board: 'aligned', company: 'Aligned' },
    // --- 2025+ funded CSV discovery (verified via official careers pages) ---
    { board: 'courtyardinc', company: 'Courtyard' },
    { board: 'twentyonecapital', company: 'Twenty One Capital' },
    { board: 'azragamesoa', company: 'Azra Games' },
    { board: 'assetreality', company: 'Asset Reality' },
    // --- Competitor gap: web3-titled roles only (mixed employers; ownership-safe) ---
    { board: 'capco', company: 'Capco', web3TitlesOnly: true },
    { board: 'okta', company: 'Okta', web3TitlesOnly: 'strict' },
    { board: 'metropolis', company: 'Metropolis', web3TitlesOnly: true },
    { board: 'betsson', company: 'Betsson Group', web3TitlesOnly: true },
    { board: 'project44', company: 'project44', web3TitlesOnly: true },
    { board: 'akunacapital', company: 'Akuna Capital', web3TitlesOnly: true },
    { board: 'sparksoftcorporation', company: 'Sparksoft Corporation', web3TitlesOnly: true },
    { board: 'future', company: 'Future Works', web3TitlesOnly: true },
    { board: 'disco', company: 'DISCO', web3TitlesOnly: true },
    { board: 'ideo', company: 'IDEO CoLab Ventures', web3TitlesOnly: true },
    { board: 'icapitalnetwork', company: 'iCapital', fullBoard: true }, // crunchbase csv — full board; never web3TitlesOnly
    { board: 'crossriverbank', company: 'Cross River Bank', fullBoard: true }, // crunchbase csv — full board; never web3TitlesOnly
    { board: 'monzo', company: 'Monzo', fullBoard: true }, // competitor gap — full board (UK neobank + crypto)
    { board: 'twentyonecapital', company: 'Twenty One Capital' }, // crunchbase csv 2026-12-08
    { board: 'public', company: 'Public' }, // crunchbase csv 2026-12-08
    { board: 'azragamesoa', company: 'Azra Games' }, // crunchbase csv 2026-12-08
    { board: 'via99', company: 'VIA' }, // crunchbase csv 2026-12-08
    { board: 'courtyardinc', company: 'Courtyard' }, // crunchbase csv 2026-12-08
    { board: 'assetreality', company: 'Asset Reality' }, // crunchbase csv 2026-12-08
    { board: 'virtu', company: 'Virtu Financial' }, // crunchbase csv 2026-12-08
    { board: 'adyen', company: 'Adyen', web3TitlesOnly: true },
    { board: 'ebury', company: 'Ebury', web3TitlesOnly: true },
    { board: 'moniepoint', company: 'Moniepoint', web3TitlesOnly: true },
    // --- StableTable directory discovery (2026-12-29) ---
    { board: 'ebanx', company: 'EBANX', web3TitlesOnly: true },
    { board: 'lithic', company: 'Lithic', web3TitlesOnly: true },
    { board: 'brex', company: 'Brex', web3TitlesOnly: true },
    { board: 'form3', company: 'Form3', web3TitlesOnly: true },
    { board: 'thunes', company: 'Thunes', web3TitlesOnly: true },
  ];

  for (const gh of GREENHOUSE_BOARDS) {
    registerDirectSource('Greenhouse', gh.board, gh.company);
    try {
      const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${gh.board}/jobs?content=true`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as { jobs: Array<{
        title: string;
        absolute_url: string;
        id: number;
        updated_at: string;
        first_published: string;
        content?: string;
        location?: { name?: string };
        departments?: Array<{ name?: string }>;
        metadata?: Array<{ name: string; value: string }>;
      }> };

      removeJobs((job) => matchesRefreshedSource(job, 'Greenhouse', gh.board, gh.company));
      removeAggregatorCopiesForCompany(gh.company);

      let added = 0;
      for (const job of data.jobs) {
        const title = cleanTitle(job.title);
        let company = normalizeCompany(gh.company);
        if (gh.board === 'stripe') {
          if (/\bbridge\b/i.test(title)) {
            company = 'Bridge';
          } else if (/\bprivy\b/i.test(title)) {
            company = 'Privy';
          }
        }
        const link = job.absolute_url;
        const date = job.first_published;
        // Skip internal/hidden postings
        const dept = job.metadata?.find(m => m.name === 'Careersite Department (for job postings)')?.value;
        if (dept === 'Do Not Post') continue;

        const bodyText = job.content ? load(job.content).text() : '';
        if (
          !passesWeb3TitleFilter(
            (gh as { web3TitlesOnly?: boolean | 'strict' }).web3TitlesOnly,
            title,
            bodyText,
          )
        ) {
          continue;
        }

        if (link && title && title.length <= 180 && !title.toLowerCase().includes('bounty') && isConcreteOpening(title)) {
          const salary = job.content ? extractSalaryLabelFromContent(job.content) : undefined;
          const candidate: CachedJob = {
              id: String(job.id),
              title,
              company,
              link,
              date: date || '',
              dateSource: 'Greenhouse.first_published',
              source: sourceLabel('Greenhouse', gh.board, gh.company),
              location: job.location?.name,
              department: job.departments?.[0]?.name || dept,
              active: true,
              ...(salary ? { salary } : {}),
            };
          if (upsertJob(candidate)) added++;
          rememberDescription(candidate, job.content);
        }
      }
      feedsOk++;
      console.log(`  ✅ Greenhouse (${gh.company}): ${data.jobs.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Greenhouse (${gh.company}): ${error.message}`);
    }
  }

  // --- Lever API Sources ---
  const LEVER_BOARDS: Array<{ board: string; company: string; apiHost?: string }> = [
    { board: 'crypto', company: 'Crypto.com' },
    { board: 'aavelabs', company: 'Aave Labs', apiHost: 'https://api.eu.lever.co' },
    { board: 'funxyz', company: 'Fun.xyz' },
    { board: 'renegade', company: 'Renegade' },
    { board: 'waterfall', company: 'Waterfall' },

    { board: 'immutable', company: 'Immutable' },
    { board: 'anchorage', company: 'Anchorage Digital' },
    { board: 'moonpay', company: 'MoonPay' },
    { board: 'nibiru', company: 'Nibiru' },
    { board: '1inch', company: '1inch' },
    { board: 'zerion', company: 'Zerion' },
    // --- Crypto exchanges ---
    { board: 'gate', company: 'Gate.io' },
    // --- New Web3 companies ---
    { board: 'wintermute-trading', company: 'Wintermute' },
    { board: 'superstate', company: 'Superstate' },
    { board: 'piplabs', company: 'Story Protocol' },
    { board: 'toku', company: 'Toku' },
    { board: 'sphere-laboratories', company: 'Sphere' },
    { board: 'saga-xyz', company: 'Saga' },
    { board: 'offchainlabs', company: 'Offchain Labs' },
    { board: 'arbitrumfoundation', company: 'Arbitrum Foundation' },
    { board: 'animocabrands', company: 'Animoca Brands' },
    { board: 'fuellabs', company: 'Fuel Labs' },
    { board: 'ambergroup', company: 'Amber Group' },
    { board: 'coingecko', company: 'CoinGecko' },
    { board: 'coinmarketcap', company: 'CoinMarketCap' },
    { board: 'gauntlet', company: 'Gauntlet' },
    { board: 'jito', company: 'Jito Labs' },
    { board: 'jito.wtf', company: 'Jito Labs' },
    // --- Apr 2026 expansion ---
    { board: 'centrifuge', company: 'Centrifuge' },
    // --- Apr 2026 expansion (wave 2) ---
    { board: 'certik', company: 'CertiK' },
    { board: 'merklescience', company: 'Merkle Science' },
    { board: 'harmony', company: 'Harmony' },
    { board: 'infstones', company: 'InfStones' },
    { board: 'aurora-dev', company: 'Aurora' },
    // --- Apr 2026 expansion (wave 4) ---
    { board: 'newton', company: 'Newton' },
    // --- Massive May 2026 expansion ---
    { board: 'coins', company: 'Coins.ph' },
    { board: 'aragon', company: 'Aragon' },
    // --- Regional Exchanges & Protocols ---
    { board: 'swissborg', company: 'SwissBorg' },
    { board: 'airtm', company: 'Airtm' },
    { board: 'arbitrum-opco', company: 'Arbitrum OpCo' },
    { board: 'pioneer-services', company: 'BNB Chain' },
    // --- Web3 Expansion (Nov 2026) ---
    { board: 'prestolabs', company: 'Presto Labs' },
    { board: 'unlimit', company: 'Unlimit' },
    { board: 'coinspaid', company: 'CoinsPaid', apiHost: 'https://api.eu.lever.co' },
    { board: 'BTSE', company: 'BTSE' },
    // --- Web3 Expansion (Nov 2026, wave 2) ---
    { board: 'kaiko', company: 'Kaiko', apiHost: 'https://api.eu.lever.co' },
    // --- Web3 batch expansion (+50 employers, Nov 2026) — Lever (5) ---
    { board: 'caliza-financial-technologies', company: 'Caliza' },
    { board: 'impossiblecloud', company: 'Impossible Cloud' },
    { board: 'Hivemapper', company: 'Hivemapper' },
    { board: 'AkashNetwork', company: 'Akash Network' },
    { board: 'plume', company: 'Plume Network' },
    // --- Competitor gap pass (175-probe strict ingest, Nov 2026) ---
    { board: 'hivemind-capital', company: 'Hivemind Capital' },
    { board: 'overmind', company: 'Overmind' },
    // --- 2025+ funded CSV discovery (verified via official careers pages) ---
    { board: 'milocredit', company: 'Milo' },
    { board: 'xsolla', company: 'Xsolla', web3TitlesOnly: true },
    { board: 'getmidas', company: 'Midas', fullBoard: true }, // crunchbase csv — full board; never web3TitlesOnly
    { board: 'milocredit', company: 'Milo' }, // crunchbase csv 2026-12-08
    { board: 'cleanspark', company: 'CleanSpark' },
    { board: 'daos-hub', company: 'DAOS Hub' },
    // --- StableTable directory discovery (2026-12-29) ---
    { board: 'tryjeeves', company: 'Jeeves', web3TitlesOnly: true },
    { board: 'nium', company: 'Nium', web3TitlesOnly: true },
  ];

  for (const lv of LEVER_BOARDS) {
    registerDirectSource('Lever', lv.board, lv.company);
    try {
      const res = await fetch(`${lv.apiHost || 'https://api.lever.co'}/v0/postings/${lv.board}?mode=json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const postings = await res.json() as Array<{
        text: string;
        hostedUrl: string;
        id: string;
        createdAt: number;
        categories?: { team?: string; department?: string; location?: string };
        opening?: string;
        description?: string;
        descriptionBody?: string;
        salaryDescription?: string;
        salaryRange?: { min?: number; max?: number; currency?: string; interval?: string };
        lists?: Array<{ text?: string; content?: string }>;
        additional?: string;
        workplaceType?: string;
      }>;

      removeJobs((job) => matchesRefreshedSource(job, 'Lever', lv.board, lv.company));
      removeAggregatorCopiesForCompany(lv.company);

      let added = 0;
      const primaryDates = await Promise.all(
        postings.map((posting) => leverPrimaryDatePosted(posting.hostedUrl).catch(() => '')),
      );
        for (const [index, posting] of postings.entries()) {
        const title = cleanTitle(posting.text);
        const company = normalizeCompany(lv.company);
        const link = posting.hostedUrl;
        const primaryDate = primaryDates[index];
        const apiDate = posting.createdAt ? new Date(posting.createdAt).toISOString() : '';
        const date = primaryDate || apiDate;
          const content = combineLeverContent(posting);
          const salary = formatLeverSalaryRange(posting.salaryRange);

        if (
          !passesWeb3TitleFilter(
            (lv as { web3TitlesOnly?: boolean | 'strict' }).web3TitlesOnly,
            title,
            content,
          )
        ) {
          continue;
        }

        if (link && title && title.length <= 180 && !title.toLowerCase().includes('bounty') && isConcreteOpening(title) && isUsableDescription(content)) {
          const candidate: CachedJob = {
              id: posting.id,
              title,
              company,
              link,
              date,
              ...(primaryDate ? { dateVerified: true, dateSource: 'Lever.JobPosting.datePosted' } : {}),
              source: sourceLabel('Lever', lv.board, lv.company),
              location: posting.categories?.location,
              workplaceType: posting.workplaceType,
              department: posting.categories?.department || posting.categories?.team,
              ...(salary ? { salary } : {}),
              active: true,
          };
          if (upsertJob(candidate)) added++;
          rememberDescription(candidate, content);
        }
      }
      feedsOk++;
      console.log(`  ✅ Lever (${lv.company}): ${postings.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Lever (${lv.company}): ${error.message}`);
    }
  }

  // --- Ashby API Sources ---
  const ASHBY_BOARDS = [
    { board: 'primeintellect', company: 'Prime Intellect' },
    { board: 'paxoslabs', company: 'Paxos' },
    { board: 'parity', company: 'Parity Technologies' },
    { board: 'dune', company: 'Dune' },
    { board: 'nethermind', company: 'Nethermind' },
    { board: 'movement', company: 'Movement Labs' },
    { board: 'tenderly', company: 'Tenderly' },
    { board: 'sei-labs', company: 'Sei' },
    { board: 'river', company: 'River Financial' },
    { board: 'satoshilabs', company: 'Trezor' },
    { board: 'risklabs', company: 'Across Protocol' },

    { board: 'ramp', company: 'Ramp' },

    // High-signal crypto employers verified against their official careers pages.
    { board: 'chainalysis-careers', company: 'Chainalysis' },
    { board: 'chainalysis-government-solutions', company: 'Chainalysis' },
    { board: 'blockstream', company: 'Blockstream' },
    { board: 'Talos-Trading', company: 'Talos' },
    { board: 'keyrock', company: 'Keyrock' },
    { board: 'coinhako', company: 'Coinhako' },
    { board: 'Hyperliquid Labs', company: 'Hyperliquid Labs' },
    { board: 'Tools for Humanity', company: 'Tools for Humanity' },
    { board: 'Solana Foundation', company: 'Solana Foundation' },
    { board: 'sui foundation', company: 'Sui Foundation' },
    { board: 'ethereum-foundation', company: 'Ethereum Foundation' },
    { board: 'nomic.foundation', company: 'Nomic Foundation' },
    { board: 'category-labs', company: 'Category Labs' },
    { board: 'monad.foundation', company: 'Monad Foundation' },
    { board: 'lightning', company: 'Lightning Labs' },
    { board: 'matter-labs', company: 'Matter Labs' },
    { board: 'solanalabs', company: 'Solana Labs' },
    { board: 'ether.fi', company: 'ether.fi' },
    { board: 'bastion', company: 'Bastion' },
    { board: 'openstandard', company: 'Open Standard' },
    { board: 'rain', company: 'Rain' },
    { board: 'tempo-xyz', company: 'Tempo' },
    { board: '0g', company: '0G Labs' },
    { board: 'coinflow', company: 'Coinflow' },
    { board: 'allium', company: 'Allium' },
    { board: 'braiins', company: 'Braiins' },
    { board: 'luxor', company: 'Luxor Technology' },
    { board: 'ellipsislabs', company: 'Ellipsis Labs' },
    { board: 'grvt', company: 'GRVT' },
    { board: 'doublezero', company: 'DoubleZero' },
    { board: 'symbiotic', company: 'Symbiotic' },
    { board: 'stargate-foundation', company: 'Stargate Foundation' },
    { board: 'plasma', company: 'Plasma' },
    { board: 'sahara', company: 'Sahara AI' },
    { board: 'ethglobal', company: 'ETHGlobal' },
    { board: 'cow-dao', company: 'CoW DAO' },
    { board: 'cointracker', company: 'CoinTracker' },
    { board: 'ledger', company: 'Ledger' },
    { board: 'arca', company: 'Arca' },
    { board: '3commas', company: '3Commas' },
    { board: 'geobrowser', company: 'Geo Browser' },
    { board: 'aptosfoundation', company: 'Aptos Foundation' },
    { board: 'lightspark', company: 'Lightspark' },
    { board: 'cryptio', company: 'Cryptio' },
    { board: 'alpenlabs', company: 'Alpen Labs' },
    { board: 'improbable', company: 'Improbable' },
    { board: 'p2p.org', company: 'P2P.org' },
    { board: 'world-foundation', company: 'World Foundation' },
    { board: 'kraken.com', company: 'Kraken' },
    { board: 'starknetfoundation', company: 'Starknet Foundation' },
    { board: 'Lido.fi', company: 'Lido' },
    { board: 'veda', company: 'Veda' },
    { board: 'walrus', company: 'Walrus Foundation' },
    { board: 'blackbird-labs-inc', company: 'Blackbird Labs' },
    { board: 'alchemy', company: 'Alchemy' },

    // L1/L2 Chains
    { board: 'polygon-labs', company: 'Polygon Labs' },
    { board: 'mystenlabs', company: 'Mysten Labs' },
    { board: 'Injective', company: 'Injective' },
    { board: 'Conduit', company: 'Conduit' },
    { board: 'Succinct', company: 'Succinct' },
    { board: 'SkyEcosystem', company: 'Sky (MakerDAO)' },
    // Exchanges & Trading
    { board: 'Polymarket', company: 'Polymarket' },
    // DeFi
    { board: 'Uniswap', company: 'Uniswap' },
    { board: 'Morpho', company: 'Morpho' },
    { board: 'Orca', company: 'Orca' },
    // NFT & Social
    { board: 'OpenSea', company: 'OpenSea' },
    { board: 'MagicEden', company: 'Magic Eden' },
    { board: 'Sorare', company: 'Sorare' },
    // Wallets & Auth
    { board: 'Phantom', company: 'Phantom' },
    { board: 'Turnkey', company: 'Turnkey' },
    { board: 'SpruceID', company: 'Spruce' },
    // Infra & Dev Tools
    { board: 'QuickNode', company: 'QuickNode' },
    { board: 'Syndica', company: 'Syndica' },
    { board: 'Helius', company: 'Helius' },
    { board: '0x', company: '0x' },
    { board: 'LI.FI', company: 'LI.FI' },
    { board: 'PythNetwork', company: 'Pyth Network' },
    // Analytics & Security
    { board: 'Elliptic', company: 'Elliptic' },
    { board: 'Blockdaemon', company: 'Blockdaemon' },
    // L1 Chains
    { board: 'Stellar', company: 'Stellar' },
    // Infra & Security
    { board: 'Nethermind', company: 'Nethermind' },
    { board: 'trm-labs', company: 'TRM Labs' },
    // Wallets & SDK
    // Crypto VC
    { board: 'Nascent', company: 'Nascent' },
    // --- Apr 2026 expansion ---
    { board: 'Paxos', company: 'Paxos' },
    { board: 'Blockworks', company: 'Blockworks' },
    // --- Apr 2026 expansion (wave 2) ---
    { board: 'Sardine', company: 'Sardine' },
    { board: 'Notabene', company: 'Notabene' },
    { board: 'Parity', company: 'Parity Technologies' },
    { board: 'SkyMavis', company: 'Sky Mavis' },
    { board: 'Dune', company: 'Dune' },
    { board: 'Goldsky', company: 'Goldsky' },
    { board: 'oplabs', company: 'OP Labs' },
    { board: 'eigen-labs', company: 'Eigen Labs' },
    { board: 'aztec-labs', company: 'Aztec' },
    { board: 'provable', company: 'Provable (Aleo)' },
    // --- Apr 2026 expansion (wave 3) ---
    { board: 'seifoundation', company: 'Sei' },
    // --- Apr 2026 expansion (wave 4) ---
    { board: 'trust-wallet', company: 'Trust Wallet' },
    { board: 'bitvavo', company: 'Bitvavo' },
    { board: 'variant-fund', company: 'Variant Fund' },
    // --- Additional Top Web3 Companies (August 2026 expansion) ---
    { board: 'somnia', company: 'Somnia' },
    { board: 'movement', company: 'Movement Labs' },
    { board: 'Anagram', company: 'Anagram' },
    { board: 'stronghold', company: 'Stronghold' },
    { board: 'sei-labs', company: 'Sei Labs' },
    { board: 'kalshi', company: 'Kalshi' },
    { board: 'partisiablockchain', company: 'Partisia Blockchain' },
    { board: 'dakota', company: 'Dakota' },
    { board: 'molecule', company: 'Molecule' },
    { board: 'brale', company: 'Brale' },
    { board: 'matter-labs', company: 'Matter Labs' },
    { board: 'Aspora', company: 'Aspora' },
    { board: 'Augustus', company: 'Augustus' },
    { board: 'wormholelabs', company: 'Wormhole Labs' },
    { board: 'ava-labs', company: 'Ava Labs' },
    { board: 'moonshot', company: 'Moonshot' },
    { board: 'jito-labs', company: 'Jito Labs' },
    { board: 'hashgraph', company: 'Hedera' },
    { board: 'dourolabs.xyz', company: 'Douro Labs' },
    { board: 'zodl', company: 'ZODL' },
    { board: 'fence-finance', company: 'Fence Finance' },
    { board: 'halliday', company: 'Halliday' },
    // --- Web3 Expansion (Nov 2026) ---
    { board: 'pluralis-research', company: 'Pluralis Research' },
    { board: 'codex', company: 'Codex' },
    { board: 'projecteleven', company: 'Project Eleven' },
    { board: 'batoncorporation', company: 'pump.fun' },
    { board: 'Coinflow', company: 'Coinflow' },
    // --- Web3 Expansion (Nov 2026, wave 2) ---
    { board: 'RWA.xyz', company: 'RWA.xyz' },
    // --- Reviewed expansion registry + daily workflow boards (Ashby identities pinned) ---
    { board: 'kamino', company: 'Kamino' },
    { board: 'Arrakis', company: 'Arrakis Finance' },
    { board: 'axiom', company: 'Axiom' },
    { board: 'Boost', company: 'Boost' },
    { board: 'injective-labs', company: 'Injective Labs' },
    { board: 'legend-xyz', company: 'Legend' },
    { board: 'n1', company: 'N1' },
    { board: 'opfoundation', company: 'Optimism Foundation' },
    { board: 'quantstamp', company: 'Quantstamp' },
    { board: 'bettermoney', company: 'The Better Money Company' },
    { board: 'trilitech', company: 'Trilitech' },
    { board: 'Zircuit', company: 'Zircuit' },
    { board: 'mantle', company: 'Mantle Network' },
    { board: 'paradigm', company: 'Paradigm' },
    { board: 'nousresearch', company: 'Nous Research' },
    // --- Web3 batch expansion (+50 employers, Nov 2026) — Ashby (28) ---
    { board: 'Crusoe', company: 'Crusoe' },
    { board: 'velocity', company: 'Velocity' },
    { board: 'fomo-labs', company: 'Fomo Labs' },
    { board: 'sapiom', company: 'Sapiom' },
    { board: 'windranger', company: 'Windranger' },
    { board: 'entendre', company: 'Entendre' },
    { board: 'Hang', company: 'Hang' },
    { board: 'moderntreasury', company: 'Modern Treasury' },
    { board: 'inference', company: 'Inference' },
    { board: 'asymmetric.re', company: 'Asymmetric Research' },
    { board: 'catena', company: 'Catena' },
    { board: 'asula', company: 'Asula' },
    { board: 'unto-labs', company: 'Unto Labs' },
    { board: 'commonware', company: 'Commonware' },
    { board: 'DivineResearch', company: 'Divine Research' },
    { board: 'nexus.xyz', company: 'Nexus' },
    { board: 'pluralfinance', company: 'Plural Finance' },
    { board: 'raiku', company: 'Raiku' },
    { board: 'sound.xyz', company: 'sound.xyz' },
    { board: 'genies', company: 'Genies' },
    { board: 'sigp', company: 'Sigma Prime' },
    { board: 'subzero', company: 'Subzero Labs' },
    { board: 'story', company: 'Story Protocol' },
    { board: 'squads', company: 'Squads' },
    { board: 'sentient', company: 'Sentient' },
    { board: 'fin', company: 'Fin' },
    { board: 'liquid', company: 'Liquid' },
    { board: 'teameigen', company: 'EigenLayer' },
    // --- 2025+ funded CSV discovery (verified via official careers pages & __appData) ---
    { board: 'PaveBank', company: 'Pave Bank' },
    { board: 'pod-network', company: 'pod network' },
    { board: 'soterinsure', company: 'Soter Insure' },
    { board: 'hifi', company: 'HIFI' },
    { board: 'mergemoney', company: 'Merge' },
    { board: 'reserve', company: 'Reserve' },
    { board: 'meter', company: 'Meter', web3TitlesOnly: true },
    { board: 'toogeza', company: 'Toogeza', web3TitlesOnly: true },
    { board: 'wealthsimple', company: 'Wealthsimple', fullBoard: true }, // crunchbase csv — full board; never web3TitlesOnly
    { board: 'reap', company: 'Reap' }, // crunchbase csv 2026-12-08
    { board: 'bitstack', company: 'Bitstack' }, // crunchbase csv 2026-12-08
    { board: 'wynd-labs', company: 'Wynd Labs' },
    { board: 'ARQ', company: 'ARQ' },
    { board: 'hyperbolic', company: 'Hyperbolic' },
    { board: 'hamsa', company: 'Hamsa' },
    { board: 'checkout.com', company: 'Checkout.com', web3TitlesOnly: true },
    { board: 'trustly', company: 'Trustly', web3TitlesOnly: true },
    { board: 'footprint', company: 'Footprint', web3TitlesOnly: true },
    { board: 'rainforest-pay', company: 'Rainforest', web3TitlesOnly: true },
    { board: 'astra', company: 'Astra', web3TitlesOnly: true },
    // --- StableTable directory discovery (2026-12-29) ---
    { board: 'airwallex', company: 'Airwallex', web3TitlesOnly: true },
    { board: 'binance.us', company: 'Binance.US' },
    { board: 'flex', company: 'Flex', web3TitlesOnly: true },
    { board: 'formance', company: 'Formance' },
    { board: 'karta', company: 'Karta' },
    { board: 'latitude-global', company: 'Latitude' },
    { board: 'lemfi', company: 'LemFi', web3TitlesOnly: true },
    { board: 'meow', company: 'Meow' },
    { board: 'openrouter', company: 'OpenRouter', web3TitlesOnly: true },
    { board: 'paymentology', company: 'Paymentology', web3TitlesOnly: true },
    { board: 'persona', company: 'Persona', web3TitlesOnly: true },
    { board: 'slash-financial', company: 'Slash' },
    { board: 'sokin', company: 'Sokin', web3TitlesOnly: true },
    { board: 'solidgate', company: 'Solidgate', web3TitlesOnly: true },
    { board: 'whop', company: 'Whop' },
  ];

  for (const ab of ASHBY_BOARDS) {
    registerDirectSource('Ashby', ab.board, ab.company);
    try {
      await verifyAshbyEmployer(ab.board, ab.company);
      const res = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(ab.board)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as { jobs: Array<{
        title: string;
        jobUrl: string;
        id: string;
        publishedAt: string;
        location?: string;
        department?: string;
        team?: string;
        descriptionHtml?: string;
        isListed?: boolean;
        isRemote?: boolean;
        workplaceType?: string;
      }> };

      removeJobs((job) => matchesRefreshedSource(job, 'Ashby', ab.board, ab.company));
      removeAggregatorCopiesForCompany(ab.company);

      let added = 0;
      for (const job of data.jobs) {
        if (job.isListed === false) continue;
        const title = cleanTitle(job.title);
        const company = normalizeCompany(ab.company);
        const link = job.jobUrl;
        const date = job.publishedAt || '';
        const bodyText = job.descriptionHtml ? load(job.descriptionHtml).text() : '';
        if (
          !passesWeb3TitleFilter(
            (ab as { web3TitlesOnly?: boolean | 'strict' }).web3TitlesOnly,
            title,
            bodyText,
          )
        ) {
          continue;
        }

        if (link && title && title.length <= 180 && !title.toLowerCase().includes('bounty') && isConcreteOpening(title)) {
          const candidate: CachedJob = {
              id: job.id,
              title,
              company,
              link,
              date,
              source: sourceLabel('Ashby', ab.board, ab.company),
              location: job.location,
              isRemote: job.isRemote,
              workplaceType: job.workplaceType,
              department: job.department || job.team,
              active: true,
            };
          if (upsertJob(candidate)) added++;
          rememberDescription(candidate, job.descriptionHtml);
        }
      }
      feedsOk++;
      console.log(`  ✅ Ashby (${ab.company}): ${data.jobs.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Ashby (${ab.company}): ${error.message}`);
    }
  }

  // Some employers use Ashby's public hosted board but disable its posting API.
  // The hosted HTML still exposes the same live posting data and full details.
  const ASHBY_HTML_BOARDS = [
    { board: 'chainlink-labs', company: 'Chainlink Labs' },
  ];

  for (const ab of ASHBY_HTML_BOARDS) {
    registerDirectSource('Ashby', ab.board, ab.company);
    try {
      const boardUrl = `https://jobs.ashbyhq.com/${ab.board}`;
      const boardRes = await fetch(boardUrl);
      if (!boardRes.ok) throw new Error(`HTTP ${boardRes.status}`);
      const boardData = extractAshbyAppData(await boardRes.text());
      validateAshbyOrganization(ab.board, ab.company, boardData?.organization || {});
      const postings = boardData?.jobBoard?.jobPostings as Array<{
        id: string;
        title: string;
        locationName?: string;
        teamId?: string;
      }> | undefined;
      if (!Array.isArray(postings)) throw new Error('Missing Ashby hosted job list');

      removeJobs((job) => matchesRefreshedSource(job, 'Ashby', ab.board, ab.company));
      removeAggregatorCopiesForCompany(ab.company);
      let added = 0;

      await runInBatches(postings, 8, async (posting) => {
        const title = cleanTitle(posting.title);
        if (!title || !isConcreteOpening(title)) return;

        const link = `${boardUrl}/${posting.id}`;
        let detail: {
          id?: string;
          title?: string;
          descriptionHtml?: string;
          locationName?: string;
          departmentName?: string;
          teamNames?: string[];
          isListed?: boolean;
          workplaceType?: string;
        } = {};
        let datePosted: string | undefined;
        try {
          const detailRes = await fetch(link);
          if (detailRes.ok) {
            const detailHtml = await detailRes.text();
            detail = extractAshbyAppData(detailHtml)?.posting || {};
            datePosted = extractJsonLdJobPosting(detailHtml)?.datePosted;
          }
        } catch {
          // Keep the verified live listing, but never invent missing detail text.
        }
        if (detail.isListed === false) return;

        const candidate: CachedJob = {
          id: detail.id || posting.id,
          title: cleanTitle(detail.title) || title,
          company: ab.company,
          link,
          date: datePosted || '',
          dateVerified: Boolean(datePosted),
          source: sourceLabel('Ashby', ab.board, ab.company),
          location: detail.locationName || posting.locationName,
          workplaceType: detail.workplaceType,
          department: detail.departmentName || detail.teamNames?.[0],
          active: true,
        };
        if (upsertJob(candidate)) added++;
        rememberDescription(candidate, detail.descriptionHtml);
      });

      feedsOk++;
      console.log(`  ✅ Ashby hosted (${ab.company}): ${postings.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Ashby hosted (${ab.company}): ${error.message}`);
    }
  }

  // --- Workable API Sources ---
  const WORKABLE_BOARDS = [
    { board: 'sovrun', company: 'BreederDAO' },

    { board: 'fuseenergy', company: 'Fuse Energy' },

    { board: 'mudrex', company: 'Mudrex' },
    { board: 'trailofbits', company: 'Trail of Bits' },
    { board: 'safeglobal', company: 'Safe' },
    { board: 'bitfinex', company: 'Bitfinex' },
    { board: 'zebpay', company: 'ZebPay' },

    { board: 'aethir', company: 'Aethir' },
    { board: 'anza-xyz', company: 'Anza' },
    { board: 'walletconnect', company: 'WalletConnect' },
    { board: 'io-global', company: 'IO Global' },
    { board: 'hextrust', company: 'Hex Trust' },
    { board: 'crypto-finance', company: 'Crypto Finance' },
    { board: 'gomining', company: 'GoMining' },
    // --- Regional Exchanges Expansion ---
    { board: 'bitoasis', company: 'BitOasis' },
    { board: 'ndax', company: 'Ndax' },
    { board: 'coinjar', company: 'CoinJar' },
    { board: 'giottus', company: 'Giottus' },
    { board: 'ajaib', company: 'Ajaib Crypto' },
    { board: 'thetie', company: 'The Tie' },
    // --- Expanded Web3 CSV discovery (verified via official careers pages) ---
    { board: 'chaingpt', company: 'ChainGPT' },
    { board: 'norbloc-se', company: 'norbloc' },
    { board: 'zodia-custody', company: 'Zodia Custody' },
    { board: 'rockawayx', company: 'RockawayX' },
  ];

  for (const wb of WORKABLE_BOARDS) {
    registerDirectSource('Workable', wb.board, wb.company);
    try {
      const res = await fetch(`https://apply.workable.com/api/v1/widget/accounts/${wb.board}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as { jobs: Array<{
        title: string;
        url?: string;
        application_url?: string;
        shortcode?: string;
        code?: string;
        published_on?: string;
        created_at?: string;
        department?: string;
        city?: string;
        country?: string;
        remote?: boolean;
      }> };

      removeJobs((job) => matchesRefreshedSource(job, 'Workable', wb.board, wb.company));
      removeAggregatorCopiesForCompany(wb.company);

      let added = 0;
      await runInBatches(data.jobs, 10, async (job) => {
        const id = job.shortcode || job.code;
        if (!id) return;

        let detail: {
          title?: string;
          published?: string;
          department?: string;
          description?: string;
          requirements?: string;
          benefits?: string;
          location?: { city?: string; country?: string };
          locations?: Array<{ city?: string; country?: string }>;
          remote?: boolean;
        } = {};
        try {
          const detailRes = await fetch(`https://apply.workable.com/api/v1/accounts/${wb.board}/jobs/${id}`);
          if (detailRes.ok) detail = await detailRes.json() as typeof detail;
        } catch {
          // Keep the verified listing and omit optional fields on detail failure.
        }

        const title = cleanTitle(detail.title || job.title);
        const company = normalizeCompany(wb.company);
        const link = job.url || job.application_url || `https://apply.workable.com/${wb.board}/j/${id}/`;
        const date = detail.published || job.published_on || job.created_at || '';
        if (!link || !title || title.length > 180 || title.toLowerCase().includes('bounty')) return;

        const detailLocations = detail.locations || (detail.location ? [detail.location] : []);
        const location = detailLocations
          .map((item) => [item.city, item.country].filter(Boolean).join(', '))
          .filter(Boolean)
          .join(' / ');
        const candidate: CachedJob = {
          id,
          title,
          company,
          link,
          date,
          source: sourceLabel('Workable', wb.board, wb.company),
          location: location || [job.city, job.country].filter(Boolean).join(', ') || undefined,
          isRemote: detail.remote ?? job.remote,
          department: detail.department || job.department,
          active: true,
        };
        if (upsertJob(candidate)) added++;
        rememberDescription(
          candidate,
          [detail.description, detail.requirements, detail.benefits].filter(Boolean).join('\n')
        );
      });
      feedsOk++;
      console.log(`  ✅ Workable (${wb.company}): ${data.jobs.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Workable (${wb.company}): ${error.message}`);
    }
  }

  // --- Recruitee API Sources ---
  const RECRUITEE_BOARDS = [
    { board: 'tether', company: 'Tether' },
  ];

  for (const rt of RECRUITEE_BOARDS) {
    registerDirectSource('Recruitee', rt.board, rt.company);
    try {
      const res = await fetch(`https://${rt.board}.recruitee.com/api/offers`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as { offers: Array<{
        title: string;
        careers_url: string;
        id: number;
        published_at: string;
        department?: string;
        location?: string;
        description?: string;
        requirements?: string;
      }> };

      removeJobs((job) => matchesRefreshedSource(job, 'Recruitee', rt.board, rt.company));
      removeAggregatorCopiesForCompany(rt.company);

      let added = 0;
      for (const offer of data.offers) {
        const title = cleanTitle(offer.title);
        const company = normalizeCompany(rt.company);
        const link = offer.careers_url;
        const date = offer.published_at || '';

        if (link && title && title.length <= 180 && !title.toLowerCase().includes('bounty')) {
          const candidate: CachedJob = {
              id: String(offer.id),
              title,
              company,
              link,
              date,
              source: sourceLabel('Recruitee', rt.board, rt.company),
              location: offer.location,
              department: offer.department,
              active: true,
            };
          if (upsertJob(candidate)) added++;
          rememberDescription(candidate, [offer.description, offer.requirements].filter(Boolean).join('\n'));
        }
      }
      feedsOk++;
      console.log(`  ✅ Recruitee (${rt.company}): ${data.offers.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Recruitee (${rt.company}): ${error.message}`);
    }
  }

  // --- Workday Sources ---
  // Workday's public CXS endpoint exposes a complete listing and a separate
  // detail document with the employer-authored description.
  const WORKDAY_BOARDS = [
    {
      tenant: 'circle',
      site: 'Circle',
      company: 'Circle',
      host: 'https://circle.wd1.myworkdayjobs.com',
    },
  ];

  for (const wd of WORKDAY_BOARDS) {
    const board = `${wd.tenant}/${wd.site}`;
    registerDirectSource('Workday', board, wd.company);
    try {
      const endpoint = `${wd.host}/wday/cxs/${wd.tenant}/${wd.site}/jobs`;
      const postings: Array<{ title: string; externalPath: string; locationsText?: string }> = [];
      let total = 1;

      for (let offset = 0; offset < total; offset += 20) {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ appliedFacets: {}, limit: 20, offset, searchText: '' }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json() as {
          total: number;
          jobPostings: Array<{ title: string; externalPath: string; locationsText?: string }>;
        };
        // Workday reports the total only on the first page and returns zero on
        // later offsets, so never shrink the pagination bound.
        total = Math.max(total, data.total);
        postings.push(...data.jobPostings);
      }

      removeJobs((job) => matchesRefreshedSource(job, 'Workday', board, wd.company));
      removeAggregatorCopiesForCompany(wd.company);
      let added = 0;

      await runInBatches(postings, 10, async (posting) => {
        const detailUrl = `${wd.host}/wday/cxs/${wd.tenant}/${wd.site}${posting.externalPath}`;
        let detail: {
          id?: string;
          title?: string;
          jobDescription?: string;
          location?: string;
          jobReqId?: string;
          startDate?: string;
          externalUrl?: string;
        } = {};
        try {
          const detailRes = await fetch(detailUrl);
          if (detailRes.ok) {
            const body = await detailRes.json() as { jobPostingInfo?: typeof detail };
            detail = body.jobPostingInfo || {};
          }
        } catch {
          // The listing still identifies a live role; omit unverified details.
        }

        const title = cleanTitle(detail.title || posting.title);
        const link = detail.externalUrl || `${wd.host}/${wd.site}${posting.externalPath}`;
        if (!title || !isConcreteOpening(title)) return;
        const identityDraft: CachedJob = {
          id: detail.jobReqId || detail.id || posting.externalPath,
          title,
          company: wd.company,
          link,
          date: detail.startDate || '',
          source: sourceLabel('Workday', board, wd.company),
          location: detail.location || posting.locationsText,
          active: true,
        };
        if (upsertJob(identityDraft)) added++;
        rememberDescription(identityDraft, detail.jobDescription);
      });

      feedsOk++;
      console.log(`  ✅ Workday (${wd.company}): ${postings.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Workday (${wd.company}): ${error.message}`);
    }
  }

  // --- SmartRecruiters Sources ---
  const SMARTRECRUITERS_BOARDS = [
    { board: 'Solflare', company: 'Solflare' },
    { board: 'MicroStrategy1', company: 'Strategy' },
  ];

  for (const sr of SMARTRECRUITERS_BOARDS) {
    registerDirectSource('SmartRecruiters', sr.board, sr.company);
    try {
      const listRes = await fetch(`https://api.smartrecruiters.com/v1/companies/${sr.board}/postings?limit=100&offset=0`);
      if (!listRes.ok) throw new Error(`HTTP ${listRes.status}`);
      const list = await listRes.json() as {
        content: Array<{
          id: string;
          name: string;
          releasedDate?: string;
          postingUrl?: string;
          location?: { fullLocation?: string };
          department?: { label?: string };
        }>;
      };

      removeJobs((job) => matchesRefreshedSource(job, 'SmartRecruiters', sr.board, sr.company));
      removeAggregatorCopiesForCompany(sr.company);
      let added = 0;
      await runInBatches(list.content, 10, async (posting) => {
        const detailRes = await fetch(`https://api.smartrecruiters.com/v1/companies/${sr.board}/postings/${posting.id}`);
        if (!detailRes.ok) return;
        const detail = await detailRes.json() as typeof posting & {
          postingUrl?: string;
          jobAd?: { sections?: Record<string, { title?: string; text?: string }> };
        };
        const title = cleanTitle(detail.name || posting.name);
        const link = detail.postingUrl || posting.postingUrl;
        if (!title || !link || !isConcreteOpening(title)) return;
        const candidate: CachedJob = {
          id: posting.id,
          title,
          company: sr.company,
          link,
          date: detail.releasedDate || posting.releasedDate || '',
          source: sourceLabel('SmartRecruiters', sr.board, sr.company),
          location: detail.location?.fullLocation || posting.location?.fullLocation,
          department: detail.department?.label || posting.department?.label,
          active: true,
        };
        if (upsertJob(candidate)) added++;
        const content = Object.values(detail.jobAd?.sections || {})
          .flatMap((section) => [section.title ? `<h3>${section.title}</h3>` : '', section.text || ''])
          .filter(Boolean)
          .join('\n');
        rememberDescription(candidate, content);
      });
      feedsOk++;
      console.log(`  ✅ SmartRecruiters (${sr.company}): ${list.content.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ SmartRecruiters (${sr.company}): ${error.message}`);
    }
  }

  // --- Breezy Sources ---
  const BREEZY_BOARDS = [
    { board: 'bitdeer', company: 'Bitdeer' },
    { board: 'nexo', company: 'Nexo' },
    { board: 'zero-hash', company: 'Zero Hash' },
    { board: 'alliance', company: 'Alliance DAO' },
    { board: 'transak-inc', company: 'Transak' },
    // --- Web3 Expansion (Nov 2026) ---
    { board: 'busha', company: 'Busha' },
    // --- Reviewed Web3 expansion (Breezy, verified in web3-expansion-sources.json) ---
    { board: 'ankr-pbc', company: 'Ankr' },
    { board: 'usual', company: 'Usual' },
    { board: 'violet', company: 'Violet' },
    { board: 'zenledger', company: 'ZenLedger' },
    // --- Web3 batch expansion (+50 employers, Nov 2026) — Breezy (5) ---
    { board: 'bitwave', company: 'Bitwave' },
    { board: 'dex-labs', company: 'DEX Labs' },
    { board: 'kwil', company: 'Kwil' },
    { board: 'xrex', company: 'XREX' },
  ];

  for (const bz of BREEZY_BOARDS) {
    registerDirectSource('Breezy', bz.board, bz.company);
    try {
      const res = await fetch(`https://${bz.board}.breezy.hr/json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const postings = await res.json() as Array<{
        id: string;
        name: string;
        url: string;
        department?: string;
        location?: { name?: string; is_remote?: boolean };
      }>;

      removeJobs((job) => matchesRefreshedSource(job, 'Breezy', bz.board, bz.company));
      removeAggregatorCopiesForCompany(bz.company);
      let added = 0;
      const concretePostings = postings.filter((posting) => isConcreteOpening(posting.name));
      await runInBatches(concretePostings, 12, async (posting) => {
        const title = cleanTitle(posting.name);
        if (!title || !posting.url) return;
        const candidate: CachedJob = {
          id: posting.id,
          title,
          company: bz.company,
          link: posting.url,
          date: '',
          dateVerified: false,
          dateSource: 'Breezy.primary-date-unverified',
          source: sourceLabel('Breezy', bz.board, bz.company),
          location: posting.location?.name,
          isRemote: posting.location?.is_remote,
          department: posting.department,
          active: true,
        };
        const verified = await fetchBreezyPrimaryDate(candidate);
        if (!verified) { console.warn(`Unverified Breezy original posting date; excluded: ${posting.url}`); return; }
        const { description, ...dateFields } = verified;
        Object.assign(candidate, dateFields);
        if (upsertJob(candidate)) added++;
        rememberDescription(candidate, description);
      });
      feedsOk++;
      console.log(`  ✅ Breezy (${bz.company}): ${concretePostings.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Breezy (${bz.company}): ${error.message}`);
    }
  }

  // --- Dover careers pages (public API) ---
  const DOVER_BOARDS = [
    {
      board: 'muralpay',
      company: 'Mural',
      clientId: 'e1176848-7d2d-46aa-9eb1-3b7c4412f095',
      careersPath: 'Mural Pay',
    },
  ];

  for (const dv of DOVER_BOARDS) {
    registerDirectSource('Dover', dv.board, dv.company);
    try {
      const listRes = await fetch(
        `https://app.dover.com/api/v1/careers-page/${encodeURIComponent(dv.clientId)}/jobs?limit=300`,
      );
      if (!listRes.ok) throw new Error(`HTTP ${listRes.status}`);
      const listData = await listRes.json() as {
        results: Array<{ id: string; title: string; created?: string }>;
      };

      removeJobs((job) => matchesRefreshedSource(job, 'Dover', dv.board, dv.company));
      removeAggregatorCopiesForCompany(dv.company);

      let added = 0;
      await runInBatches(listData.results || [], 6, async (posting) => {
        const title = cleanTitle(posting.title);
        if (!title || !isConcreteOpening(title)) return;

        const detailRes = await fetch(
          `https://app.dover.com/api/v1/inbound/application-portal-job/${encodeURIComponent(posting.id)}`,
        );
        if (!detailRes.ok) throw new Error(`Detail HTTP ${detailRes.status}`);
        const detail = await detailRes.json() as {
          id: string;
          title: string;
          created?: string;
          active?: boolean;
          is_private?: boolean;
          user_provided_description?: string;
          location?: string | null;
          locations?: Array<{ name?: string }>;
        };
        if (detail.active === false || detail.is_private) return;

        const detailTitle = cleanTitle(detail.title) || title;
        if (!detailTitle || !isConcreteOpening(detailTitle)) return;
        const content = detail.user_provided_description?.trim() || '';
        if (!isUsableDescription(content)) {
          throw new Error(`Missing substantial employer content: ${posting.id}`);
        }

        const locationNames = detail.locations?.map((row) => row.name).filter(Boolean) as string[] | undefined;
        const location = detail.location || (locationNames?.length ? locationNames.join(' · ') : undefined);

        const link = `https://app.dover.com/${encodeURIComponent(dv.careersPath)}/careers/${detail.id}`;
        const candidate: CachedJob = {
          id: detail.id,
          title: detailTitle,
          company: normalizeCompany(dv.company),
          link,
          date: detail.created || posting.created || '',
          source: sourceLabel('Dover', dv.board, dv.company),
          location,
          active: true,
        };
        if (upsertJob(candidate)) added++;
        rememberDescription(candidate, content);
      });

      feedsOk++;
      console.log(`  ✅ Dover (${dv.company}): ${listData.results?.length || 0} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Dover (${dv.company}): ${error.message}`);
    }
  }

  // --- BambooHR Sources ---
  const BAMBOO_BOARDS = [
    { board: 'bitcoin', company: 'Bitcoin.com' },
    { board: 'uphold', company: 'Uphold' },
    { board: 'chainstack', company: 'Chainstack' },
    { board: 'fasset', company: 'Fasset' },
    { board: 'bitso', company: 'Bitso' },
    { board: 'paribu', company: 'Paribu' },
    { board: 'yellowcard', company: 'Yellow Card' },
    { board: 'ramp', company: 'Ramp Network' },
    { board: 'everstake', company: 'Everstake' },
    { board: 'apex', company: 'ApeX Protocol' },
    { board: 'coinmarketcap', company: 'CoinMarketCap' },
    { board: 'cointelegraph', company: 'Cointelegraph' },
    { board: 'trmlabs', company: 'TRM Labs' },
    { board: 'lido', company: 'Lido' },
    { board: 'mercuryo', company: 'Mercuryo' },
    { board: 'ambergroup', company: 'Amber Group' },
    // --- Web3 Expansion (Nov 2026) ---
    { board: 'cexio', company: 'CEX.IO' },
    { board: 'wirex', company: 'Wirex' },
    { board: 'rhinolabs', company: 'Rhino.fi' },
  ];

  for (const bh of BAMBOO_BOARDS) {
    registerDirectSource('BambooHR', bh.board, bh.company);
    try {
      const res = await fetch(`https://${bh.board}.bamboohr.com/careers/list`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as {
        result: Array<{
          id: string;
          jobOpeningName: string;
          departmentLabel?: string;
          atsLocation?: { city?: string | null; state?: string | null; country?: string | null };
          location?: { city?: string | null; state?: string | null; postalCode?: string | null; addressCountry?: string | null; country?: string | null };
        }>;
      };
      removeJobs((job) => matchesRefreshedSource(job, 'BambooHR', bh.board, bh.company));
      removeAggregatorCopiesForCompany(bh.company);
      const openings = data.result.filter((opening) => isConcreteOpening(opening.jobOpeningName));
      let added = 0;

      await runInBatches(openings, 8, async (opening) => {
        const detailRes = await fetch(`https://${bh.board}.bamboohr.com/careers/${opening.id}/detail`);
        if (!detailRes.ok) return;
        const detailData = await detailRes.json() as {
          result?: { jobOpening?: {
            jobOpeningName?: string;
            jobOpeningShareUrl?: string;
            departmentLabel?: string;
            description?: string;
            datePosted?: string;
            atsLocation?: { city?: string | null; state?: string | null; country?: string | null };
            location?: { city?: string | null; state?: string | null; postalCode?: string | null; addressCountry?: string | null; country?: string | null };
          } };
        };
        const detail = detailData.result?.jobOpening;
        const title = cleanTitle(detail?.jobOpeningName || opening.jobOpeningName);
        const link = detail?.jobOpeningShareUrl || `https://${bh.board}.bamboohr.com/careers/${opening.id}`;
        if (!title) return;
        const loc = detail?.location?.city || (detail?.location as any)?.addressCountry
          ? detail.location
          : detail?.atsLocation?.city || detail?.atsLocation?.country
          ? detail.atsLocation
          : opening?.location?.city || (opening?.location as any)?.addressCountry
          ? opening.location
          : opening.atsLocation;
        const city = loc?.city;
        const state = loc?.state;
        const country = loc?.country || (loc as any)?.addressCountry;
        let rawLoc = [city, state, country].filter(Boolean).join(', ');
        if (!rawLoc && (detail?.locationType === 1 || (detail as any)?.locationType === '1' || opening?.locationType === '1' || (opening as any)?.locationType === 1 || detail?.isRemote || opening?.isRemote)) {
          rawLoc = 'Remote';
        }
        const location = rawLoc ? cleanJobLocation(rawLoc) : undefined;
        const candidate: CachedJob = {
          id: opening.id,
          title,
          company: bh.company,
          link,
          date: detail?.datePosted || '',
          source: sourceLabel('BambooHR', bh.board, bh.company),
          location,
          department: detail?.departmentLabel || opening.departmentLabel,
          active: true,
        };
        if (upsertJob(candidate)) added++;
        rememberDescription(candidate, detail?.description);
      });
      feedsOk++;
      console.log(`  ✅ BambooHR (${bh.company}): ${openings.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ BambooHR (${bh.company}): ${error.message}`);
    }
  }

  // --- Comeet Sources ---
  const COMEET_BOARDS = [
    { board: '41.009', token: '14952452466D3DB7B61495240B91', company: 'eToro' },
    { board: '8A.00E', token: 'A8E49E234C634C62A385EFE49E22A38A8E151C', company: 'Hypernative' },
  ];

  for (const cm of COMEET_BOARDS) {
    registerDirectSource('Comeet', cm.board, cm.company);
    try {
      const url = `https://www.comeet.co/careers-api/2.0/company/${cm.board}/positions?token=${cm.token}&details=true`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const postings = await res.json() as Array<{
        uid: string;
        name: string;
        department?: string;
        time_updated?: string;
        url_active_page?: string;
        url_comeet_hosted_page?: string;
        location?: { name?: string };
        details?: Array<{ name?: string; value?: string; order?: number }>;
      }>;
      removeJobs((job) => matchesRefreshedSource(job, 'Comeet', cm.board, cm.company));
      removeAggregatorCopiesForCompany(cm.company);
      let added = 0;
      for (const posting of postings) {
        const title = cleanTitle(posting.name);
        const link = posting.url_active_page || posting.url_comeet_hosted_page;
        if (!title || !link || !isConcreteOpening(title)) continue;
        const date = normalizeSourcePostingDate(posting.time_updated);
        const candidate: CachedJob = {
          id: posting.uid,
          title,
          company: cm.company,
          link,
          date,
          dateVerified: Boolean(date),
          dateSource: 'Comeet.positions.datePosted',
          source: sourceLabel('Comeet', cm.board, cm.company),
          location: posting.location?.name,
          department: posting.department,
          active: true,
        };
        if (upsertJob(candidate)) added++;
        const content = [...(posting.details || [])]
          .sort((a, b) => (a.order || 0) - (b.order || 0))
          .flatMap((section) => [section.name ? `<h3>${section.name}</h3>` : '', section.value || ''])
          .filter(Boolean)
          .join('\n');
        rememberDescription(candidate, content);
      }
      feedsOk++;
      console.log(`  ✅ Comeet (${cm.company}): ${postings.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Comeet (${cm.company}): ${error.message}`);
    }
  }

  // --- Teamtailor public RSS Sources ---
  const TEAMTAILOR_BOARDS = [
    { board: 'crossmint.na', company: 'Crossmint', url: 'https://crossmint.na.teamtailor.com/jobs.rss' },
    { board: 'crystalintelligence', company: 'Crystal Intelligence', url: 'https://crystalintelligence.teamtailor.com/jobs.rss' },
    { board: 'ethena', company: 'Ethena Labs', url: 'https://careers.ethena.fi/jobs.rss' },
    { board: 'ripio', company: 'Ripio', url: 'https://ripio.teamtailor.com/jobs.rss' },
    // --- Web3 Expansion (Nov 2026) ---
    { board: 'coinshares', company: 'CoinShares', url: 'https://coinshares.teamtailor.com/jobs.rss' },
    { board: 'coinpoker', company: 'CoinPoker', url: 'https://coinpoker.teamtailor.com/jobs.rss' },
    { board: 'spiko', company: 'Spiko', url: 'https://spiko.teamtailor.com/jobs.rss' },
    { board: 'careers.gravityteam.co', company: 'Gravity Team', url: 'https://careers.gravityteam.co/jobs.rss' },
  ];
  const rssParser = new Parser({
    customFields: {
      item: [
        ['remoteStatus', 'remoteStatus'],
        ['tt:department', 'department'],
        ['tt:locations', 'locations'],
      ],
    },
  });

  for (const tt of TEAMTAILOR_BOARDS) {
    registerDirectSource('Teamtailor', tt.board, tt.company);
    try {
      const feed = await rssParser.parseURL(tt.url);
      removeJobs((job) => matchesRefreshedSource(job, 'Teamtailor', tt.board, tt.company));
      removeAggregatorCopiesForCompany(tt.company);
      let added = 0;
      for (const item of feed.items) {
        const title = cleanTitle(item.title);
        const link = item.link;
        if (!title || !link || !isConcreteOpening(title)) continue;
        const anyItem = item as any;
        let locStr = '';
        const locObj = anyItem.locations?.['tt:location']?.[0];
        const city = locObj?.['tt:city']?.[0];
        const country = locObj?.['tt:country']?.[0];
        if (city && country) {
          locStr = anyItem.remoteStatus === 'fully' ? `${city}, ${country} (Remote)` : `${city}, ${country}`;
        } else if (country) {
          locStr = anyItem.remoteStatus === 'fully' ? `${country} (Remote)` : country;
        } else if (anyItem.remoteStatus === 'fully') {
          locStr = 'Remote';
        }
        const location = locStr ? cleanJobLocation(locStr) : undefined;
        const candidate: CachedJob = {
          id: item.guid || link,
          title,
          company: tt.company,
          link,
          date: item.isoDate || '',
          source: sourceLabel('Teamtailor', tt.board, tt.company),
          location,
          department: anyItem.department?.trim() || undefined,
          active: true,
        };
        if (upsertJob(candidate)) added++;
        rememberDescription(candidate, item.content);
      }
      feedsOk++;
      console.log(`  ✅ Teamtailor (${tt.company}): ${feed.items.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Teamtailor (${tt.company}): ${error.message}`);
    }
  }

  // --- Rippling Sources ---
  // Rippling's public API can collapse location variants for the same job UUID.
  // Detail responses contain the employer-authored description and post date.
  const RIPPLING_BOARDS = [
    { board: 'riot-platforms-careers', company: 'Riot Platforms' },
    { board: 'the-block', company: 'The Block' },
    { board: 'plume-network', company: 'Plume Network' },
    // --- Web3 Expansion (Nov 2026, wave 2) ---
    { board: 'halborn-inc', company: 'Halborn' },
  ];

  for (const rp of RIPPLING_BOARDS) {
    registerDirectSource('Rippling', rp.board, rp.company);
    try {
      const listRes = await fetch(
        `https://ats.rippling.com/api/v2/board/${rp.board}/jobs?groupJobsByLocation=true&page=0&pageSize=1000`
      );
      if (!listRes.ok) throw new Error(`HTTP ${listRes.status}`);
      const list = await listRes.json() as { items: Array<{
        id: string;
        name: string;
        url: string;
        department?: { name?: string };
        locations?: Array<{ name?: string }>;
      }> };
      if (!Array.isArray(list.items)) throw new Error('Missing Rippling job list');

      removeJobs((job) => matchesRefreshedSource(job, 'Rippling', rp.board, rp.company));
      removeAggregatorCopiesForCompany(rp.company);
      let added = 0;

      await runInBatches(list.items, 8, async (posting) => {
        const title = cleanTitle(posting.name);
        if (!title || !posting.url || !isConcreteOpening(title)) return;

        let detail: {
          uuid?: string;
          name?: string;
          description?: Record<string, string>;
          workLocations?: string[];
          department?: { name?: string };
          createdOn?: string;
          url?: string;
        } = {};
        try {
          const detailRes = await fetch(
            `https://ats.rippling.com/api/v2/board/${rp.board}/jobs/${posting.id}`
          );
          if (detailRes.ok) {
            detail = await detailRes.json() as typeof detail;
          }
        } catch {
          // The verified board entry is still usable without optional details.
        }

        const candidate: CachedJob = {
          id: detail.uuid || posting.id,
          title: cleanTitle(detail.name) || title,
          company: rp.company,
          link: detail.url || posting.url,
          date: detail.createdOn || '',
          source: sourceLabel('Rippling', rp.board, rp.company),
          location: (detail.workLocations || posting.locations?.map((location) => location.name).filter(Boolean) || []).join(', ') || undefined,
          department: detail.department?.name || posting.department?.name,
          active: true,
        };
        if (upsertJob(candidate)) added++;
        rememberDescription(candidate, Object.values(detail.description || {}).join('\n'));
      });

      feedsOk++;
      console.log(`  ✅ Rippling (${rp.company}): ${list.items.length} unique jobs, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Rippling (${rp.company}): ${error.message}`);
    }
  }

  // --- Workday CXS Sources ---
  const WORKDAY_CXS_BOARDS = [
    {
      company: 'CoinDesk',
      domain: 'bullish.wd3.myworkdayjobs.com',
      tenant: 'bullish',
      site: 'CoinDesk',
      baseUrl: 'https://bullish.wd3.myworkdayjobs.com/CoinDesk',
    },
    {
      company: 'Bullish',
      domain: 'bullish.wd3.myworkdayjobs.com',
      tenant: 'bullish',
      site: 'Bullish',
      baseUrl: 'https://bullish.wd3.myworkdayjobs.com/Bullish',
    },
    {
      company: 'Brevan Howard',
      domain: 'brevanhoward.wd3.myworkdayjobs.com',
      tenant: 'brevanhoward',
      site: 'BH_ExternalCareers',
      baseUrl: 'https://brevanhoward.wd3.myworkdayjobs.com/BH_ExternalCareers',
    },
    {
      company: 'Core Scientific',
      domain: 'corescientific.wd108.myworkdayjobs.com',
      tenant: 'corescientific',
      site: 'corescientificcareers',
      baseUrl: 'https://corescientific.wd108.myworkdayjobs.com/corescientificcareers',
    },
  ];

  for (const wd of WORKDAY_CXS_BOARDS) {
    registerDirectSource('Workday', wd.site, wd.company);
    try {
      const fetchWorkdayWithRetry = async (url: string, init?: RequestInit) => {
        for (let attempt = 0; attempt < 4; attempt++) {
          const res = await fetch(url, {
            ...init,
            headers: {
              'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
              Accept: 'application/json',
              ...(init?.headers || {}),
            },
          });
          if (res.status !== 429) return res;
          await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
        }
        return fetch(url, init);
      };

      const listUrl = `https://${wd.domain}/wday/cxs/${wd.tenant}/${wd.site}/jobs`;
      const allPostings: Array<{
        title: string;
        externalPath: string;
        locationsText?: string;
        postedOn?: string;
        bulletFields?: string[];
      }> = [];
      let total = 0;
      for (let offset = 0; offset === 0 || offset < total; offset += 20) {
        const res = await fetchWorkdayWithRetry(listUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ appliedFacets: {}, limit: 20, offset, searchText: '' }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const page = await res.json() as {
          total?: number;
          jobPostings?: typeof allPostings;
        };
        if (offset === 0) total = page.total || 0;
        const batch = page.jobPostings || [];
        if (!batch.length) break;
        allPostings.push(...batch);
        await new Promise((r) => setTimeout(r, 300));
      }

      removeJobs((job) => matchesRefreshedSource(job, 'Workday', wd.site, wd.company));
      removeAggregatorCopiesForCompany(wd.company);

      let added = 0;
      await runInBatches(allPostings, 3, async (posting) => {
        const title = cleanTitle(posting.title);
        if (!title || !isConcreteOpening(title)) return;

        const detailUrl = `https://${wd.domain}/wday/cxs/${wd.tenant}/${wd.site}${posting.externalPath}`;
        const link = `${wd.baseUrl}${posting.externalPath}`;
        let description = '';
        let datePosted = new Date().toISOString();

        try {
          const detailRes = await fetchWorkdayWithRetry(detailUrl);
          if (detailRes.ok) {
            const detailData = await detailRes.json() as {
              jobPostingInfo?: {
                jobDescription?: string;
                startDate?: string;
              };
            };
            description = detailData.jobPostingInfo?.jobDescription || '';
            if (detailData.jobPostingInfo?.startDate) {
              datePosted = detailData.jobPostingInfo.startDate;
            }
          }
        } catch {}

        const candidate: CachedJob = {
          id: posting.bulletFields?.[0] || posting.externalPath.split('/').pop() || link,
          title,
          company: wd.company,
          link,
          date: datePosted,
          source: sourceLabel('Workday', wd.site, wd.company),
          location: posting.locationsText,
          active: true,
        };
        if (upsertJob(candidate)) added++;
        rememberDescription(candidate, description);
      });

      feedsOk++;
      console.log(`  ✅ Workday (${wd.company}): ${allPostings.length} unique jobs, ${added} new`);
      await new Promise((r) => setTimeout(r, 600));
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Workday (${wd.company}): ${error.message}`);
    }
  }

  // --- Salesforce Recruiting Sources ---
  try {
    registerDirectSource('Salesforce', 'sygnum', 'Sygnum Bank');
    const listUrl = 'https://sygnumpeopleportal.my.salesforce-sites.com/recruit/fRecruit__ApplyJobList';
    const listRes = await fetch(listUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!listRes.ok) throw new Error(`HTTP ${listRes.status}`);
    const listHtml = await listRes.text();
    const $list = load(listHtml);

    const listings: Array<{
      vacancyNo: string;
      title: string;
      link: string;
      location: string;
      remotePolicy: string;
    }> = [];
    const seenVacancies = new Set<string>();

    $list('a[href*="fRecruit__ApplyJob?vacancyNo="]').each((_, el) => {
      const href = ($list(el).attr('href') || '').trim();
      const m = href.match(/vacancyNo=([^&#]+)/i);
      if (!m) return;
      const vacancyNo = m[1].trim();
      if (seenVacancies.has(vacancyNo)) return;
      seenVacancies.add(vacancyNo);

      const rawTitle = $list(el).text().trim();
      const title = cleanTitle(rawTitle);
      if (!title || !isConcreteOpening(title)) return;

      const cols = $list(el).closest('tr').find('td').map((__, td) => $list(td).text().trim()).get();
      const country = cols[1] || '';
      const city = cols[2] || '';
      const remotePolicy = cols[5] || '';
      const locationParts = [city, country].filter(Boolean);
      const uniqueLocParts = [...new Set(locationParts)];
      const location = uniqueLocParts.join(', ') || 'Switzerland';
      const link = href.startsWith('http')
        ? href
        : `https://sygnumpeopleportal.my.salesforce-sites.com${href.startsWith('/') ? '' : '/'}${href}`;

      listings.push({ vacancyNo, title, link, location, remotePolicy });
    });

    removeJobs((job) => matchesRefreshedSource(job, 'Salesforce', 'sygnum', 'Sygnum Bank'));
    removeAggregatorCopiesForCompany('Sygnum Bank');

    let added = 0;
    await runInBatches(listings, 4, async (item) => {
      let description = '';
      try {
        const detailRes = await fetch(item.link, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (detailRes.ok) {
          const detailHtml = await detailRes.text();
          const $d = load(detailHtml);
          const sections: string[] = [];
          $d('.pbBody table.detailList tr').each((_, tr) => {
            const label = $d(tr).find('th.labelCol').text().trim();
            if (!label || /^(posting title|country|location city|work time|contract type|home office|department)$/i.test(label)) {
              return;
            }
            const rich = $d(tr).find('td.data2Col .sfdc_richtext').html() || $d(tr).find('td.data2Col').html() || '';
            const cleaned = rich.trim();
            if (cleaned && $d(`<div>${cleaned}</div>`).text().trim().length >= 20) {
              sections.push(`<h3>${label}</h3>${cleaned}`);
            }
          });
          description = sections.join('\n');
        }
      } catch {}

      const isRemote = /full home office|100% home office|remote/i.test(item.remotePolicy);
      const candidate: CachedJob = {
        id: `sygnum-${item.vacancyNo}`,
        title: item.title,
        company: 'Sygnum Bank',
        link: item.link,
        date: new Date().toISOString(),
        source: sourceLabel('Salesforce', 'sygnum', 'Sygnum Bank'),
        location: item.location,
        ...(isRemote ? { isRemote: true, workplaceType: 'Remote' } : {}),
        active: true,
      };
      if (upsertJob(candidate)) added++;
      rememberDescription(candidate, description);
    });

    feedsOk++;
    console.log(`  ✅ Salesforce (Sygnum Bank): ${listings.length} unique jobs, ${added} new`);
  } catch (error: any) {
    feedsFailed++;
    console.warn(`  ❌ Salesforce (Sygnum Bank): ${error.message}`);
  }

  // --- Manatal (careers-page.com) Sources ---
  const normalizeManatalJobHtml = (html: string): string => {
    if (!html?.trim()) return '';
    const $m = load(html);
    let nested = $m('strong strong, strong b, b strong, b b, em em, em i, i em, i i');
    while (nested.length > 0) {
      nested.each((_, el) => { $m(el).replaceWith($m(el).contents()); });
      nested = $m('strong strong, strong b, b strong, b b, em em, em i, i em, i i');
    }
    $m('span').each((_, el) => { $m(el).replaceWith($m(el).contents()); });
    $m('h1, h2, h3, h4').each((_, el) => {
      $m(el).find('strong, b').each((__, bEl) => { $m(bEl).replaceWith($m(bEl).contents()); });
    });
    $m('p').each((_, el) => {
      const $p = $m(el);
      if (!$p.text().trim()) {
        $p.remove();
        return;
      }
      const pHtml = ($p.html() || '').trim();
      const inlineAbout = pHtml.match(/^\s*<(?:strong|b)[^>]*>([^<]{5,60}?)<\/(?:strong|b)>\s*([\s\S]+)$/i);
      if (inlineAbout) {
        const heading = inlineAbout[1].replace(/:$/, '').trim();
        const body = inlineAbout[2].trimStart();
        if (/^about\s+\S/i.test(heading) && !/[.!?,;]$/.test(heading) && /^[A-Z]/.test(body)) {
          $p.replaceWith(`<h3>${heading}</h3>\n<p>${body}</p>`);
          return;
        }
      }
      const standalone = pHtml.match(/^\s*<(?:strong|b)[^>]*>\s*([^<]{3,80}?)\s*<\/(?:strong|b)>\s*$/i);
      if (standalone) {
        const heading = standalone[1].replace(/:$/, '').trim();
        if (heading && !/[.!?,;]$/.test(heading)) {
          $p.replaceWith(`<h3>${heading}</h3>`);
          return;
        }
      }
      const midSplit = pHtml.match(/^\s*<(?:strong|b)[^>]*>([^<]{3,60}?)<\/(?:strong|b)>\s*([\s\S]+)$/);
      if (midSplit && !/[:.!?,]$/.test(midSplit[1].trim())) {
        $p.html(`${midSplit[1].trim()} ${midSplit[2].trimStart()}`);
      }
    });
    return ($m('body').html() || $m.root().html() || '').trim();
  };

  const MANATAL_BOARDS = [
    { slug: 'mudrex', company: 'Mudrex', baseUrl: 'https://mudrex.careers-page.com' },
  ];

  for (const mb of MANATAL_BOARDS) {
    registerDirectSource('Manatal', mb.slug, mb.company);
    try {
      const listRes = await fetch(mb.baseUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!listRes.ok) throw new Error(`HTTP ${listRes.status}`);
      const listHtml = await listRes.text();
      const $list = load(listHtml);

      const items: Array<{ id: string; title: string; link: string; location: string }> = [];
      const seenIds = new Set<string>();

      $list('a.job-title-link[href*="/jobs/"]').each((_, el) => {
        const href = ($list(el).attr('href') || '').trim();
        const id = ($list(el).attr('data-job-id') || href.split('/').pop() || '').trim();
        if (!id || seenIds.has(id)) return;
        seenIds.add(id);

        const rawTitle = ($list(el).attr('data-job-title') || $list(el).text() || '').trim();
        const title = cleanTitle(rawTitle);
        if (!title || !isConcreteOpening(title)) return;

        const city = ($list(el).attr('data-job-city') || '').trim();
        const country = ($list(el).attr('data-job-country') || '').trim();
        const location = [...new Set([city, country].filter(Boolean))].join(', ');
        const link = href.startsWith('http') ? href : `${mb.baseUrl}${href.startsWith('/') ? '' : '/'}${href}`;
        items.push({ id, title, link, location });
      });

      removeJobs((job) => matchesRefreshedSource(job, 'Manatal', mb.slug, mb.company));
      removeAggregatorCopiesForCompany(mb.company);

      let added = 0;
      await runInBatches(items, 4, async (item) => {
        let description = '';
        let datePosted = new Date().toISOString();
        let verifiedDate = false;
        let location = item.location;

        try {
          const dRes = await fetch(item.link, { headers: { 'User-Agent': 'Mozilla/5.0' } });
          if (dRes.ok) {
            const dHtml = await dRes.text();
            const $d = load(dHtml);
            $d('script[type="application/ld+json"]').each((_, sEl) => {
              try {
                const rawJson = JSON.parse($d(sEl).text() || '{}');
                if (rawJson?.['@type'] === 'JobPosting') {
                  if (typeof rawJson.description === 'string') description = rawJson.description;
                  if (typeof rawJson.datePosted === 'string' && rawJson.datePosted) {
                    datePosted = rawJson.datePosted;
                    verifiedDate = true;
                  }
                }
              } catch {}
            });
            if (!description) {
              description = ($d('.job-post-description').html() || '').trim();
            }
          }
        } catch {}

        const candidate: CachedJob = {
          id: `${mb.slug}-${item.id}`,
          title: item.title,
          company: mb.company,
          link: item.link,
          date: datePosted,
          ...(verifiedDate ? { dateVerified: true, dateSource: 'Manatal.JobPosting.datePosted' } : {}),
          source: sourceLabel('Manatal', mb.slug, mb.company),
          ...(location ? { location } : {}),
          active: true,
        };
        if (upsertJob(candidate)) added++;
        rememberDescription(candidate, description);
      });

      feedsOk++;
      console.log(`  ✅ Manatal (${mb.company}): ${items.length} unique jobs, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Manatal (${mb.company}): ${error.message}`);
    }
  }

  // --- MyNextHire Sources ---
  const normalizeMyNextHireJobHtml = (html: string): string => {
    if (!html?.trim()) return '';
    const $m = load(html);
    $m('[style]').removeAttr('style');
    $m('u, span').each((_, el) => { $m(el).replaceWith($m(el).contents()); });
    $m('h1, h2, h3, h4').each((_, el) => {
      const $h = $m(el);
      $h.find('strong, b').each((__, b) => { $m(b).replaceWith($m(b).contents()); });
      const txt = $h.text().replace(/\s+/g, ' ').trim();
      if (!txt) { $h.remove(); return; }
      if (el.tagName === 'h2' && (txt.length > 90 || /\.\s*$/.test(txt))) {
        $h.replaceWith(`<p>${$h.html() || txt}</p>`);
      }
    });
    $m('p').each((_, el) => {
      if (!$m(el).text().trim()) $m(el).remove();
    });
    return ($m('body').html() || $m.root().html() || '').trim();
  };

  const MYNEXTHIRE_BOARDS = [
    {
      slug: 'coindcx',
      company: 'CoinDCX',
      host: 'coindcx.mynexthire.com',
      objectHost: 'coindcx.prod.us1.mynexthire.io/d17',
      careersUrl: 'https://coindcx.com/opportunities/jd',
    },
  ];

  for (const mnh of MYNEXTHIRE_BOARDS) {
    registerDirectSource('MyNextHire', mnh.slug, mnh.company);
    try {
      const listRes = await fetch(`https://${mnh.host}/employer/careers/reqlist/get`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'careers', code: '', filterByBuId: -1, pageSize: 100, startIndex: 0 }),
      });
      if (!listRes.ok) throw new Error(`HTTP ${listRes.status}`);
      const listData = await listRes.json() as {
        reqDetailsBOList?: Array<{
          reqId: number;
          statusId?: number;
          buName?: string;
          reqTitle?: string;
          location?: string;
          approvedOn?: string | number;
          jdDisplay?: string;
        }>;
      };
      const items = (listData.reqDetailsBOList || []).filter((r) => r.reqId && r.reqTitle && (r.statusId === undefined || r.statusId === 3));

      removeJobs((job) => matchesRefreshedSource(job, 'MyNextHire', mnh.slug, mnh.company));
      removeAggregatorCopiesForCompany(mnh.company);

      let added = 0;
      await runInBatches(items, 4, async (item) => {
        const title = cleanTitle(item.reqTitle || '');
        if (!title || !isConcreteOpening(title)) return;
        const datePosted = item.approvedOn ? new Date(item.approvedOn).toISOString() : new Date().toISOString();
        const payload = Buffer.from(JSON.stringify({
          pageType: 'jd',
          cvSource: 'careers',
          reqId: item.reqId,
          requester: { id: '', code: '', name: '' },
          page: 'careers',
          bufilter: -1,
        })).toString('base64');
        const link = `${mnh.careersUrl}?src=careers&p=${encodeURIComponent(payload)}`;
        const location = (item.location || '').replace(/\s*\/\s*/g, ', ').trim();

        let description = item.jdDisplay || '';
        try {
          const objRes = await fetch(`https://${mnh.objectHost}/careers/requisition/object`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
            body: JSON.stringify({ reqId: item.reqId, source: 'careers', code: '' }),
          });
          if (objRes.ok) {
            const objData = await objRes.json() as { data?: { reqDetailsBO?: { jdDisplay?: string } } };
            if (objData?.data?.reqDetailsBO?.jdDisplay) description = objData.data.reqDetailsBO.jdDisplay;
          }
        } catch {}

        const candidate: CachedJob = {
          id: `${mnh.slug}-${item.reqId}`,
          title,
          company: mnh.company,
          link,
          date: datePosted,
          ...(item.approvedOn ? { dateVerified: true, dateSource: 'MyNextHire.approvedOn' } : {}),
          source: sourceLabel('MyNextHire', mnh.slug, mnh.company),
          ...(location ? { location } : {}),
          ...(item.buName ? { department: item.buName } : {}),
          active: true,
        };
        if (upsertJob(candidate)) added++;
        description = normalizeMyNextHireJobHtml(description);
        rememberDescription(candidate, description);
      });

      feedsOk++;
      console.log(`  ✅ MyNextHire (${mnh.company}): ${items.length} unique jobs, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ MyNextHire (${mnh.company}): ${error.message}`);
    }
  }

  // Verified employer-owned career pages that do not expose a conventional
  // ATS feed. Each adapter discovers only links on the employer's live index
  // and stores the employer-written detail page content.
  const FIRST_PARTY_CAREER_BOARDS = [
    {
      board: 'etherscan-careers',
      company: 'Etherscan',
      indexUrl: 'https://etherscan.io/careers',
      linkSelector: 'a[href*="/careers-inner/"]',
      pathPattern: /^\/careers-inner\/[^/]+$/,
      titleSelector: 'main h1',
      locationSelector: 'main .row.justify-content-center.text-center .text-cap',
      contentSelector: '#about, #role, #apply',
    },
    {
      board: 'streamingfast-careers',
      company: 'StreamingFast',
      indexUrl: 'https://www.streamingfast.io/careers',
      linkSelector: 'a[href^="/careers/"]',
      pathPattern: /^\/careers\/[^/]+$/,
      titleSelector: 'main h1',
      locationSelector: 'main section:first-of-type h1 + p',
      contentSelector: 'main section:nth-of-type(2) .max-w-3xl',
    },
    {
      board: 'zama-careers',
      company: 'Zama',
      indexUrl: 'https://jobs.zama.org/',
      linkSelector: 'a.jobs-list-item-link',
      pathPattern: /^\/jobs\/[^/]+$/,
      titleSelector: 'h1.main-header-title',
      locationSelector: '.sticky-header-details li:first-child',
      contentSelector: '.block-job-description, .block-job-profile',
    },
    {
      board: 'ethereum-institutional-careers',
      company: 'Ethereum Institutional',
      indexUrl: 'https://www.ethereuminstitutional.org/careers',
      linkSelector: 'a[href^="/careers/"]',
      pathPattern: /^\/careers\/[^/]+$/,
      titleSelector: 'h1',
      locationSelector: '.location',
      contentSelector: 'article.legal-content, article.role-detail, article',
    },
    {
      board: 'bitbank-hrmos',
      company: 'bitbank',
      indexUrl: 'https://hrmos.co/pages/bitbank/jobs',
      linkSelector: 'a[href*="/pages/bitbank/jobs/"]',
      pathPattern: /^\/pages\/bitbank\/jobs\/[0-9]+$/,
      titleSelector: '.p-heading-job-detail__title, h1',
      locationSelector: '.p-table-job-detail tr:has(th:contains("勤務地")) td',
      contentSelector: '.p-table-job-detail, .p-job-detail__body, main',
    },
    {
      board: 'beincrypto-careers',
      company: 'BeInCrypto',
      indexUrl: 'https://careers.beincrypto.com',
      linkSelector: 'a[href^="/v/"]',
      pathPattern: /^\/v\/[^/]+$/,
      titleSelector: 'h1',
      locationSelector: '.tw-text-neutral-dark-100',
      contentSelector: 'main, article, .tw-p-6',
    },
  ];

  for (const fp of FIRST_PARTY_CAREER_BOARDS) {
    registerDirectSource('FirstParty', fp.board, fp.company);
    try {
      const indexRes = await fetch(fp.indexUrl);
      if (!indexRes.ok) throw new Error(`HTTP ${indexRes.status}`);
      const indexHtml = await indexRes.text();
      const $index = load(indexHtml);
      const links = [...new Set(
        $index(fp.linkSelector)
          .map((_, element) => $index(element).attr('href'))
          .get()
          .filter(Boolean)
          .map((href) => new URL(href, fp.indexUrl).toString())
          .filter((href) => fp.pathPattern.test(new URL(href).pathname))
      )];
      if (links.length === 0) {
        throw new Error('No job detail links found; preserving the previous snapshot');
      }

      const staged: Array<{ job: CachedJob; content: string }> = [];

      await runInBatches(links, 6, async (link) => {
        const detailRes = await fetch(link);
        if (!detailRes.ok) throw new Error(`Detail HTTP ${detailRes.status}: ${link}`);
        const html = await detailRes.text();
        const $ = load(html);
        const title = cleanTitle($(fp.titleSelector).first().text());
        if (!title) throw new Error(`Missing title in detail page: ${link}`);
        if (!isConcreteOpening(title)) return;

        const content = $(fp.contentSelector)
          .map((_, element) => $(element).html())
          .get()
          .filter(Boolean)
          .join('\n');
        if (!isUsableDescription(content)) {
          throw new Error(`Missing substantial employer content: ${link}`);
        }
        const location = cleanTitle($(fp.locationSelector).first().text());
        const datePosted = html.match(/"datePosted"\s*:\s*"([^"]+)"/)?.[1];
        const candidate: CachedJob = {
          id: new URL(link).pathname.split('/').filter(Boolean).pop() || link,
          title,
          company: fp.company,
          link,
          date: datePosted || '',
          dateVerified: Boolean(datePosted),
          source: sourceLabel('FirstParty', fp.board, fp.company),
          location,
          active: true,
        };
        staged.push({ job: candidate, content });
      });

      removeJobs((job) => matchesRefreshedSource(job, 'FirstParty', fp.board, fp.company));
      removeAggregatorCopiesForCompany(fp.company);
      let added = 0;
      for (const { job, content } of staged) {
        if (upsertJob(job)) added++;
        rememberDescription(job, content);
      }

      feedsOk++;
      console.log(`  ✅ First-party (${fp.company}): ${links.length} items, ${added} new`);
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ First-party (${fp.company}): ${error.message}`);
    }
  }

  // --- Superteam Talent API Source ---
  function superteamSlugify(text: string): string {
    return text
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  try {
    const stRes = await fetch('https://api.talent.superteam.fun/api/public/jobs', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Accept': 'application/json',
      },
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    });

    if (stRes.ok) {
      const stJobs: any[] = await stRes.json();
      let added = 0;

      await runInBatches(stJobs, 6, async (job) => {
        const title = cleanTitle(job.title);
        const company = normalizeCompany(job.company || 'Superteam');
        if (!title || !company || !isConcreteOpening(title)) return;

        const slugPart = `${superteamSlugify(title)}-at-${superteamSlugify(company)}-${job.id}`;
        const jobUrl = `https://talent.superteam.fun/jobs/${slugPart}`;

        let fullContent = job.description ? `<p>${job.description}</p>` : '';

        // Fetch individual page to get structured requirements, responsibilities & skills
        try {
          const pageRes = await fetch(jobUrl, { signal: AbortSignal.timeout(8000) });
          if (pageRes.ok) {
            const html = await pageRes.text();
            const respMatch = html.match(/\\"responsibilities\\":\[(.*?)\]/);
            const reqMatch = html.match(/\\"requirements\\":\[(.*?)\]/);
            const niceMatch = html.match(/\\"niceToHave\\":\[(.*?)\]/);

            const parts: string[] = [];
            if (job.description) parts.push(`<p>${job.description}</p>`);
            
            if (respMatch && respMatch[1]) {
              try {
                const resps: string[] = JSON.parse(`[${respMatch[1].replace(/\\"/g, '"')}]`);
                if (resps.length) parts.push(`<h3>Responsibilities</h3><ul>${resps.map(r => `<li>${r}</li>`).join('')}</ul>`);
              } catch {}
            }
            if (reqMatch && reqMatch[1]) {
              try {
                const reqs: string[] = JSON.parse(`[${reqMatch[1].replace(/\\"/g, '"')}]`);
                if (reqs.length) parts.push(`<h3>Requirements</h3><ul>${reqs.map(r => `<li>${r}</li>`).join('')}</ul>`);
              } catch {}
            }
            if (niceMatch && niceMatch[1]) {
              try {
                const nices: string[] = JSON.parse(`[${niceMatch[1].replace(/\\"/g, '"')}]`);
                if (nices.length) parts.push(`<h3>Nice to Have</h3><ul>${nices.map(r => `<li>${r}</li>`).join('')}</ul>`);
              } catch {}
            }

            if (parts.length > 0) {
              fullContent = parts.join('\n');
            }
          }
        } catch {
          // Fall back to basic description if detail fetch fails
        }

        const source = sourceLabel('Superteam', 'superteam', company);
        registerDirectSource('Superteam', 'superteam', company);

        const candidate: CachedJob = {
          id: String(job.id),
          title,
          company,
          link: jobUrl,
          date: job.postedAt || '',
          source,
          location: job.location || undefined,
          department: job.type || undefined,
          active: job.status !== 'Position closed',
        };

        candidate.dateVerified = Boolean(job.postedAt);

        if (upsertJob(candidate)) added++;
        if (fullContent) {
          rememberDescription(candidate, fullContent);
        }
      });

      feedsOk++;
      console.log(`  ✅ Superteam Talent: ${stJobs.length} items, ${added} new`);
    } else {
      throw new Error(`HTTP ${stRes.status}`);
    }
  } catch (error: any) {
    feedsFailed++;
    console.warn(`  ❌ Superteam Talent: ${error.message}`);
  }

  // --- Kula ATS Source (Relay) ---
  const KULA_BOARDS = [
    { board: 'relay', company: 'Relay' },
  ];

  for (const kb of KULA_BOARDS) {
    registerDirectSource('Kula', kb.board, kb.company);
    try {
      const res = await fetch(`https://careers.kula.ai/${encodeURIComponent(kb.board)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; HashtagWeb3/1.0)' },
        signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      // Extract RSC chunks
      const scriptRegex = /<script>self\.__next_f\.push\((.*?)\)<\/script>/gs;
      let fullRsc = '';
      let m: RegExpExecArray | null;
      while ((m = scriptRegex.exec(html)) !== null) {
        try {
          const parsed = JSON.parse(m[1]);
          if (Array.isArray(parsed) && parsed[1]) fullRsc += parsed[1];
        } catch {}
      }

      const jobsIdx = fullRsc.indexOf('"jobs":');
      if (jobsIdx !== -1) {
        const chunk = fullRsc.substring(jobsIdx);
        let depth = 0;
        let start = chunk.indexOf('[');
        let end = -1;
        for (let i = start; i < chunk.length; i++) {
          if (chunk[i] === '[') depth++;
          else if (chunk[i] === ']') {
            depth--;
            if (depth === 0) {
              end = i;
              break;
            }
          }
        }

        const kulaJobs = JSON.parse(chunk.substring(start, end + 1));
        removeJobs((job) => matchesRefreshedSource(job, 'Kula', kb.board, kb.company));
        removeAggregatorCopiesForCompany(kb.company);

        let added = 0;
        for (const job of kulaJobs) {
          const title = cleanTitle(job.title);
          const link = `https://careers.kula.ai/${kb.board}/${job.id}`;
          if (!title || !job.listed || !isConcreteOpening(title, link)) continue;

          const date = normalizeSourcePostingDate(job.launch_at);
          const offices = job.ats_job?.offices || [];
          const officeNames = offices.map((o: any) => (o.country || o.name || o.location || '').trim()).filter(Boolean);
          const uniqueNames = [...new Set(officeNames)];
          const isRemote = (job.ats_job?.workplace || '').toLowerCase().includes('remote') || offices.some((o: any) => o.remote || (o.workplace || '').toLowerCase().includes('remote'));
          let location = 'Remote';
          if (isRemote) {
            if (uniqueNames.length === 1 && uniqueNames[0] !== 'United States') {
              location = /remote/i.test(uniqueNames[0]) ? uniqueNames[0] : `Remote (${uniqueNames[0]})`;
            } else if (uniqueNames.length > 1) {
              const cleaned = uniqueNames.map((n: string) => n.replace(/^Remote\s*-\s*/i, '').trim());
              location = `Remote (${cleaned.join(', ')})`;
            }
          } else if (uniqueNames.length > 0) {
            location = uniqueNames.join(', ');
          }

          let content = '';
          const descRef = job.ats_job?.job_description?.replace(/^\$/, '');
          if (descRef) {
            const regex = new RegExp(`(?:^|\\n|[\\]\\}>])${descRef}:T([0-9a-f]+),`, 'i');
            const match = fullRsc.match(regex);
            if (match) {
              const hexLen = parseInt(match[1], 16);
              const contentStart = match.index! + match[0].length;
              content = fullRsc.substring(contentStart, contentStart + hexLen)
                .replace(/^<h3><\/h3>/i, '')
                .replace(/^(?:<br\s*\/?>|<\/br>|\s)+/i, '')
                .trim();
            }
          }

          const candidate: CachedJob = {
            id: String(job.id),
            title,
            company: kb.company,
            link,
            date: date || '',
            dateVerified: Boolean(date),
            dateSource: 'Kula.Job.launch_at',
            source: sourceLabel('Kula', kb.board, kb.company),
            location,
            department: job.ats_job?.ats_department?.name || 'Engineering',
            active: true,
          };
          if (upsertJob(candidate)) added++;
          if (content) rememberDescription(candidate, content);
        }

        feedsOk++;
        console.log(`  ✅ Kula (${kb.company}): ${kulaJobs.length} items, ${added} new`);
      }
    } catch (error: any) {
      feedsFailed++;
      console.warn(`  ❌ Kula (${kb.company}): ${error.message}`);
    }
  }

  const elapsed = Date.now() - fetchStart;
  console.log(`\n⏱️ Fetched in ${elapsed}ms (${feedsOk} ok, ${feedsFailed} failed)`);

  // Convert to array and sort by date
  let allJobs = Array.from(jobMap.values());

  allJobs = allJobs.filter((job) => (
    isJobAgeEligible(job) && (isDirectSource(job.source)
      ? job.active !== false && configuredDirectSources.has(job.source.toLowerCase())
      : isUsableDescription(
          refreshedDescriptions.get(getJobContentKey(job))
            || getExistingDescription(job)
        ))
  ));

  // Filter out unwanted companies and non-tech roles
  const BLOCKED_COMPANIES = new Set([
    'crusoe', 'florida street', 'wyoming stable token commission',
    'katana',          // Restaurant chain, not web3
    'fuse energy',     // Energy company, not web3
    'sidecar health',  // Health insurance, not web3
    'dealpath',        // CRE software, not web3
    'payrails',        // Payments orchestration, not web3
    'ltv.ai',          // E-commerce AI, not web3
    'ashby',           // ATS software, not web3 (leaks through VC feeds)
    '4dlabs',
    'torque',
  ]);

  const BLOCKED_TITLE_KEYWORDS = [
    'chef', 'cook', 'sous chef', 'pastry', 'barista', 'bartender', 'sommelier',
    'kitchen', 'food service', 'catering',
    'janitor', 'custodian', 'cleaner', 'housekeeper', 'housekeeping', 'laundry',
    'driver', 'chauffeur', 'courier', 'delivery driver',
    'receptionist', 'front desk', 'concierge',
    'waiter', 'waitress', 'busser', 'dishwasher',
    'landscaper', 'groundskeeper', 'plumber', 'electrician', 'carpenter', 'hvac',
    'security guard', 'security officer', 'bouncer',
    'nurse', 'physician', 'dentist', 'pharmacist', 'veterinarian',
    'nanny', 'babysitter', 'childcare',
    'robata', 'sushi', 'mixologist',
  ];

  allJobs = allJobs.map(job => ({
    ...job,
    company: cleanCompanyName(job.company),
    location: resolveJobLocation(job),
  })).filter(job => {
    if (getJobSourceIssue(job)) return false;
    const titleLower = job.title.toLowerCase().trim();
    const companyLower = job.company.toLowerCase().trim();

    // Block specific companies entirely
    if (BLOCKED_COMPANIES.has(companyLower)) return false;

    // Block placeholder/generic/non-web3 entries
    if (!isConcreteOpening(job.title, job.link)) return false;

    // A first-party ATS is authoritative for the employer. Do not silently
    // discard valid operations, facilities, support, or other non-engineering
    // roles; Coinbase and every other company page should reflect its full board.
    if (isDirectSource(job.source)) return true;

    if (job.title.includes('*')) return false;

    // Block titles that are actually locations (e.g. "West Hollywood, CA")
    if (/^[A-Z][a-z]+(\s[A-Z][a-z]+)?,\s*[A-Z]{2}$/.test(job.title.trim())) return false;

    // Block non-tech roles by title keyword
    if (BLOCKED_TITLE_KEYWORDS.some(kw => titleLower.includes(kw))) return false;

    return true;
  });

  const locationEnriched = await enrichMultiOfficeLocations(allJobs);
  if (locationEnriched > 0) {
    console.log(`  📍 Expanded multi-office locations for ${locationEnriched} posting(s)`);
  }

  // Deduplicate identical postings (same company + title + location)
  const seenJobKeys = new Set<string>();
  allJobs = allJobs.filter((job) => {
    const key = `${job.company.toLowerCase().trim()}::${job.title.toLowerCase().trim()}::${(job.location || '').toLowerCase().trim()}`;
    if (seenJobKeys.has(key)) return false;
    seenJobKeys.add(key);
    return true;
  });

  const legacyArchive = loadJobLegacyArchive();
  const legacyAdded = assignJobSlugsAndSyncLegacyArchive(
    allJobs,
    legacyArchive,
    loadReservedRootSlugsSync(),
  );
  if (legacyAdded > 0) {
    writeJobLegacyArchive(legacyArchive);
    console.log(`Retired ${legacyAdded} job slug(s) into legacy archive for old links`);
  }

  // Sort newest first
  allJobs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Write cache
  fs.mkdirSync(path.dirname(cachePath), { recursive: true });
  fs.writeFileSync(cachePath, `${JSON.stringify(allJobs, null, 2)}\n`);
  writeJobDateHistory(dateHistory);

  // Keep only employer-provided descriptions for jobs that are still
  // published. Composite source keys avoid the old cross-company ID clashes.
  const nextDescriptions: Record<string, string> = {};
  for (const job of allJobs) {
    const key = getJobContentKey(job);
    const content = refreshedDescriptions.get(key)
      || getExistingDescription(job);
    if (isUsableDescription(content)) nextDescriptions[key] = content;
  }
  writeJobDescriptionStore({
    descriptions: nextDescriptions,
    aliases: {
      ...existingDescriptionAliases,
      ...buildJobDescriptionAliases(allJobs, nextDescriptions),
    },
  });

  console.log(`\n✅ Cache updated: ${allJobs.length} jobs written to content/jobs-cache.json`);
  console.log(`🏢 ${new Set(allJobs.map((job) => job.company)).size} companies; ${nextDescriptions ? Object.keys(nextDescriptions).length : 0} verified descriptions`);
  console.log(`📅 Date range: ${allJobs[allJobs.length - 1]?.date || 'N/A'} to ${allJobs[0]?.date || 'N/A'}`);
}

refreshJobsCache()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Fatal error:', err);
    process.exit(1);
  });
