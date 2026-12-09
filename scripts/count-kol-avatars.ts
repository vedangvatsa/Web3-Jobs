#!/usr/bin/env tsx
import fs from 'node:fs';
import path from 'node:path';
import { kolAvatarSources, kolAvatarUrl } from '../src/lib/kol';
import type { Web3Kol } from '../src/lib/kol';

const KOLS_PATH = path.join(process.cwd(), 'content/kols.json');

function main() {
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  let nonNull = 0;
  let withStoredFavicon = 0;
  let withFallback = 0;
  let withX = 0;
  let withLinkedInOnly = 0;

  for (const kol of kols) {
    const handle = kol.xHandle.replace(/^@/, '').trim();
    const normalized = { ...kol, xHandle: handle };
    if (kol.faviconUrl?.trim()) withStoredFavicon += 1;
    if (kolAvatarUrl(normalized)) nonNull += 1;
    const { logoSrc, faviconUrl } = kolAvatarSources(normalized);
    if (faviconUrl) withFallback += 1;
    if (logoSrc?.includes('unavatar.io/x/')) withX += 1;
    if (logoSrc?.includes('unavatar.io/linkedin/') && !handle) withLinkedInOnly += 1;
  }

  console.log(
    JSON.stringify(
      {
        total: kols.length,
        kolAvatarUrlNonNull: nonNull,
        storedFaviconUrl: withStoredFavicon,
        withSecondaryFallback: withFallback,
        primaryUnavatarX: withX,
        primaryLinkedInOnly: withLinkedInOnly,
        initialsExpected: kols.length - nonNull,
      },
      null,
      2,
    ),
  );
}

main();