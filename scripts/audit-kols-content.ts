#!/usr/bin/env tsx
/** Summarize KOL page content + social coverage in content/kols.json */
import fs from 'node:fs';
import path from 'node:path';

const KOLS_PATH = path.join(process.cwd(), 'content/kols.json');
const SLOP = /\b(delve|landscape|thought leader|passionate|exciting journey|spearhead|game.?changer|cutting.?edge|ecosystem builder|visionary|at the forefront|blockchain enthusiast|crypto enthusiast|web3 enthusiast)\b/i;
const OLD_BOILER = /Founded organizations listed in Crunchbase include/i;

type Kol = {
  slug: string;
  name: string;
  xHandle?: string;
  description?: string;
  shortDescription?: string;
  socialLinks?: { linkedin?: string; twitter?: string; crunchbase?: string };
};

function sentCount(t: string): number {
  return t.split(/[.!?]+\s+/).filter((s) => s.trim().length > 12).length;
}

function main(): void {
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Kol[];
  const n = kols.length;
  let ge400 = 0;
  let oneSentence = 0;
  let liAndX = 0;
  let slop = 0;
  let oldBoiler = 0;
  let zeroIcons = 0;
  for (const k of kols) {
    const d = k.description ?? '';
    if (d.length >= 400) ge400++;
    if (sentCount(d) <= 1) oneSentence++;
    const s = k.socialLinks ?? {};
    const hasX = Boolean(s.twitter || k.xHandle);
    if (s.linkedin && hasX) liAndX++;
    const icons = [s.linkedin, s.twitter, s.crunchbase].filter(Boolean).length;
    if (icons === 0) zeroIcons++;
    if (SLOP.test(d + (k.shortDescription ?? ''))) slop++;
    if (OLD_BOILER.test(d)) oldBoiler++;
  }
  const lens = kols.map((k) => (k.description ?? '').length).sort((a, b) => a - b);
  console.log(
    JSON.stringify(
      {
        total: n,
        pctDescriptionGe400: Math.round((1000 * ge400) / n) / 10,
        pctOneSentenceOrLess: Math.round((1000 * oneSentence) / n) / 10,
        pctLinkedinAndX: Math.round((1000 * liAndX) / n) / 10,
        pctZeroIconRow: Math.round((1000 * zeroIcons) / n) / 10,
        slopPhraseHits: slop,
        oldFoundedBoilerplate: oldBoiler,
        medianDescriptionLen: lens[Math.floor(n / 2)],
        p10DescriptionLen: lens[Math.floor(n / 10)],
        p90DescriptionLen: lens[Math.floor((9 * n) / 10)],
      },
      null,
      2,
    ),
  );
}

main();