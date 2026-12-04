/**
 * Compare startupcredits.fyi deal listings to hashtagweb3 grants.json.
 *
 * Usage:
 *   npx tsx scripts/audit-startupcredits-coverage.ts
 *   npx tsx scripts/audit-startupcredits-coverage.ts --input=.cache/startupcredits-fyi.md
 *   npx tsx scripts/audit-startupcredits-coverage.ts --json
 *   npx tsx scripts/audit-startupcredits-coverage.ts --csv-top=30
 *
 * Fetches the public index via Jina Reader unless --input is set.
 */
import fs from 'node:fs';
import path from 'node:path';

const GRANTS_PATH = path.join(process.cwd(), 'content', 'grants', 'grants.json');
const LEGACY_PATH = path.join(process.cwd(), 'content', 'grants', 'legacy-slugs.json');
const REMOVED_PATH = path.join(process.cwd(), 'content', 'grants', 'removed-grants.json');
const DEFAULT_CACHE = path.join(process.cwd(), '.cache', 'startupcredits-fyi.md');
const REPORT_PATH = path.join(process.cwd(), '.cache', 'startupcredits-coverage-report.json');

const FYI_INDEX = 'https://r.jina.ai/https://startupcredits.fyi/';

const args = process.argv.slice(2);
const inputArg = args.find((a) => a.startsWith('--input='));
const inputFile = inputArg?.split('=').slice(1).join('=');
const jsonOut = args.includes('--json');
const csvTopArg = args.find((a) => a.startsWith('--csv-top='));
const csvTop = csvTopArg ? Math.min(100, Math.max(1, Number(csvTopArg.split('=')[1]))) : 0;
const TOP_CSV_PATH = path.join(process.cwd(), '.cache', 'startupcredits-import-top30.csv');

type FyiDeal = {
  slug: string;
  title: string;
  fyiUrl: string;
};

type GrantRow = { id: string; name: string; provider: string; url: string; category: string };

type MatchKind = 'grant-id' | 'legacy-slug' | 'legacy-fuzzy' | 'removed';

type CoverageRow = FyiDeal & {
  covered: boolean;
  matchKind?: MatchKind;
  grantId?: string;
  grantUrl?: string;
};

function normalizeSlug(s: string): string {
  return s.toLowerCase().trim().replace(/_/g, '-');
}

function slugTokens(slug: string): Set<string> {
  const stop = new Set(['for', 'the', 'and', 'with']);
  return new Set(
    slug
      .split('-')
      .map((t) => t.trim())
      .filter((t) => t.length > 2 && !stop.has(t)),
  );
}

function slugJaccard(a: string, b: string): number {
  const A = slugTokens(a);
  const B = slugTokens(b);
  const inter = [...A].filter((x) => B.has(x)).length;
  const union = new Set([...A, ...B]).size;
  return union ? inter / union : 0;
}

function startupProviderAlias(a: string, b: string): boolean {
  const aParts = a.split('-');
  const bParts = b.split('-');
  if (!aParts[0] || aParts[0] !== bParts[0]) return false;
  if (!a.includes('startup') || !b.includes('startup')) return false;
  return aParts[0].length >= 4;
}

function bestLegacyMatch(
  fyiSlug: string,
  legacyToGrant: Map<string, string>,
  grantIds: Set<string>,
): { target: string; score: number } | null {
  let best: { target: string; score: number } | null = null;
  for (const [legacyKey, target] of legacyToGrant) {
    if (!grantIds.has(target)) continue;
    const score = slugJaccard(fyiSlug, legacyKey);
    const alias = startupProviderAlias(fyiSlug, legacyKey);
    const effective = alias ? Math.max(score, 0.45) : score;
    if (effective >= 0.5 && (!best || effective > best.score)) {
      best = { target, score: effective };
    }
  }
  return best;
}

function stripSlopTitle(raw: string): string {
  return raw
    .replace(/\$[\d.,]+[KMB]?\b/gi, '')
    .replace(/\bNeeds an investor\b/gi, '')
    .replace(/\bApply directly\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleFromLine(line: string, slug: string): string {
  const withoutImages = line.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
  const withoutUrls = withoutImages.replace(/\([^)]*startupcredits\.fyi[^)]*\)/g, ' ');
  const withoutLinks = withoutUrls.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  const cleaned = withoutLinks
    .replace(/^\s*\d+\.\s*/, '')
    .replace(/[\[\]]/g, '')
    .trim();
  return stripSlopTitle(cleaned) || slug;
}

function parseDealsFromMarkdown(md: string): FyiDeal[] {
  const urlRe = /https:\/\/startupcredits\.fyi\/deals\/([a-z0-9-]+)\/?/gi;
  const lines = md.split('\n');
  const bySlug = new Map<string, FyiDeal>();
  let m: RegExpExecArray | null;
  while ((m = urlRe.exec(md)) !== null) {
    const slug = normalizeSlug(m[1]);
    if (slug === 'logos' || slug.length < 3) continue;
    if (bySlug.has(slug)) continue;
    const line = lines.find((l) => l.includes(`/deals/${slug}`)) ?? '';
    bySlug.set(slug, {
      slug,
      title: titleFromLine(line, slug),
      fyiUrl: `https://startupcredits.fyi/deals/${slug}/`,
    });
  }
  return [...bySlug.values()].sort((a, b) => a.slug.localeCompare(b.slug));
}

async function fetchIndexMarkdown(): Promise<string> {
  const res = await fetch(FYI_INDEX, {
    headers: { 'user-agent': 'hashtagweb3-grants-audit/1.0 (+https://hashtagweb3.com/grants)' },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch startupcredits.fyi index: HTTP ${res.status}`);
  }
  return res.text();
}

function loadGrants(): GrantRow[] {
  return JSON.parse(fs.readFileSync(GRANTS_PATH, 'utf-8')) as GrantRow[];
}

function loadLegacy(): Record<string, string> {
  return JSON.parse(fs.readFileSync(LEGACY_PATH, 'utf-8')) as Record<string, string>;
}

function loadRemovedIds(): Set<string> {
  if (!fs.existsSync(REMOVED_PATH)) return new Set();
  const data = JSON.parse(fs.readFileSync(REMOVED_PATH, 'utf-8')) as Record<
    string,
    { grant?: { id?: string } }
  >;
  return new Set(Object.keys(data));
}

function resolveCoverage(
  deals: FyiDeal[],
  grants: GrantRow[],
  legacy: Record<string, string>,
  removedIds: Set<string>,
): CoverageRow[] {
  const grantById = new Map(grants.map((g) => [g.id, g]));
  const grantIds = new Set(grants.map((g) => g.id));

  const legacyToGrant = new Map<string, string>();
  for (const [key, target] of Object.entries(legacy)) {
    legacyToGrant.set(normalizeSlug(key), target);
  }

  return deals.map((deal) => {
    const slug = deal.slug;
    if (grantIds.has(slug)) {
      const g = grantById.get(slug)!;
      return {
        ...deal,
        covered: true,
        matchKind: 'grant-id',
        grantId: g.id,
        grantUrl: `https://hashtagweb3.com/${g.id}`,
      };
    }
    const legacyTarget = legacyToGrant.get(slug);
    if (legacyTarget && grantIds.has(legacyTarget)) {
      const g = grantById.get(legacyTarget)!;
      return {
        ...deal,
        covered: true,
        matchKind: 'legacy-slug',
        grantId: g.id,
        grantUrl: `https://hashtagweb3.com/${g.id}`,
      };
    }
    if (legacyTarget && removedIds.has(legacyTarget)) {
      return {
        ...deal,
        covered: false,
        matchKind: 'removed',
        grantId: legacyTarget,
      };
    }
    // Common alias: fyi slug without "-for-startups" suffix
    const alt = legacyToGrant.get(slug.replace(/-for-startups$/, '-startups'));
    if (alt && grantIds.has(alt)) {
      const g = grantById.get(alt)!;
      return {
        ...deal,
        covered: true,
        matchKind: 'legacy-slug',
        grantId: g.id,
        grantUrl: `https://hashtagweb3.com/${g.id}`,
      };
    }
    const fuzzy = bestLegacyMatch(slug, legacyToGrant, grantIds);
    if (fuzzy) {
      const g = grantById.get(fuzzy.target)!;
      return {
        ...deal,
        covered: true,
        matchKind: 'legacy-fuzzy',
        grantId: g.id,
        grantUrl: `https://hashtagweb3.com/${g.id}`,
      };
    }
    return { ...deal, covered: false };
  });
}

function writePrioritizedImportCsv(
  md: string,
  netMissing: CoverageRow[],
  limit: number,
  outPath: string,
): string[] {
  const missingBySlug = new Map(netMissing.map((r) => [r.slug, r]));
  const fyiOrder: string[] = [];
  const urlRe = /https:\/\/startupcredits\.fyi\/deals\/([a-z0-9-]+)\/?/gi;
  let um: RegExpExecArray | null;
  while ((um = urlRe.exec(md)) !== null) {
    const slug = normalizeSlug(um[1]);
    if (!fyiOrder.includes(slug)) fyiOrder.push(slug);
  }
  const picked = fyiOrder.filter((s) => missingBySlug.has(s)).slice(0, limit);
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = [
    'rank,fyi_slug,suggested_legacy_slug,title,fyi_url,priority_note',
    ...picked.map((slug, i) => {
      const r = missingBySlug.get(slug)!;
      const rank = i + 1;
      const note =
        rank <= 10 ? 'high_value_fyi_top10' : rank <= 20 ? 'high_value_fyi_top20' : 'fyi_top30';
      return [rank, esc(slug), esc(slug), esc(r.title), esc(r.fyiUrl), note].join(',');
    }),
  ];
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${lines.join('\n')}\n`);
  return picked;
}

async function main(): Promise<void> {
  let md: string;
  if (inputFile) {
    md = fs.readFileSync(path.resolve(inputFile), 'utf-8');
  } else if (fs.existsSync(DEFAULT_CACHE) && args.includes('--cache-only')) {
    md = fs.readFileSync(DEFAULT_CACHE, 'utf-8');
  } else {
    md = await fetchIndexMarkdown();
    fs.mkdirSync(path.dirname(DEFAULT_CACHE), { recursive: true });
    fs.writeFileSync(DEFAULT_CACHE, md);
  }

  const deals = parseDealsFromMarkdown(md);
  if (deals.length < 50) {
    console.error('Warning: parsed fewer than 50 deals; index HTML/markdown format may have changed.');
  }

  const grants = loadGrants();
  const legacy = loadLegacy();
  const removedIds = loadRemovedIds();
  const rows = resolveCoverage(deals, grants, legacy, removedIds);

  const covered = rows.filter((r) => r.covered);
  const missing = rows.filter((r) => !r.covered);
  const removed = missing.filter((r) => r.matchKind === 'removed');
  const netMissing = missing.filter((r) => r.matchKind !== 'removed');

  const creditCategories = new Set([
    'Cloud & AI Credits',
    'Startup Ecosystem',
    'Cloud & Infra',
    'Global Tech & Open Source',
    'Developer Infra & Tooling',
    'AI & Open Source',
  ]);
  const creditStyleInCatalog = grants.filter((g) => creditCategories.has(g.category)).length;

  const report = {
    generatedAt: new Date().toISOString(),
    fyiDealCount: deals.length,
    grantsCatalogTotal: grants.length,
    grantsCreditStyleCategories: creditStyleInCatalog,
    coveredOnGrants: covered.length,
    missingNoGrant: netMissing.length,
    previouslyRemoved: removed.length,
    coveragePct: deals.length ? Math.round((covered.length / deals.length) * 1000) / 10 : 0,
    missing: netMissing.map((r) => ({
      slug: r.slug,
      title: r.title,
      fyiUrl: r.fyiUrl,
    })),
    coveredSample: covered.slice(0, 15).map((r) => ({
      slug: r.slug,
      grantId: r.grantId,
      matchKind: r.matchKind,
    })),
  };

  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
  fs.writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`);

  const csvLimit = csvTop || 0;
  let topSlugs: string[] = [];
  if (csvLimit > 0) {
    topSlugs = writePrioritizedImportCsv(md, netMissing, csvLimit, TOP_CSV_PATH);
  }

  if (jsonOut) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log('startupcredits.fyi vs hashtagweb3 /grants');
  console.log(`  FYI deals parsed:     ${deals.length}`);
  console.log(`  grants.json total:    ${grants.length} (${creditStyleInCatalog} in credit/infra categories)`);
  const fuzzyCount = covered.filter((r) => r.matchKind === 'legacy-fuzzy').length;
  console.log(
    `  Covered (live page):  ${covered.length} (${report.coveragePct}%)` +
      (fuzzyCount ? `, incl. ${fuzzyCount} slug-fuzzy legacy matches` : ''),
  );
  console.log(`  Missing:              ${netMissing.length}`);
  if (removed.length) console.log(`  Was in catalog (removed): ${removed.length}`);
  console.log(`  Report: ${REPORT_PATH}`);
  if (csvLimit > 0) {
    console.log(`  Import CSV (top ${csvLimit} missing by FYI rank): ${TOP_CSV_PATH}`);
    for (const slug of topSlugs) console.log(`    - ${slug}`);
  }
  console.log('');
  console.log('Missing on /grants (import backlog):');
  for (const r of netMissing) {
    console.log(`  - ${r.slug}\t${r.title}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});