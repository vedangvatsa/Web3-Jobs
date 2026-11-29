import fs from 'fs';
import path from 'path';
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
const GEM_GRAPHQL_ENDPOINT = 'https://jobs.gem.com/api/public/graphql';
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

interface GemJobPostingListItem {
  id: string;
  extId: string;
  title: string;
  locations?: Array<{
    name?: string;
    city?: string;
    isoCountry?: string;
    isRemote?: boolean;
  }>;
  job?: {
    department?: {
      name?: string;
    };
    locationType?: string;
    employmentType?: string;
  };
}

async function fetchGemList(boardId: string): Promise<GemJobPostingListItem[]> {
  const query = `query JobBoardList($boardId: String!) {
    oatsExternalJobPostings(boardId: $boardId) {
      jobPostings {
        id
        extId
        title
        locations {
          id
          name
          city
          isoCountry
          isRemote
          extId
        }
        job {
          id
          department {
            id
            name
            extId
          }
          locationType
          employmentType
        }
      }
    }
  }`;

  const res = await fetch(GEM_GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': USER_AGENT,
    },
    body: JSON.stringify({ query, variables: { boardId } }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  const data = await res.json();
  return data.data?.oatsExternalJobPostings?.jobPostings || [];
}

async function fetchGemPostingDetail(boardId: string, extId: string): Promise<{
  title?: string;
  descriptionHtml?: string;
  firstPublishedTsSec?: number;
} | null> {
  const query = `query ExternalJobPosting($boardId: String!, $extId: String!) {
    oatsExternalJobPosting(boardId: $boardId, extId: $extId) {
      id
      title
      descriptionHtml
      extId
      firstPublishedTsSec
    }
  }`;

  try {
    const res = await fetch(GEM_GRAPHQL_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT,
      },
      body: JSON.stringify({ query, variables: { boardId, extId } }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) return null;
    const data = await res.json();
    return data.data?.oatsExternalJobPosting || null;
  } catch {
    return null;
  }
}

async function main() {
  const boardId = 'agora';
  console.log(`[Agora Gem] Scanning job board: https://jobs.gem.com/${boardId}`);
  const postings = await fetchGemList(boardId);
  console.log(`[Agora Gem] Found ${postings.length} job postings in list.`);

  const cachePath = path.join(process.cwd(), 'content/jobs-cache.json');
  let cacheData: any[] = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, 'utf8')) : [];
  const store = readJobDescriptionStore();

  let addedCount = 0;
  let excludedCount = 0;

  for (const p of postings) {
    const title = p.title?.trim();
    const link = `https://jobs.gem.com/${boardId}/${p.extId}`;
    if (!title || !isConcreteJobOpening(title, link)) continue;

    const detail = await fetchGemPostingDetail(boardId, p.extId);

    let jobDate = TODAY;
    if (detail?.firstPublishedTsSec) {
      try {
        const d = new Date(detail.firstPublishedTsSec * 1000);
        if (!isNaN(d.getTime())) {
          jobDate = d.toISOString().slice(0, 10);
        }
      } catch {
        jobDate = TODAY;
      }
    }

    const locObj = p.locations?.[0];
    const isRemote = locObj?.isRemote || p.job?.locationType === 'REMOTE';
    const city = locObj?.city || locObj?.name || '';
    const country = locObj?.isoCountry || '';
    const locationStr = isRemote
      ? [city, country].filter(Boolean).join(', ') ? `${[city, country].filter(Boolean).join(', ')} (Remote)` : 'Remote'
      : [city, country].filter(Boolean).join(', ') || 'Remote';

    const roleWord = getOneWordRole(title);
    const shortId = (p.extId.replace(/[^a-zA-Z0-9]/g, '').slice(-6) || 'job').toLowerCase();
    const slug = `${roleWord}-${shortId}`;

    const candidateJob = {
      id: `agora-${p.extId}`,
      title,
      company: 'Agora',
      location: locationStr,
      type: p.job?.employmentType === 'FULL_TIME' ? 'Full-time' : 'Full-time',
      date: jobDate,
      source: 'Gem: Agora',
      link,
      applyUrl: link,
      department: p.job?.department?.name || 'Engineering',
      skills: ['Stablecoins', 'AUSD', 'Web3', 'Payments', 'Crypto Infrastructure', 'Fintech'],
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
      if (detail?.descriptionHtml) {
        const cleanDesc = sanitizeJobDescriptionHtml(detail.descriptionHtml, 'Agora');
        if (cleanDesc) {
          const contentKey = getJobContentKey(candidateJob);
          store.descriptions[contentKey] = cleanDesc;
        }
      }
      addedCount++;
      console.log(`[Agora Gem] Added fresh job: "${candidateJob.title}" (${candidateJob.date})`);
    }
  }

  console.log(`[Agora Gem] Processed ${postings.length} jobs: ${addedCount} added, ${excludedCount} excluded as aged/expired.`);

  if (addedCount > 0) {
    fs.writeFileSync(cachePath, JSON.stringify(cacheData, null, 2), 'utf8');
    store.aliases = buildJobDescriptionAliases(cacheData, store.descriptions);
    writeJobDescriptionStore(store);
    console.log(`[Agora Gem] Updated cache and description shards.`);
  }
}

main().catch((err) => {
  console.error('[Agora Gem] Fatal error:', err);
  process.exit(1);
});
