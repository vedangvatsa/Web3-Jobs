/**
 * Optional liveness check for CBDC primary source URLs (does not gate CI).
 *
 *   npx tsx scripts/audit-cbdc-source-urls.ts [--limit=N] [--slug=foo]
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import { firstCbdcHttpsUrl } from '../src/lib/cbdc-source';
import { grantFetchUserAgent } from './lib/grant-page-extract';

const CATALOG_PATH = path.join(process.cwd(), 'content/cbdc-catalog.json');
const args = process.argv.slice(2);
const limitArg = args.find((a) => a.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.split('=')[1]) : undefined;
const slugArg = args.find((a) => a.startsWith('--slug='));
const onlySlug = slugArg ? slugArg.split('=')[1]?.toLowerCase().trim() : undefined;

const LOGIN_WALL =
  /access denied|just a moment|verify (?:that )?you are human|enable javascript|checking your browser|attention required|sign in to continue|log in to continue/i;

type RowResult = {
  slug: string;
  url: string;
  ok: boolean;
  status?: number;
  finalUrl?: string;
  note?: string;
};

async function checkUrl(slug: string, url: string): Promise<RowResult> {
  const base: RowResult = { slug, url, ok: false };
  try {
    let res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      headers: { 'user-agent': grantFetchUserAgent() },
      signal: AbortSignal.timeout(25_000),
    });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        headers: { 'user-agent': grantFetchUserAgent(), accept: 'text/html,application/pdf' },
        signal: AbortSignal.timeout(35_000),
      });
    }
    base.status = res.status;
    base.finalUrl = res.url;
    if (res.status >= 400) {
      base.note = `HTTP ${res.status}`;
      return base;
    }
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('text/html')) {
      const snippet = (await res.text()).slice(0, 4000);
      if (LOGIN_WALL.test(snippet)) {
        base.note = 'possible login or bot wall (manual check)';
        base.ok = true;
        return base;
      }
    }
    base.ok = true;
    return base;
  } catch (err) {
    base.note = err instanceof Error ? err.message : 'fetch failed';
    return base;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8')) as CbdcProfile[];
  let rows = catalog
    .map((row) => ({
      slug: row.slug,
      url: firstCbdcHttpsUrl(row.announcementLink, row.whitepaperLink),
    }))
    .filter((r): r is { slug: string; url: string } => Boolean(r.url));

  if (onlySlug) rows = rows.filter((r) => r.slug === onlySlug);
  if (limit && limit > 0) rows = rows.slice(0, limit);

  const results: RowResult[] = [];
  for (const row of rows) {
    results.push(await checkUrl(row.slug, row.url));
    await sleep(400);
  }

  const broken = results.filter((r) => !r.ok);
  const warned = results.filter((r) => r.ok && r.note);

  console.log(`Checked ${results.length} CBDC source URL(s). Broken: ${broken.length}. Warnings: ${warned.length}.`);
  for (const r of broken) {
    console.log(`FAIL  ${r.slug}  ${r.status ?? '?'}  ${r.note ?? ''}  ${r.url}`);
  }
  for (const r of warned) {
    console.log(`WARN  ${r.slug}  ${r.note}  ${r.url}`);
  }

  if (broken.length > 0) process.exitCode = 1;
}

main();