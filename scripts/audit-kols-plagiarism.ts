#!/usr/bin/env tsx
/** Flag KOL descriptions with sentences too close to Crunchbase import bios. */
import fs from 'node:fs';
import path from 'node:path';
import type { CsvPersonRow } from './lib/kol-description-build';
import {
  findVerbatimInDescription,
  importSourceSentences,
  VERBATIM_MIN_SHARED_WORD_RUN,
  VERBATIM_MIN_TOKEN_OVERLAP,
} from './lib/kol-plagiarism';

const KOLS_PATH = path.join(process.cwd(), 'content/kols.json');
const SOURCES_PATH = path.join(process.cwd(), 'content/kols-import-sources.json');

type Kol = { slug: string; name: string; description?: string };

function main(): void {
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Kol[];
  const sources = JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf8')) as Record<string, CsvPersonRow>;

  const flagged: Array<{ slug: string; hits: number; sample: string }> = [];
  let totalHits = 0;

  for (const kol of kols) {
    const row = sources[kol.slug];
    const description = kol.description?.trim() || '';
    if (!row || !description) continue;
    const corpus = importSourceSentences(row);
    if (!corpus.length) continue;
    const hits = findVerbatimInDescription(description, corpus);
    if (hits.length) {
      totalHits += hits.length;
      flagged.push({
        slug: kol.slug,
        hits: hits.length,
        sample: hits[0].sentence.slice(0, 140),
      });
    }
  }

  flagged.sort((a, b) => b.hits - a.hits || a.slug.localeCompare(b.slug));

  console.log(
    JSON.stringify(
      {
        totalKols: kols.length,
        slugsWithVerbatimSentences: flagged.length,
        verbatimSentenceHits: totalHits,
        thresholds: {
          minSharedWordRun: VERBATIM_MIN_SHARED_WORD_RUN,
          minTokenOverlap: VERBATIM_MIN_TOKEN_OVERLAP,
        },
        worst: flagged.slice(0, 25),
      },
      null,
      2,
    ),
  );

  if (flagged.length > 0) process.exit(1);
}

main();
