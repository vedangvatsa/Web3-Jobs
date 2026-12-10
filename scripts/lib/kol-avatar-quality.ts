import crypto from 'node:crypto';
import fs from 'node:fs';
import sharp from 'sharp';
import { kolLocalAvatarFilePath, kolLocalAvatarPublicPath, type Web3Kol } from '../../src/lib/kol';
import { isKnownBadKolAvatarBuffer } from './kol-avatar-mirror';

/** Same palette as `scripts/generate-kol-placeholder-avatars.ts`. */
function placeholderColorsFromSlug(slug: string): { hue: number; sat: number; light: number } {
  const digest = crypto.createHash('sha1').update(slug).digest();
  return {
    hue: (digest[0] * 256 + digest[1]) % 360,
    sat: 48 + (digest[2] % 28),
    light: 34 + (digest[3] % 18),
  };
}

async function renderPlaceholderPng(slug: string, name: string): Promise<Buffer> {
  const initial = (name || slug).trim().charAt(0).toUpperCase() || '?';
  const { hue, sat, light } = placeholderColorsFromSlug(slug);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <rect width="256" height="256" rx="48" fill="hsl(${hue} ${sat}% ${light}%)"/>
  <text x="128" y="148" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="112" font-weight="700" fill="#ffffff">${initial}</text>
</svg>`;
  return sharp(Buffer.from(svg)).png({ compressionLevel: 3, effort: 1 }).toBuffer();
}

/** Letter-tile PNGs from `generate-kol-placeholder-avatars.ts` (exact bytes match). */
export async function isKolGeneratedLetterPlaceholder(slug: string, name: string, filePath: string): Promise<boolean> {
  if (!fs.existsSync(filePath)) return false;
  const onDisk = fs.readFileSync(filePath);
  if (isKnownBadKolAvatarBuffer(onDisk)) return true;
  const expected = await renderPlaceholderPng(slug, name);
  const a = crypto.createHash('sha1').update(onDisk).digest('hex');
  const b = crypto.createHash('sha1').update(expected).digest('hex');
  return a === b;
}

export type KolAvatarQualityIssue = 'missing_file' | 'letter_placeholder' | 'known_bad_bytes';

export async function auditKolAvatarQuality(kols: Web3Kol[]): Promise<{
  flagged: Array<{ slug: string; name: string; issues: KolAvatarQualityIssue[] }>;
}> {
  const flagged: Array<{ slug: string; name: string; issues: KolAvatarQualityIssue[] }> = [];

  for (const kol of kols) {
    const issues: KolAvatarQualityIssue[] = [];
    const file = kolLocalAvatarFilePath(kol.slug, 'png');
    const catalogued = kol.faviconUrl?.trim() === kolLocalAvatarPublicPath(kol.slug);

    if (!fs.existsSync(file)) {
      if (catalogued) issues.push('missing_file');
    } else {
      const buf = fs.readFileSync(file);
      if (isKnownBadKolAvatarBuffer(buf)) issues.push('known_bad_bytes');
      else if (await isKolGeneratedLetterPlaceholder(kol.slug, kol.name, file)) {
        issues.push('letter_placeholder');
      }
    }

    if (issues.length) flagged.push({ slug: kol.slug, name: kol.name, issues });
  }

  return { flagged };
}