/**
 * Correct city/country on curated premier events (source of events-runtime).
 * Run: npx tsx scripts/fix-premier-venue-fields.ts [--apply]
 */
import fs from 'node:fs';

const APPLY = process.argv.includes('--apply');
const path = 'content/events/sources/curated-events.json';

const FIXES: Record<string, { city: string; country: string; location: string }> = {
  'premier-affiliate-world-asia': {
    city: 'Bangkok',
    country: 'Thailand',
    location: 'Queen Sirikit National Convention Center area, Bangkok, Thailand',
  },
  'premier-digital-assets-week-hong-kong': {
    city: 'Hong Kong',
    country: 'Hong Kong',
    location: 'Victoria Dockside, 18 Salisbury Rd, Kowloon, Hong Kong',
  },
  'premier-money-motion': {
    city: 'Zagreb',
    country: 'Croatia',
    location: 'Zagreb Fair, 15 Avenija Dubrovnik, Zagreb, Grad Zagreb 10020, Croatia',
  },
  'premier-ftt-lending-london': {
    city: 'London',
    country: 'United Kingdom',
    location: 'etc.venues County Hall, Belvedere Rd, London SE1 7PB, United Kingdom',
  },
  'premier-6th-fintech-week-expo': {
    city: 'Paris',
    country: 'France',
    location: 'Paris, France',
  },
  'premier-wfis-vietnam': {
    city: 'Hanoi',
    country: 'Vietnam',
    location: 'Meliá Hanoi, Hanoi, Vietnam',
  },
  'premier-bitcoin-treasuries-conference-uk': {
    city: 'Bristol',
    country: 'United Kingdom',
    location: 'Bristol, United Kingdom',
  },
  'premier-money-expo-hong-kong': {
    city: 'Hong Kong',
    country: 'Hong Kong',
    location: 'Hopewell Hotel, 15 Kennedy Rd, Hong Kong Island, Hong Kong',
  },
  'premier-credit-collections-summit-asia': {
    city: 'Jakarta',
    country: 'Indonesia',
    location: '25hours Hotel Jakarta, Jakarta, Indonesia',
  },
  'premier-usa-fintech-conference': {
    city: 'Virtual',
    country: 'United States',
    location: 'Online (broadcast from the United States)',
  },
  'premier-ai-web3-healthcare-forum': {
    city: 'Virtual',
    country: 'United Arab Emirates',
    location: 'Online (GST, UTC+4)',
  },
};

const events = JSON.parse(fs.readFileSync(path, 'utf8')) as Array<Record<string, unknown> & { id: string }>;
let touched = 0;

for (const event of events) {
  const fix = FIXES[event.id];
  if (!fix) continue;
  event.city = fix.city;
  event.country = fix.country;
  event.location = fix.location;
  touched += 1;
  console.log(`fixed ${event.id} → ${fix.city}, ${fix.country}`);
}

if (!APPLY) {
  console.log(`Dry run: ${touched} events; pass --apply to write.`);
  process.exit(0);
}

fs.writeFileSync(path, `${JSON.stringify(events, null, 2)}\n`);
console.log(`Wrote ${touched} venue fixes to ${path}.`);