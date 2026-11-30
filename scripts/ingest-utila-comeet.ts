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
const COMEET_BOARD_URL = 'https://www.comeet.com/jobs/utila/D9.00F';
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

interface ComeetPosition {
  name: string;
  department?: string;
  location?: {
    name?: string;
    city?: string;
    country?: string;
    is_remote?: boolean;
  };
  url_active_page?: string;
  url_comeet_hosted_page?: string;
  employment_type?: string;
  experience_level?: string;
  uid: string;
  time_updated?: string;
  custom_fields?: {
    details?: Array<{
      name: string;
      value: string | null;
    }>;
  };
}

async function fetchComeetPositions(): Promise<ComeetPosition[]> {
  const res = await fetch(COMEET_BOARD_URL, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  const html = await res.text();

  const idx = html.indexOf('COMPANY_POSITIONS_DATA = ');
  if (idx === -1) throw new Error('COMPANY_POSITIONS_DATA not found in Comeet HTML');

  const endIdx = html.indexOf(';\n', idx);
  const jsonStr = html.slice(idx + 'COMPANY_POSITIONS_DATA = '.length, endIdx !== -1 ? endIdx : undefined).trim();
  const cleanJson = jsonStr.endsWith(';') ? jsonStr.slice(0, -1) : jsonStr;

  return JSON.parse(cleanJson);
}

async function main() {
  console.log(`[Utila Comeet] Scanning job board: ${COMEET_BOARD_URL}`);
  const positions = await fetchComeetPositions();
  console.log(`[Utila Comeet] Found ${positions.length} positions.`);

  const cachePath = path.join(process.cwd(), 'content/jobs-cache.json');
  let cacheData: any[] = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, 'utf8')) : [];
  const store = readJobDescriptionStore();

  let addedCount = 0;
  let excludedCount = 0;

  for (const pos of positions) {
    const title = pos.name?.trim();
    const link = pos.url_active_page || pos.url_comeet_hosted_page || `https://www.comeet.com/jobs/utila/D9.00F/${pos.uid}`;
    if (!title || !isConcreteJobOpening(title, link)) continue;

    let jobDate = TODAY;
    if (pos.time_updated) {
      try {
        const d = new Date(pos.time_updated);
        if (!isNaN(d.getTime())) {
          jobDate = d.toISOString().slice(0, 10);
        }
      } catch {
        jobDate = TODAY;
      }
    }

    const city = pos.location?.city || pos.location?.name || '';
    const country = pos.location?.country || '';
    const locationStr = pos.location?.is_remote
      ? [city, country].filter(Boolean).join(', ') ? `${[city, country].filter(Boolean).join(', ')} (Remote)` : 'Remote'
      : [city, country].filter(Boolean).join(', ') || 'Remote';

    const roleWord = getOneWordRole(title);
    const shortId = (pos.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6) || 'job').toLowerCase();
    const slug = `${roleWord}-${shortId}`;

    const candidateJob = {
      id: `utila-${pos.uid}`,
      title,
      company: 'Utila',
      location: locationStr,
      type: pos.employment_type || 'Full-time',
      date: jobDate,
      dateSource: 'Comeet.positions.datePosted',
      dateVerified: true,
      source: 'Comeet: Utila',
      link,
      applyUrl: link,
      department: pos.department || 'Engineering',
      skills: ['MPC', 'Web3', 'Custody', 'Crypto Infrastructure', 'Fintech', 'Digital Assets'],
      slug,
    };

    const exclusion = jobAgeExclusionReason(candidateJob, Date.now());
    if (exclusion) {
      excludedCount++;
      continue;
    }

    // Assemble description HTML from details
    let descHtml = '';
    if (pos.custom_fields?.details) {
      descHtml = pos.custom_fields.details
        .filter(d => d.value)
        .map(d => `<h3>${d.name}</h3><div>${d.value}</div>`)
        .join('\n');
    }

    const exists = cacheData.some(
      (existing: any) => existing.id === candidateJob.id || existing.link === candidateJob.link
    );

    if (!exists) {
      cacheData.unshift(candidateJob);
      if (descHtml) {
        const cleanDesc = sanitizeJobDescriptionHtml(descHtml, 'Utila');
        if (cleanDesc) {
          const contentKey = getJobContentKey(candidateJob);
          store.descriptions[contentKey] = cleanDesc;
        }
      }
      addedCount++;
      console.log(`[Utila Comeet] Added fresh job: "${candidateJob.title}" (${candidateJob.date})`);
    }
  }

  console.log(`[Utila Comeet] Processed ${positions.length} jobs: ${addedCount} added, ${excludedCount} excluded as aged/expired.`);

  if (addedCount > 0) {
    fs.writeFileSync(cachePath, JSON.stringify(cacheData, null, 2), 'utf8');
    store.aliases = buildJobDescriptionAliases(cacheData, store.descriptions);
    writeJobDescriptionStore(store);
    console.log(`[Utila Comeet] Updated cache and description shards.`);
  }
}

main().catch((err) => {
  console.error('[Utila Comeet] Fatal error:', err);
  process.exit(1);
});
