import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import { firstCbdcHttpsUrl, hasCbdcHttpsSource } from '../src/lib/cbdc-source';

const catalog = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'content/cbdc-catalog.json'), 'utf-8')
) as CbdcProfile[];

for (const row of catalog) {
  const url = firstCbdcHttpsUrl(row.announcementLink, row.whitepaperLink);
  assert.ok(url, `${row.slug}: missing https announcementLink or whitepaperLink`);
  assert.ok(
    hasCbdcHttpsSource(row.announcementLink, row.whitepaperLink),
    `${row.slug}: primary source must be https (got ${url})`
  );
}

console.log(`CBDC primary sources OK (${catalog.length} rows, all https)`);