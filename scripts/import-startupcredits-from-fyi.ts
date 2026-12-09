/**
 * Import missing startupcredits.fyi deals into grants.json (stubs), wire legacy slugs, then enrich separately.
 *
 * Usage:
 *   npx tsx scripts/import-startupcredits-from-fyi.ts [--apply] [--limit=30] [--slug=fyi-deal-slug]
 *   npx tsx scripts/verify-grant-liveness.ts --apply
 *   npx tsx scripts/enrich-grants-from-sources.ts --apply --refresh
 *   npx tsx scripts/generate-slug-types.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { GrantProgram } from '../src/types';
import { oneWordGrantSlug } from './shorten-grant-canonical-slugs';
import { grantFetchUserAgent } from './lib/grant-page-extract';
import { loadReservedRootSlugsSync } from '../src/lib/reserved-root-slugs';
import { isFyiScrapeMetaLine, sanitizeFyiUserFacingText } from './lib/fyi-grant-rebuild';

const GRANTS_PATH = path.join(process.cwd(), 'content', 'grants', 'grants.json');
const LEGACY_PATH = path.join(process.cwd(), 'content', 'grants', 'legacy-slugs.json');
const REPORT_PATH = path.join(process.cwd(), '.cache', 'startupcredits-coverage-report.json');
const FYI_CACHE = path.join(process.cwd(), '.cache', 'fyi-deals');

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const limitArg = args.find((a) => a.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.split('=')[1]) : 30;
const onlySlug = args.find((a) => a.startsWith('--slug='))?.split('=').slice(1).join('=');

const CATEGORY_MAP: Record<string, string> = {
  cloud: 'Cloud & AI Credits',
  'developer tools': 'Developer Infra & Tooling',
  'developer infrastructure': 'Developer Infra & Tooling',
  ai: 'AI & Open Source',
  'banking & finance': 'Startup Ecosystem',
  finance: 'Startup Ecosystem',
  security: 'DevTools & Security',
  productivity: 'Global Tech & Open Source',
  analytics: 'Developer Infra & Tooling',
  marketing: 'Startup Ecosystem',
};

type FyiMissing = { slug: string; title: string; fyiUrl: string };

function domainFromUrl(url: string): string | undefined {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
}

function uniqueGrantId(base: string, taken: Set<string>): string {
  const normalized = base.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 48);
  let id = oneWordGrantSlug(normalized);
  if (!taken.has(id)) return id;
  for (let n = 2; n < 50; n++) {
    const suffix = String(n);
    const trimmed = id.slice(0, Math.max(2, 12 - suffix.length));
    const candidate = `${trimmed}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  throw new Error(`Could not allocate id for ${base}`);
}

async function fetchDealMarkdown(fyiSlug: string): Promise<string> {
  fs.mkdirSync(FYI_CACHE, { recursive: true });
  const cached = path.join(FYI_CACHE, `${fyiSlug}.md`);
  if (fs.existsSync(cached)) {
    const age = Date.now() - fs.statSync(cached).mtimeMs;
    if (age < 1000 * 60 * 60 * 24 * 7) return fs.readFileSync(cached, 'utf-8');
  }
  const url = `https://startupcredits.fyi/deals/${fyiSlug}/`;
  const delays = [0, 3000, 8000];
  let lastStatus = 0;
  for (const waitMs of delays) {
    if (waitMs) await new Promise((r) => setTimeout(r, waitMs));
    const res = await fetch(`https://r.jina.ai/${url}`, {
      headers: { 'user-agent': grantFetchUserAgent(), accept: 'text/plain' },
      signal: AbortSignal.timeout(60_000),
    });
    lastStatus = res.status;
    if (res.ok) {
      const md = await res.text();
      fs.writeFileSync(cached, md);
      return md;
    }
    if (res.status !== 429 && res.status !== 503) {
      break;
    }
  }
  throw new Error(`FYI fetch failed ${fyiSlug}: HTTP ${lastStatus}`);
}

function parseDealMarkdown(md: string, fyiSlug: string): {
  name: string;
  provider: string;
  applyUrl: string;
  description: string;
  amount: string;
  category: string;
  type: string;
} {
  const heading = md.match(/^##\s+(.+)$/m)?.[1]?.trim();
  const applyMatch = md.match(/\[Apply on[^\]]*\]\((https?:\/\/[^)]+)\)/i);
  let applyUrl = applyMatch?.[1]?.trim() ?? '';
  if (!applyUrl) {
    const src = md.match(/## Sources[\s\S]*?\[[^\]]+\]\((https?:\/\/[^)]+)\)/i);
    applyUrl = src?.[1]?.trim() ?? '';
  }
  if (!applyUrl) throw new Error(`No apply URL for ${fyiSlug}`);

  const amountLine =
    md.match(/^Up to \$[\d,.]+[^\n]*/im)?.[0]?.trim() ||
    md
      .split('\n')
      .map((l) => l.trim())
      .find((l) => /^\$[\d,.]+[KMB]$/i.test(l)) ||
    'See official program page';
  const blurbLine =
    md
      .split('\n')
      .map((l) => l.trim())
      .find(
        (l) =>
          (l.startsWith('Up to ') || l.length > 40) &&
          !l.startsWith('#') &&
          !l.startsWith('[') &&
          !isFyiScrapeMetaLine(l) &&
          !/startupcredits\.fyi/i.test(l),
      ) || amountLine;
  const blurb = sanitizeFyiUserFacingText(blurbLine.replace(/\s+/g, ' ').slice(0, 500));

  const catLine = md.match(/^Category\s+(.+)$/m)?.[1]?.trim().toLowerCase() ?? '';
  const category = CATEGORY_MAP[catLine] ?? 'Cloud & AI Credits';

  const typeLine = md.match(/^Type\s+(.+)$/m)?.[1]?.trim() ?? 'Credit / Perk';
  const type = /fee waiver/i.test(typeLine) ? 'Fee waiver' : /discount/i.test(typeLine) ? 'Discount' : 'Credit / Perk';

  const name = heading || fyiSlug;
  const providerGuess = name.split(/\s+/)[0] ?? name;

  return {
    name,
    provider: providerGuess,
    applyUrl,
    description: blurb || name,
    amount: sanitizeFyiUserFacingText(amountLine.slice(0, 120)) || 'See official program page',
    category,
    type,
  };
}

function fyiPriorityOrder(): string[] {
  const mdPath = path.join(process.cwd(), '.cache', 'startupcredits-fyi.md');
  if (!fs.existsSync(mdPath)) return [];
  const md = fs.readFileSync(mdPath, 'utf-8');
  const order: string[] = [];
  const re = /https:\/\/startupcredits\.fyi\/deals\/([a-z0-9-]+)\/?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) !== null) {
    const slug = m[1];
    if (!order.includes(slug)) order.push(slug);
  }
  return order;
}

function loadMissing(): FyiMissing[] {
  if (!fs.existsSync(REPORT_PATH)) {
    throw new Error(`Run npm run audit:startupcredits first. Missing ${REPORT_PATH}`);
  }
  const report = JSON.parse(fs.readFileSync(REPORT_PATH, 'utf-8')) as { missing: FyiMissing[] };
  const bySlug = new Map((report.missing ?? []).map((m) => [m.slug, m]));
  let list: FyiMissing[];
  if (onlySlug) {
    const slugs = onlySlug
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    list = slugs.map((slug) => {
      const fromReport = bySlug.get(slug);
      if (fromReport) return fromReport;
      return {
        slug,
        title: slug,
        fyiUrl: `https://startupcredits.fyi/deals/${slug}/`,
      };
    });
  } else {
    const order = fyiPriorityOrder();
    list = order.filter((s) => bySlug.has(s)).map((s) => bySlug.get(s)!);
    const rest = [...bySlug.values()].filter((m) => !order.includes(m.slug));
    rest.sort((a, b) => a.slug.localeCompare(b.slug));
    list = [...list, ...rest];
  }
  return list.slice(0, limit);
}

async function main(): Promise<void> {
  const grants = JSON.parse(fs.readFileSync(GRANTS_PATH, 'utf-8')) as GrantProgram[];
  const legacy = JSON.parse(fs.readFileSync(LEGACY_PATH, 'utf-8')) as Record<string, string>;
  const taken = new Set(grants.map((g) => g.id));
  const reserved = loadReservedRootSlugsSync();
  const missing = loadMissing();

  const planned: Array<{ fyiSlug: string; id: string; grant: GrantProgram }> = [];
  const aliasOnly: Array<{ fyiSlug: string; grantId: string }> = [];
  const failures: Array<{ slug: string; error: string }> = [];

  const pool = 2;
  async function fetchParsed(row: FyiMissing) {
    const md = await fetchDealMarkdown(row.slug);
    return { row, parsed: parseDealMarkdown(md, row.slug) };
  }
  const chunks: FyiMissing[][] = [];
  for (let i = 0; i < missing.length; i += pool) chunks.push(missing.slice(i, i + pool));
  const fetched: Array<{ row: FyiMissing; parsed: ReturnType<typeof parseDealMarkdown> }> = [];
  for (const chunk of chunks) {
    const part = await Promise.all(
      chunk.map(async (row) => {
        try {
          return await fetchParsed(row);
        } catch (e) {
          failures.push({ slug: row.slug, error: e instanceof Error ? e.message : String(e) });
          return null;
        }
      }),
    );
    fetched.push(...part.filter((p): p is NonNullable<typeof p> => p !== null));
  }

  const urlToId = new Map(
    grants.map((g) => [g.url.replace(/\/$/, '').toLowerCase(), g.id] as const),
  );

  for (const { row, parsed } of fetched) {
    try {
      if (legacy[row.slug] && taken.has(legacy[row.slug])) continue;
      if (taken.has(row.slug)) continue;
      const urlKey = parsed.applyUrl.replace(/\/$/, '').toLowerCase();
      const existingId = urlToId.get(urlKey);
      if (existingId) {
        legacy[row.slug] = existingId;
        const shortAlt = row.slug.replace(/-for-startups$/, '-startups');
        if (shortAlt !== row.slug && !legacy[shortAlt]) legacy[shortAlt] = existingId;
        aliasOnly.push({ fyiSlug: row.slug, grantId: existingId });
        continue;
      }
      let id = uniqueGrantId(row.slug, taken);
      if (reserved.has(id) || reserved.has(row.slug)) {
        id = uniqueGrantId(`${row.slug}-grant`, taken);
      }
      taken.add(id);
      const domain = domainFromUrl(parsed.applyUrl);
      const grant: GrantProgram = {
        id,
        name: parsed.name,
        provider: parsed.provider,
        category: parsed.category,
        type: parsed.type,
        amount: parsed.amount,
        description: parsed.description,
        url: parsed.applyUrl,
        ecosystem: 'Global',
        tags: ['Startups', 'Credits'],
        deadline: 'Rolling',
        featured: false,
        domain,
        logo: domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=128` : undefined,
      };
      planned.push({ fyiSlug: row.slug, id, grant });
    } catch (e) {
      failures.push({ slug: row.slug, error: e instanceof Error ? e.message : String(e) });
    }
  }
  const order = fyiPriorityOrder();
  planned.sort((a, b) => order.indexOf(a.fyiSlug) - order.indexOf(b.fyiSlug));

  console.log(
    `Import plan: ${planned.length} new grants, ${aliasOnly.length} FYI aliases only, ${failures.length} failures (limit ${limit})`,
  );
  for (const a of aliasOnly) console.log(`  alias ${a.fyiSlug} -> /${a.grantId}`);
  for (const p of planned) {
    console.log(`  ${p.fyiSlug} -> /${p.id}  ${p.grant.url}`);
  }
  for (const f of failures.slice(0, 10)) {
    console.log(`  FAIL ${f.slug}: ${f.error}`);
  }

  if (!apply) {
    console.log('\nDry run. Pass --apply to write grants.json and legacy-slugs.json');
    return;
  }

  for (const p of planned) {
    grants.push(p.grant);
    legacy[p.fyiSlug] = p.id;
    const shortAlt = p.fyiSlug.replace(/-for-startups$/, '-startups');
    if (shortAlt !== p.fyiSlug && !legacy[shortAlt]) legacy[shortAlt] = p.id;
  }

  grants.sort((a, b) => a.id.localeCompare(b.id));
  fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(grants, null, 2)}\n`);
  const legacySorted = Object.fromEntries(Object.entries(legacy).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(LEGACY_PATH, `${JSON.stringify(legacySorted, null, 2)}\n`);
  console.log(`\nWrote ${planned.length} grants. Next:`);
  console.log('  npx tsx scripts/verify-grant-liveness.ts --apply');
  console.log('  npx tsx scripts/enrich-grants-from-sources.ts --apply --refresh');
  console.log('  npx tsx scripts/generate-slug-types.ts');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});