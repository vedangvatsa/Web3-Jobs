import { getAtsBoardFromUrl } from '../../src/lib/ats-board-identity';
import rejected from '../../content/rejected-ats-boards.json';

export type AtsProvider = 'greenhouse' | 'lever' | 'ashby';

export type ProbedAtsBoard = {
  provider: AtsProvider;
  board: string;
  jobCount: number;
  boardUrl: string;
  ingestUrl: string;
  discoveredVia: 'careers-html' | 'slug-probe';
  slugTried?: string;
};

export function ingestUrl(provider: AtsProvider, board: string): { boardUrl: string; ingestUrl: string } {
  const enc = encodeURIComponent(board);
  if (provider === 'greenhouse') {
    return {
      boardUrl: `https://boards.greenhouse.io/${enc}`,
      ingestUrl: `https://boards-api.greenhouse.io/v1/boards/${enc}/jobs?content=true`,
    };
  }
  if (provider === 'lever') {
    return {
      boardUrl: `https://jobs.lever.co/${enc}`,
      ingestUrl: `https://api.lever.co/v0/postings/${enc}?mode=json`,
    };
  }
  return {
    boardUrl: `https://jobs.ashbyhq.com/${enc}`,
    ingestUrl: `https://api.ashbyhq.com/posting-api/job-board/${enc}`,
  };
}

export async function greenhouseJobCount(board: string): Promise<number | null> {
  try {
    const res = await fetch(
      `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs?content=false`,
      { signal: AbortSignal.timeout(15_000), headers: { 'user-agent': 'HashtagWeb3-EmployerImport/1.0 (+https://hashtagweb3.com)' } },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { jobs?: unknown[] };
    return data.jobs?.length ?? 0;
  } catch {
    return null;
  }
}

export async function leverJobCount(board: string): Promise<number | null> {
  try {
    const res = await fetch(`https://api.lever.co/v0/postings/${encodeURIComponent(board)}?mode=json`, {
      signal: AbortSignal.timeout(15_000),
      headers: { 'user-agent': 'HashtagWeb3-EmployerImport/1.0 (+https://hashtagweb3.com)' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? data.length : null;
  } catch {
    return null;
  }
}

export async function ashbyJobCount(board: string): Promise<number | null> {
  try {
    const res = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}`, {
      signal: AbortSignal.timeout(15_000),
      headers: { 'user-agent': 'HashtagWeb3-EmployerImport/1.0 (+https://hashtagweb3.com)' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { jobs?: unknown[] };
    return data.jobs?.length ?? 0;
  } catch {
    return null;
  }
}

export async function liveJobCount(provider: AtsProvider, board: string): Promise<number | null> {
  if (provider === 'greenhouse') return greenhouseJobCount(board);
  if (provider === 'lever') return leverJobCount(board);
  return ashbyJobCount(board);
}

const SUPPORTED = new Set<AtsProvider>(['greenhouse', 'lever', 'ashby']);

export function discoverAtsBoardsFromHtml(html: string): Array<{ provider: AtsProvider; board: string }> {
  const found = new Map<string, { provider: AtsProvider; board: string }>();
  const urlRe = /https?:\/\/[^\s"'<>]+/gi;
  for (const raw of html.match(urlRe) || []) {
    const cleaned = raw.replace(/[),.]+$/g, '');
    const board = getAtsBoardFromUrl(cleaned);
    if (!board || !SUPPORTED.has(board.provider as AtsProvider)) continue;
    const key = `${board.provider}:${board.board}`.toLowerCase();
    if (!found.has(key)) found.set(key, { provider: board.provider as AtsProvider, board: board.board });
  }
  return [...found.values()];
}

export function slugProbeVariants(slug: string): string[] {
  const base = slug.toLowerCase();
  const out = new Set<string>([base]);
  const stripped = base.replace(
    /-(labs|lab|foundation|network|protocol|dao|group|inc|hq|xyz|fi|capital|ventures|technology|technologies|digital|finance|trading|opco)$/,
    '',
  );
  if (stripped && stripped !== base) out.add(stripped);
  const parts = base.split('-').filter(Boolean);
  if (parts.length >= 2) out.add(parts.slice(0, 2).join('-'));
  if (parts.length >= 1 && parts[0].length >= 3) out.add(parts[0]);
  out.add(base.replace(/-/g, ''));
  return [...out];
}

export function slugProbePlausible(employerSlug: string, tried: string): boolean {
  if (tried.length >= employerSlug.replace(/-/g, '').length - 1) return true;
  if (employerSlug.includes(tried) && tried.length >= 5) return true;
  if (tried.includes(employerSlug.replace(/-/g, ''))) return true;
  if (tried.length < 5 && !employerSlug.startsWith(tried)) return false;
  if (tried.length < 4) return false;
  return employerSlug.startsWith(tried) || employerSlug.includes(`-${tried}`);
}

export async function probeEmployerAts(
  employerSlug: string,
  configuredKeys: Set<string>,
  minJobs: number,
): Promise<ProbedAtsBoard | null> {
  const rejectedKeys = new Set(Object.keys(rejected).map((k) => k.toLowerCase()));

  for (const candidate of slugProbeVariants(employerSlug)) {
    for (const provider of ['greenhouse', 'lever', 'ashby'] as const) {
      const key = `${provider}:${candidate}`.toLowerCase();
      if (rejectedKeys.has(key) || configuredKeys.has(key)) continue;
      if (!slugProbePlausible(employerSlug, candidate)) continue;
      const count = await liveJobCount(provider, candidate);
      if (count == null || count < minJobs) continue;
      const urls = ingestUrl(provider, candidate);
      return {
        provider,
        board: candidate,
        jobCount: count,
        discoveredVia: 'slug-probe',
        slugTried: candidate,
        ...urls,
      };
    }
  }
  return null;
}

export async function greenhouseBoardTitle(board: string): Promise<string | null> {
  try {
    const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}`, {
      signal: AbortSignal.timeout(12_000),
      headers: { 'user-agent': 'HashtagWeb3-EmployerImport/1.0 (+https://hashtagweb3.com)' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { name?: string };
    return data.name?.trim() || null;
  } catch {
    return null;
  }
}

export async function verifyDiscoveredBoard(
  provider: AtsProvider,
  board: string,
  configuredKeys: Set<string>,
  minJobs: number,
): Promise<ProbedAtsBoard | null> {
  const key = `${provider}:${board}`.toLowerCase();
  if (configuredKeys.has(key) || key in rejected) return null;
  const count = await liveJobCount(provider, board);
  if (count == null || count < minJobs) return null;
  return { provider, board, jobCount: count, discoveredVia: 'careers-html', ...ingestUrl(provider, board) };
}