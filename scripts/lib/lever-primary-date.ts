import { load } from 'cheerio';
import { normalizeSourcePostingDate } from '../../src/lib/job-source-date';
import { postings } from './country-local-feeds';

const UA = 'Mozilla/5.0 (compatible; HashtagWeb3/1.0)';

/** Prefer JobPosting.datePosted from the public Lever hosted page over board API createdAt. */
export async function leverPrimaryDatePosted(hostedUrl: string): Promise<string> {
  const res = await fetch(hostedUrl, {
    headers: { 'User-Agent': UA },
    redirect: 'follow',
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) return '';
  const html = await res.text();
  const rows = postings(html);
  const posting = rows.find((r) => r.datePosted) || rows[0];
  return normalizeSourcePostingDate(posting?.datePosted);
}