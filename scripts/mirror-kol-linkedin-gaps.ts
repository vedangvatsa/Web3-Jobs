#!/usr/bin/env tsx
/**
 * Mirror KOL portraits from LinkedIn og:image for rows missing on-disk PNGs.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Web3Kol } from '../src/lib/kol';
import { kolLocalAvatarPublicPath, resolveKolLocalAvatarPublicPath } from '../src/lib/kol';
import {
  downloadImageBuffer,
  fetchLinkedInOgImageUrl,
  isKnownBadKolAvatarBuffer,
  saveKolAvatarPng,
} from './lib/kol-avatar-mirror';

const KOLS_PATH = path.join(process.cwd(), 'content/kols.json');
const RUNTIME_PATH = path.join(process.cwd(), 'content/kols-runtime.json');
const OUT_DIR = path.join(process.cwd(), 'public/logo/kols');
const apply = process.argv.includes('--apply');

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  const targets = kols.filter((k) => !resolveKolLocalAvatarPublicPath(k.slug) && k.socialLinks?.linkedin);
  let ok = 0;
  let fail = 0;

  for (const kol of targets) {
    const og = await fetchLinkedInOgImageUrl(kol.socialLinks?.linkedin);
    if (!og) {
      fail += 1;
      console.warn('no og', kol.slug);
      continue;
    }
    const buf = await downloadImageBuffer(og);
    if (!buf || isKnownBadKolAvatarBuffer(buf)) {
      fail += 1;
      continue;
    }
    const out = path.join(OUT_DIR, `${kol.slug}.png`);
    if (apply && (await saveKolAvatarPng(out, buf))) {
      kol.faviconUrl = kolLocalAvatarPublicPath(kol.slug);
      ok += 1;
    } else if (!apply) {
      console.log('would save', kol.slug, og);
      ok += 1;
    } else {
      fail += 1;
    }
  }

  if (apply) {
    fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kols, null, 2)}\n`);
    fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  }
  console.log(JSON.stringify({ targets: targets.length, ok, fail, apply }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});