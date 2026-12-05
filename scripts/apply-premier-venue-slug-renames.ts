/**
 * One-off: rename misleading premier event slugs and register 301 aliases.
 * Run: npx tsx scripts/apply-premier-venue-slug-renames.ts [--apply]
 */
import fs from 'node:fs';

const APPLY = process.argv.includes('--apply');

const PLAN: Array<[eventId: string, newSlug: string]> = [
  ['premier-affiliate-world-asia', 'affiliate-world-asia-2026'],
  ['premier-digital-assets-week-hong-kong', 'digital-assets-week-hong-kong-2027'],
  ['premier-ftt-lending-london', 'ftt-lending-london-2027'],
  ['premier-6th-fintech-week-expo', 'fintech-week-expo-paris-2027'],
  ['premier-wfis-vietnam', 'wfis-vietnam-2027'],
  ['premier-bitcoin-treasuries-conference-uk', 'bitcoin-treasuries-conference-uk-2027'],
  ['premier-money-expo-hong-kong', 'money-expo-hong-kong-2027'],
  ['premier-credit-collections-summit-asia', 'credit-collections-summit-asia-2027'],
  ['premier-usa-fintech-conference', 'usa-fintech-conference-2027'],
  ['premier-ai-web3-healthcare-forum', 'ai-web3-healthcare-forum-2026'],
];

const historyPath = 'content/event-slug-history.json';
const migrationsPath = 'content/events/slug-migrations.json';

const history = JSON.parse(fs.readFileSync(historyPath, 'utf8')) as Record<
  string,
  { slug: string; aliases?: string[]; canonicalId?: string }
>;
const migrations = JSON.parse(fs.readFileSync(migrationsPath, 'utf8')) as Record<string, string>;

const changes: Array<{ id: string; from: string; to: string }> = [];

for (const [id, newSlug] of PLAN) {
  const record = history[id];
  if (!record?.slug) {
    console.warn(`Skip ${id}: no history slug`);
    continue;
  }
  const oldSlug = record.slug.toLowerCase();
  if (oldSlug === newSlug) continue;
  changes.push({ id, from: oldSlug, to: newSlug });
  const aliases = new Set([...(record.aliases || []), oldSlug]);
  for (const [key, value] of Object.entries(migrations)) {
    if (value === oldSlug) aliases.add(key);
  }
  aliases.delete(newSlug);
  record.slug = newSlug;
  record.aliases = [...aliases].sort();
  migrations[oldSlug] = newSlug;
}

const sortedMigrations = Object.fromEntries(
  Object.entries(migrations).sort(([a], [b]) => a.localeCompare(b)),
);

console.log(JSON.stringify(changes, null, 2));

if (!APPLY) {
  console.log('Dry run; pass --apply to write history and migrations.');
  process.exit(0);
}

fs.writeFileSync(historyPath, `${JSON.stringify(history, null, 2)}\n`);
fs.writeFileSync(migrationsPath, `${JSON.stringify(sortedMigrations, null, 2)}\n`);
console.log(`Updated ${changes.length} event slugs.`);