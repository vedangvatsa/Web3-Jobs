#!/usr/bin/env tsx
/**
 * Last resort: solid initial-letter avatars for KOLs still missing `/logo/kols/*` on disk.
 * Better than broken remote URLs on production cards.
 *
 *   npx tsx scripts/generate-kol-placeholder-avatars.ts [--apply]
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {
  kolLocalAvatarPublicPath,
  resolveKolLocalAvatarPublicPath,
  type Web3Kol,
} from '../src/lib/kol';

const KOLS_PATH = path.join(process.cwd(), 'content/kols.json');
const RUNTIME_PATH = path.join(process.cwd(), 'content/kols-runtime.json');
const OUT_DIR = path.join(process.cwd(), 'public/logo/kols');
const apply = process.argv.includes('--apply');

function placeholderColorsFromSlug(slug: string): { hue: number; sat: number; light: number } {
  const digest = crypto.createHash('sha1').update(slug).digest();
  return {
    hue: (digest[0] * 256 + digest[1]) % 360,
    sat: 48 + (digest[2] % 28),
    light: 34 + (digest[3] % 18),
  };
}

async function renderPlaceholder(slug: string, name: string, outPath: string): Promise<void> {
  const initial = (name || slug).trim().charAt(0).toUpperCase() || '?';
  const { hue, sat, light } = placeholderColorsFromSlug(slug);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <rect width="256" height="256" rx="48" fill="hsl(${hue} ${sat}% ${light}%)"/>
  <text x="128" y="148" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="112" font-weight="700" fill="#ffffff">${initial}</text>
</svg>`;
  await sharp(Buffer.from(svg)).png({ compressionLevel: 3, effort: 1 }).toFile(outPath);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  const missing = kols.filter((k) => !resolveKolLocalAvatarPublicPath(k.slug));
  let created = 0;
  for (const kol of missing) {
    const outPath = path.join(OUT_DIR, `${kol.slug}.png`);
    await renderPlaceholder(kol.slug, kol.name, outPath);
    if (apply) kol.faviconUrl = kolLocalAvatarPublicPath(kol.slug);
    created += 1;
  }
  if (apply) {
    fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kols, null, 2)}\n`);
    fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  }
  console.log(JSON.stringify({ missing: missing.length, created, apply }, null, 2));
}

main();