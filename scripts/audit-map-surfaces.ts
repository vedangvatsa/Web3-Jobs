/**
 * Smoke-check every interactive map on the site and guard shared basemap invariants.
 * Run: npx tsx scripts/audit-map-surfaces.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { groupCbdcsForMap, getCountryCoordinates } from '../src/lib/cbdc-map-locations';
import { groupEventsForMap, listUnmappedMapEvents } from '../src/lib/event-map-locations';
import { isEventUpcoming } from '../src/lib/events';
import { getCbdcsSync } from '../src/lib/cbdcs';
import type { EventListItem } from '../src/types';

const ROOT = process.cwd();

const MAP_COMPONENTS = [
  'src/components/event-map.tsx',
  'src/components/cbdcs/cbdc-map.tsx',
  'src/components/nomads/places-map.tsx',
  'src/components/nomads/vector-basemap.tsx',
] as const;

function read(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf-8');
}

/** Catch duplicate object keys in static map tables (tsc reports TS1117). */
function assertNoDuplicateQuotedKeys(rel: string) {
  const text = read(rel);
  const re = /^\s*['"]([^'"]+)['"]\s*:/gm;
  const seen = new Map<string, number>();
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const key = match[1];
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const dups = [...seen.entries()].filter(([, count]) => count > 1);
  assert.equal(
    dups.length,
    0,
    `${rel} has duplicate keys: ${dups.map(([key, count]) => `${key}×${count}`).join(', ')}`,
  );
}

for (const rel of ['src/lib/event-map-locations.ts', 'src/lib/cbdc-map-locations.ts'] as const) {
  assertNoDuplicateQuotedKeys(rel);
}

for (const rel of MAP_COMPONENTS) {
  assert.ok(fs.existsSync(path.join(ROOT, rel)), `missing map component ${rel}`);
}

const vectorBasemap = read('src/components/nomads/vector-basemap.tsx');
assert.match(
  vectorBasemap,
  /attributionControl\?\./,
  'VectorBasemap must tolerate maps with attributionControl disabled (events/cbdcs)',
);

const cbdcMap = read('src/components/cbdcs/cbdc-map.tsx');
const eventMap = read('src/components/event-map.tsx');
assert.match(cbdcMap, /VectorBasemap/, 'CBDC map should use VectorBasemap');
assert.doesNotMatch(
  cbdcMap,
  /attributionControl=\{false\}/,
  'CBDC map must keep Leaflet attribution enabled when VectorBasemap registers CARTO credits',
);
assert.match(eventMap, /TileLayer/, 'Events map should use raster tiles (no VectorBasemap)');

for (const rel of ['src/app/cbdcs/layout.tsx', 'src/app/events/layout.tsx']) {
  assert.match(read(rel), /leaflet\/dist\/leaflet\.css/, `${rel} must import Leaflet CSS`);
}
assert.match(read('src/app/cbdcs/layout.tsx'), /maplibre-gl\/dist\/maplibre-gl\.css/);

const cbdcs = getCbdcsSync();
const cbdcGroups = groupCbdcsForMap(cbdcs);
assert.ok(cbdcGroups.length > 0, 'CBDC map groups should not be empty');
for (const group of cbdcGroups) {
  assert.ok(
    !group.country.includes(','),
    `CBDC map sidebar must use one place per pin, not joint catalog strings: ${group.country}`,
  );
}
const unmappedCbdcCountries = [
  ...new Set(
    cbdcs
      .filter((row) => !getCountryCoordinates(row.country))
      .map((row) => row.country.trim())
      .filter(Boolean),
  ),
].sort();
assert.equal(
  unmappedCbdcCountries.length,
  0,
  `CBDC catalog countries missing map coordinates: ${unmappedCbdcCountries.join(', ')}`,
);

const events = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'content/events-runtime.json'), 'utf-8'),
) as EventListItem[];
const eventGroups = groupEventsForMap(events);
assert.ok(Array.isArray(eventGroups), 'event map groups');

const now = new Date();
const upcoming = events.filter((event) => isEventUpcoming(event, now));
const mapGaps = listUnmappedMapEvents(upcoming);
const gapCount = mapGaps.missingCoordinates.length + mapGaps.missingCountry.length;

const csp = read('next.config.mjs');
assert.match(csp, /basemaps\.cartocdn\.com/, 'CSP connect-src must allow CARTO vector tiles');

console.log(
  `Map surfaces OK — components=${MAP_COMPONENTS.length}, cbdcGroups=${cbdcGroups.length}, eventGroups=${eventGroups.length}, upcomingMapGaps=${gapCount}`,
);
if (gapCount) {
  console.log(
    'Note: some upcoming events lack map coordinates (omitted from /events map, not a runtime crash). Run: npx tsx scripts/check-event-map-cities.ts',
  );
}