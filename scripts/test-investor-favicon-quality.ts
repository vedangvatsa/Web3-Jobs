#!/usr/bin/env tsx
/**
 * CI gate: no investor `/logo/investors/*.png` may be the known gstatic generic globe.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  KNOWN_BAD_INVESTOR_FAVICON_MD5,
  isKnownBadInvestorFaviconFile,
} from '../src/lib/investor-favicon-quality';
const ROOT = process.cwd();
const INVESTORS_DIR = path.join(ROOT, 'public/logo/investors');

function main() {
  const badFiles: string[] = [];
  if (fs.existsSync(INVESTORS_DIR)) {
    for (const name of fs.readdirSync(INVESTORS_DIR)) {
      if (!name.endsWith('.png')) continue;
      const file = path.join(INVESTORS_DIR, name);
      if (isKnownBadInvestorFaviconFile(file)) badFiles.push(name);
    }
  }

  const report = {
    knownBadMd5: KNOWN_BAD_INVESTOR_FAVICON_MD5,
    badInvestorPngCount: badFiles.length,
    sampleBad: badFiles.slice(0, 20),
  };
  console.log(JSON.stringify(report, null, 2));

  if (badFiles.length > 0) {
    console.error(`investor favicon quality: ${badFiles.length} placeholder PNG(s) under public/logo/investors`);
    process.exit(1);
  }
}

main();