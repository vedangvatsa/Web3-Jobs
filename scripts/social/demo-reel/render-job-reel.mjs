#!/usr/bin/env node
/**
 * Render a 9:16 job Reel with the same plain typography as catalog videos
 * (white background, Inter, no generated imagery). Requires Playwright + ffmpeg.
 *
 *   node scripts/social/demo-reel/render-job-reel.mjs
 *   node scripts/social/demo-reel/render-job-reel.mjs --company "Uniswap Labs" --title "Protocol Engineer" --facts "Remote"
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.dirname(fileURLToPath(import.meta.url));
const kind = arg('kind', 'job');
const templates = { job: 'job-reel-template.html', event: 'event-reel-template.html', grant: 'grant-reel-template.html' };
const template = path.join(root, templates[kind] || templates.job);
const basename = `sample-${kind}-reel`;
const outDir = root;
const durationMs = 5200;

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const query = new URLSearchParams({
  company: arg('company', 'Stripe'),
  title: arg('title', 'Account Executive, Product Sales · Crypto'),
  facts: arg('facts', 'SF, NYC'),
});

const url = `file://${template}?${query}`;

const browser = await chromium.launch();
const videoDir = path.join(outDir, '.video-capture');
fs.mkdirSync(videoDir, { recursive: true });
const context = await browser.newContext({
  viewport: { width: 1080, height: 1920 },
  recordVideo: { dir: videoDir, size: { width: 1080, height: 1920 } },
});
const page = await context.newPage();
await page.goto(url);
await page.waitForTimeout(durationMs);
const capture = await page.video().path();
await context.close();
await browser.close();

const webm = path.join(outDir, `${basename}.webm`);
const mp4 = path.join(outDir, `${basename}.mp4`);
fs.renameSync(capture, webm);

const encode = spawnSync('ffmpeg', [
  '-y', '-i', webm,
  '-an',
  '-c:v', 'libx264',
  '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart',
  '-crf', '20',
  mp4,
], { stdio: 'inherit' });
if (encode.status !== 0) process.exit(encode.status || 1);

spawnSync('ffmpeg', ['-y', '-sseof', '-0.05', '-i', mp4, '-vframes', '1', path.join(outDir, `${basename}-end.png`)], { stdio: 'ignore' });
console.log(JSON.stringify({ webm, mp4, poster: path.join(outDir, `${basename}-end.png`), durationSec: durationMs / 1000 }, null, 2));