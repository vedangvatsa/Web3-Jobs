import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import {
  buildCbdcOverview,
  getCbdcDisplayCurrency,
  isGenericCbdcCurrencyName,
  isPollutedCbdcOverview,
  isThinCbdcOverview,
} from '../src/lib/cbdc-display';

const catalog = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'content', 'cbdc-catalog.json'), 'utf-8')
) as CbdcProfile[];

let thinGoals = 0;
let genericNames = 0;

for (const row of catalog) {
  assert.ok(row.slug, `missing slug for id ${row.id}`);
  assert.ok(row.country, `missing country for ${row.slug}`);
  assert.ok(row.centralBank, `missing central bank for ${row.slug}`);

  const overview = buildCbdcOverview(row);
  assert.ok(overview.length >= 80, `${row.slug}: overview too short`);
  assert.ok(!isPollutedCbdcOverview(row.goals || ''), `${row.slug}: polluted stored goals`);

  if (isThinCbdcOverview(row.goals)) thinGoals++;
  if (isGenericCbdcCurrencyName(row.digitalCurrency)) genericNames++;

  const display = getCbdcDisplayCurrency(row);
  assert.ok(!isGenericCbdcCurrencyName(display), `${row.slug}: display name still generic`);
}

assert.ok(thinGoals <= Math.ceil(catalog.length * 0.15), `too many thin goals: ${thinGoals}/${catalog.length}`);
assert.equal(genericNames, 0, `generic digitalCurrency rows: ${genericNames}`);

console.log(`CBDC catalog quality OK (${catalog.length} rows, thin stored goals: ${thinGoals})`);