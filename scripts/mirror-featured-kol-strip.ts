#!/usr/bin/env tsx
/**
 * Mirror the six KOLs shown on `KolStrip` to public/logo/kols/{slug}.webp.
 * Uses X profile APIs (vxtwitter/fxtwitter); unavatar is not used by default.
 *
 *   npx tsx scripts/mirror-featured-kol-strip.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { KOL_FEATURED_STRIP } from '../src/lib/kol-featured-strip';
import { downloadImageBuffer, fetchXProfileImageUrl, saveKolAvatarWebp } from './lib/kol-avatar-mirror';

const OUT_DIR = path.join(process.cwd(), 'public/logo/kols');

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const failures: string[] = [];

  for (const kol of KOL_FEATURED_STRIP) {
    const out = path.join(OUT_DIR, `${kol.slug}.webp`);
    if (fs.existsSync(out) && fs.statSync(out).size > 200) {
      console.log(`skip\t${kol.slug}`);
      continue;
    }
    const imgUrl = await fetchXProfileImageUrl(kol.xHandle);
    if (!imgUrl) {
      failures.push(kol.slug);
      console.warn(`no-url\t${kol.slug}\t${kol.xHandle}`);
      continue;
    }
    const buf = await downloadImageBuffer(imgUrl);
    if (!buf || !(await saveKolAvatarWebp(out, buf))) {
      failures.push(kol.slug);
      console.warn(`save-fail\t${kol.slug}`);
      continue;
    }
    console.log(`ok\t${kol.slug}\t${fs.statSync(out).size}`);
  }

  if (failures.length) {
    process.exitCode = 1;
    console.error('Failed:', failures.join(', '));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});