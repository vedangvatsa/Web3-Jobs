import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';
import { isConcreteJobOpening } from '../src/lib/job-filters';
import { jobAgeExclusionReason } from '../src/lib/job-age-policy.mjs';
import { getOneWordRole, getJobContentKey } from '../src/lib/job-slugs';
import { sanitizeJobDescriptionHtml } from '../src/lib/sanitize-html';
import {
  readJobDescriptionStore,
  writeJobDescriptionStore,
  buildJobDescriptionAliases,
} from './lib/job-description-store';

const TODAY = new Date().toISOString().slice(0, 10);
const JOIN_URL = 'https://join.com/companies/taurusgroup';
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

interface JoinJobItem {
  id: number;
  idParam: string;
  title: string;
  createdAt: string;
  workplaceType?: string;
  city?: {
    cityName?: string;
    countryName?: string;
  };
  category?: {
    name?: string;
  };
  employmentType?: {
    name?: string;
  };
}

async function fetchJoinJobs(): Promise<JoinJobItem[]> {
  const res = await fetch(JOIN_URL, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  const html = await res.text();
  const $ = cheerio.load(html);
  const nextDataRaw = $('#__NEXT_DATA__').html();
  if (!nextDataRaw) throw new Error('__NEXT_DATA__ not found on Join.com page');
  const nextData = JSON.parse(nextDataRaw);
  return nextData.props?.pageProps?.pageData?.jobs?.items || [];
}

async function main() {
  console.log(`[Taurus Join.com] Scanning company board: ${JOIN_URL}`);
  const items = await fetchJoinJobs();
  console.log(`[Taurus Join.com] Found ${items.length} job items.`);

  const cachePath = path.join(process.cwd(), 'content/jobs-cache.json');
  let cacheData: any[] = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, 'utf8')) : [];
  const store = readJobDescriptionStore();

  let addedCount = 0;
  let excludedCount = 0;

  for (const item of items) {
    const title = item.title?.trim();
    const link = `https://join.com/companies/taurusgroup/jobs/${item.idParam || item.id}`;
    if (!title || !isConcreteJobOpening(title, link)) continue;

    let jobDate = TODAY;
    if (item.createdAt) {
      try {
        const d = new Date(item.createdAt);
        if (!isNaN(d.getTime())) {
          jobDate = d.toISOString().slice(0, 10);
        }
      } catch {
        jobDate = TODAY;
      }
    }

    const city = item.city?.cityName || '';
    const country = item.city?.countryName || '';
    const isRemote = item.workplaceType === 'REMOTE';
    const locationStr = isRemote
      ? [city, country].filter(Boolean).join(', ') ? `${[city, country].filter(Boolean).join(', ')} (Remote)` : 'Remote'
      : [city, country].filter(Boolean).join(', ') || 'Remote';

    const roleWord = getOneWordRole(title);
    const shortId = String(item.id).slice(-5) || 'job';
    const slug = `${roleWord}-${shortId}`;

    const candidateJob = {
      id: `taurus-${item.id}`,
      title,
      company: 'Taurus',
      location: locationStr,
      type: item.employmentType?.name || 'Full-time',
      date: jobDate,
      source: 'Join.com: Taurus',
      link,
      applyUrl: link,
      department: item.category?.name || 'Engineering',
      skills: ['Tokenization', 'Custody', 'Web3', 'Digital Assets', 'Banking Infrastructure'],
      slug,
    };

    const exclusion = jobAgeExclusionReason(candidateJob, Date.now());
    if (exclusion) {
      excludedCount++;
      continue;
    }

    const exists = cacheData.some(
      (existing: any) => existing.id === candidateJob.id || existing.link === candidateJob.link
    );

    if (!exists) {
      cacheData.unshift(candidateJob);
      addedCount++;
      console.log(`[Taurus Join.com] Added fresh job: "${candidateJob.title}" (${candidateJob.date})`);
    }
  }

  console.log(`[Taurus Join.com] Processed ${items.length} jobs: ${addedCount} added, ${excludedCount} excluded as aged/expired.`);

  if (addedCount > 0) {
    fs.writeFileSync(cachePath, JSON.stringify(cacheData, null, 2), 'utf8');
    store.aliases = buildJobDescriptionAliases(cacheData, store.descriptions);
    writeJobDescriptionStore(store);
    console.log(`[Taurus Join.com] Updated cache and description shards.`);
  }
}

main().catch((err) => {
  console.error('[Taurus Join.com] Fatal error:', err);
  process.exit(1);
});
