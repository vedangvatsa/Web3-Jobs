/**
 * Promote short canonical grant slugs (≤12 chars): grants.json + legacy-slugs.json.
 * Usage: npx tsx scripts/shorten-grant-canonical-slugs.ts [--apply]
 */
import fs from 'node:fs';
import { loadReservedRootSlugsSync } from '../src/lib/reserved-root-slugs';

const APPLY = process.argv.includes('--apply');
const MAX_LEN = 12;

const WORD_ABBREV: Record<string, string> = {
  startups: 'stu',
  startup: 'stu',
  grants: 'g',
  grant: 'g',
  marketing: 'mkt',
  ecosystem: 'eco',
  foundation: 'fnd',
  program: 'prg',
  programmes: 'prg',
  programme: 'prg',
  accelerator: 'accel',
  community: 'comm',
  developer: 'dev',
  developers: 'dev',
  builders: 'bld',
  builder: 'bld',
  funding: 'fund',
  financial: 'fin',
  finance: 'fin',
  innovation: 'inno',
  incubator: 'inc',
  incubation: 'inc',
  fellowship: 'fellow',
  fellowships: 'fellow',
  research: 'r',
  security: 'sec',
  audit: 'aud',
  credits: 'cred',
  network: 'net',
  blockchain: 'bc',
  growth: 'gr',
  catalyst: 'cat',
  mentorship: 'ment',
  stablecoin: 'stab',
  treasury: 'treas',
  onchain: 'och',
  quadratic: 'qf',
  matching: 'match',
  academic: 'acad',
  hardware: 'hw',
  engineering: 'eng',
  agentic: 'agent',
  agents: 'agent',
  cloud: 'cld',
  enterprise: 'ent',
  for: '',
  the: '',
  and: '',
  with: '',
  labs: 'lab',
  open: 'op',
  source: 'src',
};

const STOP = new Set(['a', 'an', 'of', 'in', 'to', 'by', 'or', 'our', 's']);

export function isLongGrantSlug(slug: string): boolean {
  return Boolean(slug) && slug.length > MAX_LEN;
}

export function isOneWordGrantSlug(slug: string): boolean {
  return /^[a-z0-9]{2,12}$/.test(slug);
}

const STARTUP_PROGRAM_SUFFIX =
  /-(for-)?startups?$|-startup(-program|-grants)?$|-grants$|-stu$/;

/** Prefer a readable brand token for startup-credit style FYI slugs (e.g. pulumi-for-startups → pulumi). */
function brandishStartupSlug(slug: string): string | null {
  const lower = slug.toLowerCase().trim();
  const stripped = lower.replace(STARTUP_PROGRAM_SUFFIX, '');
  const parts = stripped.split('-').filter(Boolean);
  if (parts.length === 1) {
    const single = parts[0];
    if (single.length >= 2 && single.length <= MAX_LEN) return single;
    return null;
  }
  if (parts.length >= 2 && parts[parts.length - 1] === 'greenhouse') {
    const brand = parts[0].slice(0, 5);
    const candidate = `${brand}gh`;
    if (candidate.length >= 2 && candidate.length <= MAX_LEN) return candidate;
  }
  return null;
}

/** Canonical grant ids are a single lowercase word, ≤12 chars, no hyphens. */
export function oneWordGrantSlug(slug: string): string {
  const from = slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, '');
  if (isOneWordGrantSlug(from)) return from;

  const brand = brandishStartupSlug(from);
  if (brand && isOneWordGrantSlug(brand)) return brand;

  const hyphenFree = from.replace(/-/g, '');
  if (isOneWordGrantSlug(hyphenFree)) return hyphenFree;

  const fromParts = from.split('-').filter(Boolean);
  let compressed = compressSlug(from).replace(/-/g, '');
  if (!isOneWordGrantSlug(compressed)) {
    compressed = enforceMaxLen(compressSlug(from), fromParts).replace(/-/g, '').slice(0, MAX_LEN);
  }
  if (isOneWordGrantSlug(compressed)) return compressed;
  return from.replace(/-/g, '').slice(0, MAX_LEN);
}

export function needsGrantSlugCanonicalize(slug: string): boolean {
  const s = slug?.toLowerCase().trim();
  if (!s) return false;
  return isLongGrantSlug(s) || !isOneWordGrantSlug(s);
}

function fyiSlugForCanonicalId(id: string, legacy: Record<string, string>): string | undefined {
  for (const [fyiSlug, target] of Object.entries(legacy)) {
    if (target === id && fyiSlug.includes('-')) return fyiSlug;
  }
  return undefined;
}

function targetFromFyiListing(id: string, legacy: Record<string, string>): string | null {
  const fyiSlug = fyiSlugForCanonicalId(id, legacy);
  if (!fyiSlug) return null;
  const brand = brandishStartupSlug(fyiSlug);
  if (brand && isOneWordGrantSlug(brand)) return brand;
  const tight = oneWordGrantSlug(fyiSlug);
  return isOneWordGrantSlug(tight) ? tight : null;
}

function abbrevPart(part: string): string {
  if (!part) return '';
  const lower = part.toLowerCase();
  if (WORD_ABBREV[lower] !== undefined) return WORD_ABBREV[lower];
  if (/^\d/.test(lower) && lower.length > 5) return lower.replace(/^(\d+)([a-z]+).*/, '$1$2').slice(0, 5);
  if (lower.length <= 4 || /^\d/.test(lower)) return lower;
  if (lower.endsWith('ies') && lower.length > 5) return `${lower.slice(0, lower.length - 3)}y`.slice(0, 4);
  if (lower.endsWith('ing') && lower.length > 6) return lower.slice(0, 4);
  if (lower.endsWith('tion') && lower.length > 7) return lower.slice(0, 4);
  return lower.slice(0, 4);
}

export function compressSlug(slug: string): string {
  const parts = slug
    .toLowerCase()
    .split('-')
    .map((p) => p.trim())
    .filter((p) => p && !STOP.has(p));

  const abbreviated = parts.map(abbrevPart).filter(Boolean);
  let candidate = abbreviated.join('-');
  if (candidate.length <= MAX_LEN && candidate.length >= 2) return candidate;

  const tight = abbreviated.join('');
  if (tight.length <= MAX_LEN && tight.length >= 2) return tight;

  const hybrid =
    (abbreviated[0] ?? slug.slice(0, 6)) +
    abbreviated
      .slice(1)
      .map((p) => p.slice(0, 2))
      .join('');
  if (hybrid.length <= MAX_LEN && hybrid.length >= 2) return hybrid;

  const first = (parts[0] ?? slug).slice(0, 6);
  const tail = parts
    .slice(1)
    .map((p) => abbrevPart(p).slice(0, 2))
    .join('');
  candidate = `${first}${tail}`.replace(/-+$/, '');
  if (candidate.length <= MAX_LEN && candidate.length >= 2) return candidate;

  return slug.replace(/-/g, '').slice(0, MAX_LEN);
}

function enforceMaxLen(slug: string, parts: string[]): string {
  if (slug.length <= MAX_LEN) return slug;
  const head = abbrevPart(parts[0] ?? slug).slice(0, 5);
  const tail = parts
    .slice(1)
    .map((p) => abbrevPart(p))
    .filter(Boolean)
    .join('');
  const compact = `${head}-${tail}`.replace(/-+$/, '').replace(/^-+/, '');
  if (compact.length <= MAX_LEN && compact.length >= 2) return compact;
  const tight = `${head}${tail}`.slice(0, MAX_LEN);
  if (tight.length >= 2) return tight;
  return slug.replace(/-/g, '').slice(0, MAX_LEN);
}

function isValidGrantSlug(slug: string): boolean {
  return isOneWordGrantSlug(slug);
}

function uniqueSlug(candidate: string, taken: Set<string>, ownSlugs: Set<string>): string {
  const normalized = candidate.toLowerCase();
  if (!taken.has(normalized) || ownSlugs.has(normalized)) return normalized;
  let suffix = 2;
  while (suffix < 100) {
    const base = normalized.slice(0, Math.max(2, MAX_LEN - String(suffix).length));
    const next = `${base}${suffix}`;
    if (!taken.has(next) || ownSlugs.has(next)) return next;
    suffix += 1;
  }
  return normalized.slice(0, MAX_LEN);
}

function renameJsonKeys(filePath: string, idMap: Map<string, string>) {
  if (!fs.existsSync(filePath)) return 0;
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>;
  let renames = 0;
  for (const [oldId, newId] of idMap) {
    if (oldId === newId || !(oldId in data)) continue;
    data[newId] = data[oldId];
    delete data[oldId];
    renames += 1;
  }
  if (APPLY && renames > 0) {
    fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
  }
  return renames;
}

export function reconcileGrantLegacyTargets(
  grants: Array<{ id: string }>,
  legacy: Record<string, string>,
  idMap: Map<string, string>,
): { fixed: number; dropped: number } {
  const live = new Set(grants.map((g) => g.id.toLowerCase()));
  let fixed = 0;
  let dropped = 0;

  const resolveValue = (value: string, legacyKey: string): string | undefined => {
    let cur = value.toLowerCase();
    const seen = new Set<string>();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      if (live.has(cur)) return cur;
      const mapped = idMap.get(cur);
      if (mapped) {
        cur = mapped;
        continue;
      }
      const tight = oneWordGrantSlug(cur);
      if (live.has(tight)) return tight;
      const noHyphen = cur.replace(/-/g, '');
      if (live.has(noHyphen)) return noHyphen;
      break;
    }
    const brand = brandishStartupSlug(legacyKey);
    if (brand && live.has(brand)) return brand;
    const fromSlug = oneWordGrantSlug(legacyKey);
    if (live.has(fromSlug)) return fromSlug;
    return undefined;
  };

  for (const [key, value] of Object.entries({ ...legacy })) {
    const resolved = resolveValue(value, key);
    if (resolved) {
      if (legacy[key] !== resolved) {
        legacy[key] = resolved;
        fixed += 1;
      }
    } else {
      delete legacy[key];
      dropped += 1;
      console.warn(`Dropped orphan grant legacy: /${key} → ${value}`);
    }
  }
  return { fixed, dropped };
}

function renameThinExpansionKeys(filePath: string, idMap: Map<string, string>) {
  if (!fs.existsSync(filePath)) return 0;
  let text = fs.readFileSync(filePath, 'utf8');
  let renames = 0;
  for (const [oldId, newId] of idMap) {
    if (oldId === newId) continue;
    const pattern = new RegExp(`(^|\\n\\s*)\"${oldId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\":`, 'g');
    const next = text.replace(pattern, `$1"${newId}":`);
    if (next !== text) {
      text = next;
      renames += 1;
    }
  }
  if (APPLY && renames > 0) fs.writeFileSync(filePath, text);
  return renames;
}

function main() {
  const grantsPath = 'content/grants/grants.json';
  const legacyPath = 'content/grants/legacy-slugs.json';
  const grants = JSON.parse(fs.readFileSync(grantsPath, 'utf8')) as Array<{ id: string; name?: string }>;
  const legacy = JSON.parse(fs.readFileSync(legacyPath, 'utf8')) as Record<string, string>;

  const reserved = loadReservedRootSlugsSync();
  for (const file of ['content/glossary-runtime.json', 'content/companies-runtime.json'] as const) {
    const data = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;
    for (const slug of Object.keys(data)) reserved.add(slug.toLowerCase());
  }
  const slugTypes = JSON.parse(fs.readFileSync('content/slug-types.json', 'utf8')) as {
    events?: string[];
    grants?: string[];
  };
  for (const slug of [...(slugTypes.events ?? []), ...(slugTypes.grants ?? [])]) {
    reserved.add(slug.toLowerCase());
  }

  const taken = new Set<string>();
  for (const g of grants) {
    const id = g.id?.toLowerCase().trim();
    if (id && isOneWordGrantSlug(id)) taken.add(id);
  }
  for (const value of Object.values(legacy)) {
    const v = value.toLowerCase();
    if (isOneWordGrantSlug(v)) taken.add(v);
  }

  const idMap = new Map<string, string>();
  const changes: Array<{ from: string; to: string; name?: string }> = [];

  /** Already one-word but opaque; FYI listing implies a clearer canonical id. */
  const PROMOTE_CLEARER_SLUG: Record<string, string> = {
    navecldgree: 'navergh',
  };

  for (const grant of grants) {
    const from = grant.id?.toLowerCase().trim();
    if (!from || !needsGrantSlugCanonicalize(from)) continue;

    const fromParts = from.split('-').filter(Boolean);
    let target = targetFromFyiListing(from, legacy) ?? oneWordGrantSlug(from);
    if (!isValidGrantSlug(target)) target = from.replace(/-/g, '').slice(0, MAX_LEN);
    const ownSlugs = new Set([from]);
    target = uniqueSlug(target, taken, ownSlugs);
    while (reserved.has(target) && !ownSlugs.has(target)) {
      target = uniqueSlug(`${target.slice(0, 9)}x`, taken, ownSlugs);
    }
    if (!isValidGrantSlug(target)) {
      console.warn(`No valid short slug for ${from} (got ${target})`);
      continue;
    }
    if (target === from) continue;

    taken.delete(from);
    taken.add(target);
    idMap.set(from, target);
    changes.push({ from, to: target, name: grant.name });
  }

  for (const grant of grants) {
    const from = grant.id?.toLowerCase().trim();
    const promote = from ? PROMOTE_CLEARER_SLUG[from] : undefined;
    if (!from || !promote || promote === from || idMap.has(from)) continue;
    const ownSlugs = new Set([from]);
    let target = promote;
    target = uniqueSlug(target, taken, ownSlugs);
    while (reserved.has(target) && !ownSlugs.has(target)) {
      target = uniqueSlug(`${target.slice(0, 9)}x`, taken, ownSlugs);
    }
    if (!isValidGrantSlug(target) || target === from) continue;
    taken.delete(from);
    taken.add(target);
    idMap.set(from, target);
    changes.push({ from, to: target, name: grant.name });
  }

  console.log(`Short slug plan: ${changes.length} grants`);
  console.log(JSON.stringify(changes.slice(0, 30), null, 2));
  if (changes.length > 30) console.log(`... and ${changes.length - 30} more`);

  const stillLong = changes.filter((c) => c.to.length > MAX_LEN);
  if (stillLong.length) {
    console.warn(`${stillLong.length} targets still > ${MAX_LEN}:`, stillLong.slice(0, 10));
    process.exitCode = 1;
    return;
  }

  if (!APPLY) {
    console.log('Dry run only; pass --apply to write files.');
    return;
  }

  for (const grant of grants) {
    const next = idMap.get(grant.id.toLowerCase());
    if (next) grant.id = next;
  }
  fs.writeFileSync(grantsPath, `${JSON.stringify(grants, null, 2)}\n`);

  for (const [oldId, newId] of idMap) {
    legacy[oldId] = newId;
  }
  for (const [key, value] of Object.entries({ ...legacy })) {
    const mapped = idMap.get(value.toLowerCase());
    if (mapped) legacy[key] = mapped;
  }
  const liveGrants = JSON.parse(fs.readFileSync(grantsPath, 'utf8')) as Array<{ id: string }>;
  const { fixed, dropped } = reconcileGrantLegacyTargets(liveGrants, legacy, idMap);
  const sortedLegacy = Object.fromEntries(Object.entries(legacy).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(legacyPath, `${JSON.stringify(sortedLegacy, null, 2)}\n`);
  if (fixed || dropped) {
    console.log(`Reconciled grant legacy targets: ${fixed} updated, ${dropped} dropped`);
  }

  const copyeditRenames = renameJsonKeys('content/grants/copyedit-status.json', idMap);
  const thinRenames = renameThinExpansionKeys('scripts/thin-grant-expansions.ts', idMap);

  console.log(
    `Wrote ${changes.length} grant id updates, ${Object.keys(sortedLegacy).length} legacy mappings, ` +
      `${copyeditRenames} copyedit keys, ${thinRenames} thin-expansion keys.`,
  );
}

const isDirectRun = process.argv[1]?.replace(/\\/g, '/').endsWith('shorten-grant-canonical-slugs.ts');
if (isDirectRun) main();