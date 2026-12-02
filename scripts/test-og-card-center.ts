/**
 * Flat OG cards must sit in the middle of the 1200×630 canvas.
 * Satori padding + a fixed 1120×550 child shifts the card down-right.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';

const ROOT = process.cwd();
const BG = { r: 241, g: 245, b: 249 };

async function cardMargins(file: string): Promise<{ left: number; right: number; top: number; bottom: number }> {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * channels;
      if (
        Math.abs(data[i] - BG.r) < 12 &&
        Math.abs(data[i + 1] - BG.g) < 12 &&
        Math.abs(data[i + 2] - BG.b) < 12
      ) {
        continue;
      }
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  assert.ok(maxX >= 0, `${file} has no card pixels`);
  return {
    left: minX,
    right: width - 1 - maxX,
    top: minY,
    bottom: height - 1 - maxY,
  };
}

function assertCentered(file: string, margins: { left: number; right: number; top: number; bottom: number }) {
  const { left, right, top, bottom } = margins;
  assert.ok(Math.abs(left - right) <= 2, `${file} horizontal frame ${left} vs ${right}`);
  assert.ok(Math.abs(top - bottom) <= 2, `${file} vertical frame ${top} vs ${bottom}`);
  assert.ok(left >= 36 && left <= 44, `${file} expected ~40px frame, got left=${left}`);
  assert.ok(top >= 36 && top <= 44, `${file} expected ~40px frame, got top=${top}`);
}

/** Programme cards with no #f1f5f9 frame (full-bleed white) are excluded from centering checks. */
const FRAMED_CBDC_SAMPLES = ['digital-euro.png', 'jam-dex.png', 'sand-dollar.png'];

const samples = [
  path.join(ROOT, 'public/og/pages/grants.png'),
  path.join(ROOT, 'public/og/pages/cbdcs.png'),
  path.join(ROOT, 'public/og/pages/events.png'),
  ...FRAMED_CBDC_SAMPLES.map((name) => path.join(ROOT, 'public/og/cbdcs', name)),
  path.join(ROOT, 'public/og/jobs/eng892.png'),
  path.join(ROOT, 'public/og/companies/venice-ai.png'),
].filter((file): file is string => fs.existsSync(file));

test('OG cards sit in the middle of the 1200×630 canvas', async () => {
  assert.ok(samples.length >= 3, 'need page, job, and CBDC samples');
  for (const file of samples) {
    assertCentered(file, await cardMargins(file));
  }
});
