/**
 * Fail prebuild when upcoming events list a city/country the events map cannot plot.
 * Run: npx tsx scripts/check-event-map-cities.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { EventListItem } from '../src/types';
import { isEventUpcoming } from '../src/lib/events';
import { listUnmappedMapEvents } from '../src/lib/event-map-locations';

const runtimePath = path.join(process.cwd(), 'content/events-runtime.json');
const runtime = JSON.parse(fs.readFileSync(runtimePath, 'utf-8')) as EventListItem[];
const now = new Date();
const upcoming = runtime.filter((event) => isEventUpcoming(event, now));

const { missingCoordinates, missingCountry } = listUnmappedMapEvents(upcoming);

if (missingCoordinates.length || missingCountry.length) {
  console.error('Event map coverage gaps:');
  if (missingCountry.length) {
    console.error('\nMissing country codes:');
    for (const row of missingCountry.slice(0, 20)) {
      console.error(`  ${row.country} | ${row.city} (${row.count})`);
    }
  }
  if (missingCoordinates.length) {
    console.error('\nMissing city coordinates:');
    for (const row of missingCoordinates.slice(0, 20)) {
      console.error(`  ${row.key} (${row.count}) — e.g. ${row.sample}`);
    }
  }
  process.exit(1);
}

console.log(`Event map city coverage OK (${upcoming.length} upcoming listings checked).`);