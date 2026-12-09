#!/usr/bin/env tsx
/**
 * Convert legacy `/logo/kols/*.webp` files to `.png`, update JSON faviconUrl, remove webp when safe.
 *
 *   npx tsx scripts/normalize-kol-avatars-to-png.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { kolLocalAvatarPublicPath, type Web3Kol } from '../src/lib/kol';

const KOLS_PATH = path.join(process.cwd(), 'content/kols.json');
const RUNTIME_PATH = path.join(process.cwd(), 'content/kols-runtime.json');
const OUT_DIR = path.join(process.cwd(), 'public/logo/kols');
const apply = process.argv.includes('--apply');

async function main() {
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  let converted = 0;
  let jsonUpdates = 0;
  let removedWebp = 0;

  for (const kol of kols) {
    const pngPath = path.join(OUT_DIR, `${kol.slug}.png`);
    const webpPath = path.join(OUT_DIR, `${kol.slug}.webp`);
    const publicPng = kolLocalAvatarPublicPath(kol.slug);

    if (!fs.existsSync(pngPath) && fs.existsSync(webpPath) && fs.statSync(webpPath).size > 80) {
      if (apply) {
        await sharp(webpPath).png().toFile(pngPath);
      }
      converted += 1;
    }

    if (apply && kol.faviconUrl !== publicPng) {
      if (fs.existsSync(pngPath) && fs.statSync(pngPath).size > 80) {
        kol.faviconUrl = publicPng;
        jsonUpdates += 1;
      }
    }

    if (apply && fs.existsSync(pngPath) && fs.statSync(pngPath).size > 80 && fs.existsSync(webpPath)) {
      fs.unlinkSync(webpPath);
      removedWebp += 1;
    }
  }

  if (apply) {
    fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kols, null, 2)}\n`);
    fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  }

  console.log(JSON.stringify({ converted, jsonUpdates, removedWebp, apply }, null, 2));
}

main();