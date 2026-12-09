/**
 * Audit grants.json + legacy-slugs.json for duplicate signals.
 * Usage: npx tsx scripts/audit-grant-duplicates.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { GrantProgram } from '../src/types';
import { countStoredGrantWords } from '../src/lib/grant-editorial';

const grantsPath = path.join(process.cwd(), 'content', 'grants', 'grants.json');
const legacyPath = path.join(process.cwd(), 'content', 'grants', 'legacy-slugs.json');

function normalizeUrl(url: string): string {
  try {
    const u = new URL(url.trim());
    u.hash = '';
    let p = u.pathname.replace(/\/+$/, '') || '/';
    u.pathname = p;
    return u.toString().toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

function normalizeNameProvider(name: string, provider?: string): string {
  const n = name.trim().toLowerCase().replace(/\s+/g, ' ');
  const p = (provider ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return `${n}|${p}`;
}

function fyiSlug(name: string, provider?: string): string {
  const base = (provider || name).trim().toLowerCase();
  const prog = name.trim().toLowerCase();
  return `${base}::${prog}`.replace(/\s+/g, '-');
}

function scoreGrant(g: GrantProgram): number {
  let s = countStoredGrantWords(g);
  if (g.urlLive?.ok) s += 50;
  if (g.sections?.length) s += g.sections.length * 5;
  if (g.descriptionSource?.method === 'curated-official-summary') s += 30;
  return s;
}

const grants = JSON.parse(fs.readFileSync(grantsPath, 'utf8')) as GrantProgram[];
const legacy = JSON.parse(fs.readFileSync(legacyPath, 'utf8')) as Record<string, string>;

type DupGroup = { key: string; ids: string[] };

function groupsFromMap(m: Map<string, string[]>): DupGroup[] {
  return [...m.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([key, ids]) => ({ key, ids: [...new Set(ids)] }))
    .filter((g) => g.ids.length > 1);
}

const byId = new Map<string, number>();
const byUrl = new Map<string, string[]>();
const byNameProvider = new Map<string, string[]>();
const byFyi = new Map<string, string[]>();

for (const g of grants) {
  if (byId.has(g.id)) {
    console.error(`DUPLICATE ID (array): ${g.id}`);
  }
  byId.set(g.id, (byId.get(g.id) ?? 0) + 1);

  const nu = normalizeUrl(g.url);
  const urlIds = byUrl.get(nu) ?? [];
  urlIds.push(g.id);
  byUrl.set(nu, urlIds);

  const np = normalizeNameProvider(g.name, (g as { provider?: string }).provider);
  const npIds = byNameProvider.get(np) ?? [];
  npIds.push(g.id);
  byNameProvider.set(np, npIds);

  const fyi = fyiSlug(g.name, (g as { provider?: string }).provider);
  const fyiIds = byFyi.get(fyi) ?? [];
  fyiIds.push(g.id);
  byFyi.set(fyi, fyiIds);
}

// Legacy slug collisions: same slug -> different targets
const slugCollisions: { slug: string; targets: string[] }[] = [];
const slugToTarget = new Map<string, string>();
for (const [slug, target] of Object.entries(legacy)) {
  const prev = slugToTarget.get(slug);
  if (prev !== undefined && prev !== target) {
    slugCollisions.push({ slug, targets: [prev, target] });
  }
  slugToTarget.set(slug, target);
}

// Different legacy slugs pointing to different grants but same normalized program key
const targetGroups = new Map<string, string[]>();
for (const [slug, target] of Object.entries(legacy)) {
  const list = targetGroups.get(target) ?? [];
  list.push(slug);
  targetGroups.set(target, list);
}

// Legacy slugs that map to missing grant ids
const liveIds = new Set(grants.map((g) => g.id));
const orphanLegacy: string[] = [];
for (const [slug, target] of Object.entries(legacy)) {
  if (!liveIds.has(target)) orphanLegacy.push(`${slug} -> ${target}`);
}

const duplicateIdCount = [...byId.values()].filter((c) => c > 1).length;
const urlDups = groupsFromMap(byUrl);
const npDups = groupsFromMap(byNameProvider);
const fyiDups = groupsFromMap(byFyi);

// Union of grant ids involved in any duplicate group
const involved = new Set<string>();
for (const g of [...urlDups, ...npDups, ...fyiDups]) {
  for (const id of g.ids) involved.add(id);
}

console.log('=== Grant duplicate audit ===');
console.log(`Total grants: ${grants.length}`);
console.log(`Duplicate ids in array: ${duplicateIdCount}`);
console.log(`Duplicate canonical URLs: ${urlDups.length} groups (${urlDups.reduce((a, g) => a + g.ids.length, 0)} rows)`);
console.log(`Duplicate name+provider: ${npDups.length} groups`);
console.log(`Near-duplicate FYI slug groups: ${fyiDups.length} groups`);
console.log(`Legacy slug key collisions (same slug, diff target): ${slugCollisions.length}`);
console.log(`Orphan legacy targets: ${orphanLegacy.length}`);
console.log(`Unique grant ids in duplicate groups: ${involved.size}`);

if (urlDups.length) {
  console.log('\n--- URL duplicates ---');
  for (const g of urlDups) {
    const ranked = g.ids
      .map((id) => ({ id, score: scoreGrant(grants.find((x) => x.id === id)!) }))
      .sort((a, b) => b.score - a.score);
    console.log(JSON.stringify({ url: g.key, keep: ranked[0]?.id, all: ranked }));
  }
}

if (npDups.length) {
  console.log('\n--- name+provider duplicates ---');
  for (const g of npDups.slice(0, 30)) {
    const ranked = g.ids
      .map((id) => ({ id, score: scoreGrant(grants.find((x) => x.id === id)!) }))
      .sort((a, b) => b.score - a.score);
    console.log(JSON.stringify({ key: g.key, keep: ranked[0]?.id, all: ranked }));
  }
  if (npDups.length > 30) console.log(`... ${npDups.length - 30} more`);
}

if (fyiDups.length && fyiDups.length !== npDups.length) {
  console.log('\n--- FYI-only duplicates ---');
  for (const g of fyiDups.filter((f) => !npDups.some((n) => n.key === f.key)).slice(0, 20)) {
    console.log(JSON.stringify(g));
  }
}

if (slugCollisions.length) {
  console.log('\n--- Legacy slug collisions ---');
  for (const c of slugCollisions) console.log(JSON.stringify(c));
}

if (orphanLegacy.length) {
  console.log('\n--- Orphan legacy (first 20) ---');
  orphanLegacy.slice(0, 20).forEach((l) => console.log(l));
}

// Export merge plan for tooling
const mergePlan: Array<{ remove: string; keep: string; reason: string }> = [];
const seenPairs = new Set<string>();

function addMerge(remove: string, keep: string, reason: string) {
  if (remove === keep) return;
  const pair = `${remove}->${keep}`;
  if (seenPairs.has(pair)) return;
  seenPairs.add(pair);
  mergePlan.push({ remove, keep, reason });
}

for (const g of urlDups) {
  const ranked = g.ids
    .map((id) => ({ id, score: scoreGrant(grants.find((x) => x.id === id)!) }))
    .sort((a, b) => b.score - a.score);
  const keep = ranked[0]!.id;
  for (let i = 1; i < ranked.length; i++) addMerge(ranked[i]!.id, keep, 'duplicate-url');
}

for (const g of npDups) {
  const ranked = g.ids
    .map((id) => ({ id, score: scoreGrant(grants.find((x) => x.id === id)!) }))
    .sort((a, b) => b.score - a.score);
  const keep = ranked[0]!.id;
  for (let i = 1; i < ranked.length; i++) addMerge(ranked[i]!.id, keep, 'duplicate-name-provider');
}

fs.writeFileSync(
  path.join(process.cwd(), '.cache', 'grant-duplicate-merge-plan.json'),
  `${JSON.stringify({ mergePlan, counts: { urlDups: urlDups.length, npDups: npDups.length, mergePlan: mergePlan.length } }, null, 2)}\n`,
);
console.log(`\nWrote merge plan: ${mergePlan.length} removals -> .cache/grant-duplicate-merge-plan.json`);