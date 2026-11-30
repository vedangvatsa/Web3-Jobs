import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const client = fs.readFileSync(
  path.join(process.cwd(), 'src/components/dashboard/dashboard-client.tsx'),
  'utf-8'
);
const page = fs.readFileSync(path.join(process.cwd(), 'src/app/dashboard/page.tsx'), 'utf-8');

assert.ok(!/\bLive\b/.test(client), 'dashboard-client must not use Live badge');
assert.ok(!/Telemetry Live/i.test(client));
assert.ok(!/real-time/i.test(client));
assert.ok(!/real-time/i.test(page));
assert.ok(!/\|\| '\$/.test(client), 'dashboard-client must not use hardcoded dollar fallbacks');
assert.ok(!/303M\+/.test(client));
assert.ok(!/\bATH\b/.test(client));
assert.ok(!/Visa AI/i.test(client));
assert.ok(!/97\.6%/.test(client), 'bot filter bar must read from JSON, not hardcoded 97.6%');
assert.ok(!/bg-primary\/10/.test(client), 'no marketing symbol pills');
assert.ok(!/bg-rose-500\/10/.test(client), 'no rose accent pills on dashboard');
assert.ok(!/Market Dominance/i.test(client));
assert.ok(!/Organic Signal/i.test(client));
assert.ok(!/Wash \/ Bot/i.test(client));

console.log('Dashboard copy checks OK');