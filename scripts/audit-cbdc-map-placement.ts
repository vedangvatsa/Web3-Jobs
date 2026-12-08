/**
 * Report CBDC map geocoding / sidebar placement anomalies.
 * Run: npx tsx scripts/audit-cbdc-map-placement.ts
 */
import { getCbdcsSync } from '../src/lib/cbdcs';
import {
  expandMapJurisdictions,
  getCountryCoordinates,
  getMapPrimaryCountry,
  groupCbdcsForMap,
} from '../src/lib/cbdc-map-locations';
import type { CbdcProfile } from '../src/types';

const cbdcs = getCbdcsSync();
const groups = groupCbdcsForMap(cbdcs);
const bySlug = new Map(cbdcs.map((c) => [c.slug, c]));

type Issue = { kind: string; detail: string };

const issues: Issue[] = [];

// Multi-jurisdiction catalog strings: where they land vs other partners
const multi = cbdcs.filter((c) => c.country.includes(','));
const multiByPrimary = new Map<string, CbdcProfile[]>();
for (const c of multi) {
  const primary = getMapPrimaryCountry(c.country);
  const list = multiByPrimary.get(primary) ?? [];
  list.push(c);
  multiByPrimary.set(primary, list);
}

console.log('=== Multi-jurisdiction catalog entries (pinned at primary only) ===\n');
for (const c of multi.sort((a, b) => a.country.localeCompare(b.country))) {
  const primary = getMapPrimaryCountry(c.country);
  const coords = getCountryCoordinates(c.country);
  const partners = c.country
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(1);
  console.log(`• ${c.digitalCurrency} (${c.slug})`);
  console.log(`  catalog: ${c.country}`);
  console.log(`  pin: ${primary} @ ${coords?.map((n) => n.toFixed(2)).join(', ') ?? 'UNMAPPED'}`);
  if (partners.length) {
    console.log(`  not listed under: ${partners.join('; ')}`);
  }
  console.log('');
}

// Joint rows should appear on every participant pin that geocodes
console.log('=== Joint project pin coverage ===\n');
for (const c of multi) {
  const jurisdictions = expandMapJurisdictions(c.country);
  const missing: string[] = [];
  for (const j of jurisdictions) {
    const coords = getCountryCoordinates(j);
    if (!coords) {
      missing.push(`${j} (unmapped)`);
      continue;
    }
    const key = coords.map((n) => n.toFixed(2)).join(',');
    const group = groups.find((g) => g.key === key);
    if (!group?.cbdcs.some((row) => row.slug === c.slug)) {
      missing.push(j);
    }
  }
  if (missing.length) {
    issues.push({
      kind: 'joint-pin-gap',
      detail: `${c.slug} missing on: ${missing.join(', ')}`,
    });
    console.log(`  FAIL ${c.digitalCurrency}: ${missing.join(', ')}`);
  }
}
console.log(missuesCount(multi, issues) === 0 ? '  All joint rows indexed on every mapped partner pin.\n' : '');
function missuesCount(multiList: CbdcProfile[], issueList: Issue[]) {
  return issueList.filter((i) => i.kind === 'joint-pin-gap').length;
}

// Pin collisions: different mapCountry labels same coords (alias fragmentation)
const coordsToLabels = new Map<string, Set<string>>();
for (const g of groups) {
  const key = g.coordinates.map((n) => n.toFixed(2)).join(',');
  const labels = coordsToLabels.get(key) ?? new Set();
  labels.add(g.country);
  coordsToLabels.set(key, labels);
}
// Should not happen with current grouping — one group per coord key
if (groups.length !== coordsToLabels.size) {
  issues.push({
    kind: 'duplicate-coord-groups',
    detail: `groups=${groups.length} uniqueCoords=${coordsToLabels.size}`,
  });
}

// Same display country name but multiple pins (shouldn't happen)
const countryToKeys = new Map<string, string[]>();
for (const g of groups) {
  const key = g.coordinates.map((n) => n.toFixed(2)).join(',');
  const keys = countryToKeys.get(g.country) ?? [];
  keys.push(key);
  countryToKeys.set(g.country, keys);
}
const splitCountries = [...countryToKeys.entries()].filter(([, keys]) => new Set(keys).size > 1);
if (splitCountries.length) {
  console.log('=== Same sidebar label, multiple pins (unexpected) ===\n');
  for (const [country, keys] of splitCountries) {
    issues.push({ kind: 'split-country-label', detail: country });
    console.log(`  ${country}: ${[...new Set(keys)].join(' | ')}`);
  }
  console.log('');
}

// countryCode vs map primary mismatch
console.log('=== countryCode vs map primary (possible data inconsistency) ===\n');
let codeMismatches = 0;
for (const c of cbdcs) {
  if (!c.countryCode || c.country.includes(',')) continue;
  const primary = getMapPrimaryCountry(c.country);
  // Only flag obvious: code HK but country says something else
  const cc = c.countryCode.toUpperCase();
  if (cc === 'HK' && !primary.toLowerCase().includes('hong kong')) {
    codeMismatches++;
    console.log(`  ${c.slug}: country="${c.country}" code=${cc}`);
  }
}
if (!codeMismatches) console.log('  (none flagged)\n');
else console.log('');

// Unmapped
const unmapped = [...new Set(cbdcs.filter((c) => !getCountryCoordinates(c.country)).map((c) => c.country))];
if (unmapped.length) {
  issues.push({ kind: 'unmapped', detail: unmapped.join(', ') });
  console.log('=== UNMAPPED (excluded from map) ===\n', unmapped, '\n');
}

// Duplicate slugs in same pin
for (const g of groups) {
  const slugs = g.cbdcs.map((c) => c.slug);
  const dup = slugs.filter((s, i) => slugs.indexOf(s) !== i);
  if (dup.length) {
    issues.push({ kind: 'duplicate-slug-in-group', detail: `${g.country}: ${dup.join(',')}` });
  }
}

// Hong Kong bucket sanity
const hk = groups.find((g) => g.country === 'Hong Kong');
if (hk) {
  const bilateral = hk.cbdcs.filter((c) => c.country.includes(','));
  console.log(`=== Hong Kong pin: ${hk.cbdcs.length} projects, ${bilateral.length} with joint catalog country ===\n`);
}

// Thailand: ensure domestic Inthanon not merged into HK
const th = groups.find((g) => g.country === 'Thailand');
if (th) {
  console.log(`=== Thailand pin: ${th.cbdcs.length} — ${th.cbdcs.map((c) => c.digitalCurrency).join(', ')} ===\n`);
}

// Sidebar comma check
const commaLabels = groups.filter((g) => g.country.includes(','));
if (commaLabels.length) {
  issues.push({
    kind: 'comma-in-sidebar',
    detail: commaLabels.map((g) => g.country).join('; '),
  });
  console.log('=== REGRESSION: comma in sidebar country label ===\n', commaLabels.map((g) => g.country));
}

console.log('=== Summary ===');
console.log(`Catalog: ${cbdcs.length} CBDCs, ${groups.length} map pins, ${multi.length} multi-jurisdiction rows`);
console.log(`Issues logged: ${issues.length}`);
if (issues.length) {
  for (const i of issues) console.log(`  [${i.kind}] ${i.detail}`);
  process.exitCode = 1;
} else {
  console.log('No structural issues detected.');
}