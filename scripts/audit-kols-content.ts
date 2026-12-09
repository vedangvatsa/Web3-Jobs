#!/usr/bin/env tsx
/** Summarize KOL page content + social coverage in content/kols.json */
import fs from 'node:fs';
import path from 'node:path';
import { descriptionWordCount, MIN_KOL_DESCRIPTION_WORDS } from './lib/kol-description-words';

const KOLS_PATH = path.join(process.cwd(), 'content/kols.json');
const SLOP = /\b(delve|landscape|thought leader|passionate|exciting journey|spearhead|game.?changer|cutting.?edge|ecosystem builder|visionary|at the forefront|blockchain enthusiast|crypto enthusiast|web3 enthusiast)\b/i;
const OLD_BOILER = /Founded organizations listed in Crunchbase include/i;
const META_BOILER =
  /\b(CSV|Crunchbase people export|structured fields|summarizes public|on record:|Location data points|Investment names in the|This page summarizes)\b/i;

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
  let metaBoiler = 0;
  let zeroIcons = 0;
  let thin = 0;
  let below100Words = 0;
  let shortEqualsDesc = 0;
  let minWords = Number.POSITIVE_INFINITY;
  const wordLens: number[] = [];
  for (const k of kols) {
    const d = k.description ?? '';
    const short = k.shortDescription ?? '';
    const wc = descriptionWordCount(d);
    wordLens.push(wc);
    if (wc < minWords) minWords = wc;
    if (wc < MIN_KOL_DESCRIPTION_WORDS) below100Words++;
    if (d.length >= 400) ge400++;
    if (d.length < 80 || (sentCount(d) < 1 && d.length < 140) || wc < MIN_KOL_DESCRIPTION_WORDS) thin++;
    if (short.trim() === d.trim() || short.trim().toLowerCase().slice(0, 160) === d.trim().toLowerCase().slice(0, 160)) {
      shortEqualsDesc++;
    }
    if (sentCount(d) <= 1) oneSentence++;
    const s = k.socialLinks ?? {};
    const hasX = Boolean(s.twitter || k.xHandle);
    if (s.linkedin && hasX) liAndX++;
    const icons = [s.linkedin, s.twitter, s.crunchbase].filter(Boolean).length;
    if (icons === 0) zeroIcons++;
    if (SLOP.test(d + (k.shortDescription ?? ''))) slop++;
    if (OLD_BOILER.test(d)) oldBoiler++;
    if (META_BOILER.test(d)) metaBoiler++;
  }
  const lens = kols.map((k) => (k.description ?? '').length).sort((a, b) => a - b);
  wordLens.sort((a, b) => a - b);
  if (!Number.isFinite(minWords)) minWords = 0;
  console.log(
    JSON.stringify(
      {
        total: n,
        minDescriptionWords: minWords,
        pctBelow100Words: Math.round((1000 * below100Words) / n) / 10,
        medianDescriptionWords: wordLens[Math.floor(n / 2)] ?? 0,
        pctDescriptionGe400: Math.round((1000 * ge400) / n) / 10,
        pctOneSentenceOrLess: Math.round((1000 * oneSentence) / n) / 10,
        pctLinkedinAndX: Math.round((1000 * liAndX) / n) / 10,
        pctZeroIconRow: Math.round((1000 * zeroIcons) / n) / 10,
        slopPhraseHits: slop,
        thinPages: thin,
        shortEqualsDescription: shortEqualsDesc,
        oldFoundedBoilerplate: oldBoiler,
        metaDescriptionBoilerplate: metaBoiler,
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