/**
 * Backfill thin CBDC overviews from official announcement URLs (via readable markdown).
 *
 *   npx tsx scripts/enrich-cbdc-catalog.ts [--apply] [--refresh] [--limit=N] [--concurrency=4]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { CbdcProfile } from '../src/types';
import {
  isGenericCbdcCurrencyName,
  isPollutedCbdcOverview,
  isBelowMinimumCbdcOverview,
  isThinCbdcOverview,
  synthesizeCatalogGoals,
} from '../src/lib/cbdc-display';
import {
  formatCbdcOverviewMarkdown,
  isCbdcTemplateBoilerplate,
  stripTemplateSectionsFromGoals,
} from '../src/lib/cbdc-overview-format';
import {
  extractGrantPageMarkdown,
  grantFetchUserAgent,
} from './lib/grant-page-extract';

const CATALOG_PATH = path.join(process.cwd(), 'content', 'cbdc-catalog.json');
const CACHE_DIR = path.join(process.cwd(), '.cache', 'cbdc-announcements');
const TRACKER_FALLBACK = 'https://cbdctracker.org';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const refresh = args.includes('--refresh');
const limitArg = args.find((a) => a.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.split('=')[1]) : undefined;
const slugArg = args.find((a) => a.startsWith('--slug='));
const onlySlug = slugArg ? slugArg.split('=')[1]?.toLowerCase().trim() : undefined;
const concurrencyArg = args.find((a) => a.startsWith('--concurrency='));
const concurrency = concurrencyArg
  ? Math.min(8, Math.max(1, Number(concurrencyArg.split('=')[1])))
  : 4;

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

function cachePath(url: string): string {
  return path.join(CACHE_DIR, `${sha256(url)}.md`);
}

async function fetchReadableMarkdown(url: string): Promise<string | null> {
  const cached = cachePath(url);
  if (!refresh && fs.existsSync(cached)) {
    return fs.readFileSync(cached, 'utf-8');
  }
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  try {
    const res = await fetch(`https://r.jina.ai/${url}`, {
      headers: { accept: 'text/plain', 'user-agent': grantFetchUserAgent() },
      redirect: 'follow',
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (text.length < 120) return null;
    fs.writeFileSync(cached, text);
    return text;
  } catch {
    return null;
  }
}

function extractMarkdownArticleBody(markdown: string): string | undefined {
  const lines = markdown.split('\n');
  const chunks: string[] = [];
  let capturing = false;

  for (const raw of lines) {
    let line = raw.replace(/\s+/g, ' ').trim();
    line = line.replace(/\[\d+\]/g, '');
  if (!line) continue;

    if (
      !capturing &&
      /\b(?:announced|issued|today announced|successfully issued)\b/i.test(line) &&
      line.length >= 80 &&
      !isPollutedCbdcOverview(line)
    ) {
      capturing = true;
    }
    if (!capturing) continue;
    if (isPollutedCbdcOverview(line)) {
      capturing = false;
      continue;
    }
    if (/^#{1,6}\s/.test(raw.trim())) continue;
    const isFootnotePara = /^\d+\s/.test(line) || /^\d+\s+[A-Z]/.test(raw.trim());
    if (capturing && chunks.length > 0 && !isFootnotePara && line.length < 120) continue;
    chunks.push(line.slice(0, 1400));
    if (chunks.length >= 5 || chunks.join(' ').split(/\s+/).length >= 110) break;
  }

  const text = chunks.join('\n\n').trim();
  return text.split(/\s+/).length >= 28 ? text : undefined;
}

function titleFromMarkdown(markdown: string): string | undefined {
  const match = markdown.match(/^Title:\s*(.+)$/m);
  if (!match) return undefined;
  const title = match[1].trim();
  if (title.length < 8 || title.length > 200) return undefined;
  return title;
}

function isUsefulCbdcParagraph(text: string): boolean {
  const t = text.trim();
  if (t.length < 50) return false;
  if (isPollutedCbdcOverview(t)) return false;
  if (/^(?:show menu|eServices|regulation|back to home)/i.test(t)) return false;
  if (/^\[.+\]\(https?:\/\//.test(t) && t.split(/\s+/).length < 20) return false;
  return t.split(/\s+/).length >= 12;
}

function composeOverview(extracted: NonNullable<ReturnType<typeof extractGrantPageMarkdown>['result']>): string {
  const chunks: string[] = [];
  const tryPush = (p: string | undefined) => {
    if (!p || !isUsefulCbdcParagraph(p)) return;
    if (chunks.includes(p)) return;
    chunks.push(p);
  };

  tryPush(extracted.leadParagraph);
  for (const section of extracted.sections) {
    for (const p of section.paragraphs) {
      tryPush(p);
      if (chunks.join(' ').split(/\s+/).length >= 280) break;
    }
    if (chunks.join(' ').split(/\s+/).length >= 280) break;
  }
  return chunks.join('\n\n').trim().slice(0, 2800);
}

function goalsContainTemplateBoilerplate(goals: string): boolean {
  const intro = stripTemplateSectionsFromGoals(goals);
  return intro
    .split(/\n\n+/)
    .some((p) => isCbdcTemplateBoilerplate(p));
}

function lacksResearchedIntro(cbdc: CbdcProfile): boolean {
  if (cbdc.goalsEnrichedOn) return false;
  const intro = stripTemplateSectionsFromGoals(cbdc.goals || '');
  const words = intro
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 40 && !isPollutedCbdcOverview(p) && !isCbdcTemplateBoilerplate(p))
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return words < 80;
}

function needsEnrichment(cbdc: CbdcProfile): boolean {
  const goals = (cbdc.goals || '').trim();
  return (
    isGenericCbdcCurrencyName(cbdc.digitalCurrency) ||
    !goals ||
    isPollutedCbdcOverview(goals) ||
    isThinCbdcOverview(goals) ||
    isBelowMinimumCbdcOverview(goals) ||
    goalsContainTemplateBoilerplate(goals)
  );
}

function shortenDisplayNameFromTitle(title: string, country: string): string | undefined {
  let t = title.replace(/\s+/g, ' ').trim();
  const countryRe = new RegExp(`\\b${country.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  if (t.length > 100 && countryRe.test(t)) {
    const idx = t.toLowerCase().indexOf(country.toLowerCase());
    if (idx > 0) t = t.slice(idx);
  }
  if (t.length > 95) {
    const cut = t.slice(0, 92);
    const lastSpace = cut.lastIndexOf(' ');
    t = lastSpace > 40 ? `${cut.slice(0, lastSpace)}…` : `${cut}…`;
  }
  return t.length >= 8 ? t : undefined;
}

async function enrichOne(cbdc: CbdcProfile): Promise<CbdcProfile> {
  const url = (cbdc.announcementLink || '').trim();
  if (!url || url === TRACKER_FALLBACK || !/^https?:/i.test(url)) {
    return cbdc;
  }
  if (!needsEnrichment(cbdc) && !lacksResearchedIntro(cbdc) && !isPollutedCbdcOverview(cbdc.goals || '')) {
    return cbdc;
  }

  if (isPollutedCbdcOverview(cbdc.goals || '') && fs.existsSync(cachePath(url))) {
    fs.unlinkSync(cachePath(url));
  }

  const markdown = await fetchReadableMarkdown(url);
  if (!markdown) return cbdc;

  const title = titleFromMarkdown(markdown);
  let overview = extractMarkdownArticleBody(markdown) || '';

  if (isThinCbdcOverview(overview) || isPollutedCbdcOverview(overview)) {
    const extracted = extractGrantPageMarkdown(markdown, cbdc.digitalCurrency);
    if (extracted.result) {
      overview = composeOverview(extracted.result);
    }
  }

  if (isThinCbdcOverview(overview) || isPollutedCbdcOverview(overview)) return cbdc;

  const today = new Date().toISOString().split('T')[0];
  const displayName =
    (isGenericCbdcCurrencyName(cbdc.digitalCurrency) ||
      /^singapore cbdc$/i.test(cbdc.digitalCurrency.trim())) &&
    title
      ? title.includes('Wholesale Central Bank Digital Currency')
        ? 'Singapore Wholesale CBDC'
        : shortenDisplayNameFromTitle(title, cbdc.country)
      : undefined;

  const replaceGoals =
    !cbdc.goals?.trim() ||
    isPollutedCbdcOverview(cbdc.goals) ||
    isThinCbdcOverview(cbdc.goals) ||
    lacksResearchedIntro(cbdc) ||
    goalsContainTemplateBoilerplate(cbdc.goals || '');

  return {
    ...cbdc,
    goals: replaceGoals && overview ? overview : cbdc.goals,
    digitalCurrency: displayName || cbdc.digitalCurrency,
    goalsEnrichedOn: today,
  };
}

async function runPool<T, R>(items: T[], worker: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  let index = 0;
  async function next(): Promise<void> {
    const i = index++;
    if (i >= items.length) return;
    out[i] = await worker(items[i]);
    await next();
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
  return out;
}

async function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8')) as CbdcProfile[];

  let targets = catalog.filter(
    (c) =>
      needsEnrichment(c) ||
      isPollutedCbdcOverview(c.goals || '') ||
      lacksResearchedIntro(c)
  );
  if (onlySlug) {
    targets = catalog.filter((c) => c.slug === onlySlug);
  }
  const work = typeof limit === 'number' ? targets.slice(0, limit) : targets;

  console.log(
    `CBDC enrichment: ${work.length}/${targets.length} thin profiles (apply=${apply}, concurrency=${concurrency})`
  );

  const byId = new Map(catalog.map((c) => [c.id, c]));
  let updated = 0;

  const results = await runPool(work, async (row) => {
    const next = await enrichOne(row);
    if (next.goals !== row.goals || next.digitalCurrency !== row.digitalCurrency) {
      updated++;
      byId.set(next.id, next);
      console.log(`  ✓ ${next.slug}`);
    }
    return next;
  });

  void results;

  if (apply) {
    const merged = catalog.map((c) => {
      const row = byId.get(c.id) || c;
      const intro = stripTemplateSectionsFromGoals(row.goals || '');
      const needsSynth =
        needsEnrichment(row) ||
        isPollutedCbdcOverview(row.goals || '') ||
        isBelowMinimumCbdcOverview(row.goals) ||
        goalsContainTemplateBoilerplate(row.goals || '') ||
        lacksResearchedIntro(row);
      const base = needsSynth && !intro ? synthesizeCatalogGoals(row) : intro;
      const synthesized = formatCbdcOverviewMarkdown({ ...row, goals: base });
      return {
        ...row,
        goals: synthesized,
        goalsEnrichedOn: isPollutedCbdcOverview(row.goals || '') ? undefined : row.goalsEnrichedOn,
      };
    });
    fs.writeFileSync(CATALOG_PATH, JSON.stringify(merged, null, 2));
    console.log(`Wrote catalog (${updated} URL-enriched rows) to ${CATALOG_PATH}`);
  } else {
    console.log(`Dry run complete (${updated} would update). Re-run with --apply to write.`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});