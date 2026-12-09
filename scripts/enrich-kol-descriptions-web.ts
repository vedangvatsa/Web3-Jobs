#!/usr/bin/env tsx
/**
 * Web-enrich KOL descriptions (Wikipedia/Wikidata) with CSV paraphrase fallbacks.
 * Never removes profiles; writes progress for resume. Rate-limited batches.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CompanySocialLinks } from '../src/lib/company-socials';
import {
  buildKolNarrativeDescription,
  buildKolShortDescription,
  bestEffortNarrativeStub,
  kolDescriptionWordCount,
  meetsPageContentBar,
  type CsvPersonRow,
} from './lib/kol-description-build';
import { descriptionWordCount, MIN_KOL_DESCRIPTION_WORDS } from './lib/kol-description-words';
import { fetchPublicBioSnippets, sleep } from './lib/kol-web-sources';

const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const RUNTIME_PATH = path.join(ROOT, 'content/kols-runtime.json');
const SOURCES_PATH = path.join(ROOT, 'content/kols-import-sources.json');
const PROGRESS_PATH = path.join(ROOT, 'content/kols-enrichment-progress.json');
const RECEIPT_PATH = path.join(ROOT, 'content/kols-enrichment-receipt.json');

type Kol = {
  slug: string;
  name: string;
  xHandle: string;
  kolType: string;
  shortDescription: string;
  description: string;
  location: string;
  socialLinks: CompanySocialLinks;
};

type ProgressDoc = {
  version: 1;
  completed: Record<
    string,
    {
      confidence: 'web' | 'csv' | 'low-confidence';
      words: number;
      sourceUrls: string[];
      updatedAt: string;
    }
  >;
};

type SourcesDoc = Record<string, CsvPersonRow>;

function lookupSourceRow(slug: string, kol: Kol, sources: SourcesDoc): CsvPersonRow | undefined {
  if (sources[slug]) return sources[slug];
  const cb = kol.socialLinks.crunchbase?.toLowerCase();
  if (cb) return sources[`cb:${cb}`];
  return undefined;
}

function arg(n: string, f?: string) {
  const eq = process.argv.find((a) => a.startsWith(`--${n}=`));
  if (eq) return eq.slice(n.length + 3);
  const i = process.argv.indexOf(`--${n}`);
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1];
  return f;
}

const batchSize = Number(arg('batch-size', '50'));
const concurrency = Math.min(5, Math.max(1, Number(arg('concurrency', '3'))));
const delayMs = Number(arg('delay-ms', '350'));
const apply = process.argv.includes('--apply');
const forceAll = process.argv.includes('--all');

function loadProgress(): ProgressDoc {
  if (fs.existsSync(PROGRESS_PATH)) {
    return JSON.parse(fs.readFileSync(PROGRESS_PATH, 'utf8')) as ProgressDoc;
  }
  return { version: 1, completed: {} };
}

function saveProgress(p: ProgressDoc): void {
  fs.writeFileSync(PROGRESS_PATH, `${JSON.stringify(p, null, 2)}\n`);
}

async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

async function enrichOne(kol: Kol, row: CsvPersonRow | undefined, progress: ProgressDoc): Promise<{
  kol: Kol;
  meta: ProgressDoc['completed'][string];
}> {
  const prevWords = kolDescriptionWordCount(kol.description);
  const needsWeb = forceAll || prevWords < MIN_KOL_DESCRIPTION_WORDS;
  const sourceUrls: string[] = [];
  let supplemental: string[] = [];
  let confidence: 'web' | 'csv' | 'low-confidence' = prevWords >= MIN_KOL_DESCRIPTION_WORDS ? 'csv' : 'csv';

  if (needsWeb && row) {
    const hits = await fetchPublicBioSnippets(kol.name, row.primaryOrganization);
    for (const h of hits) {
      supplemental.push(h.text);
      sourceUrls.push(h.sourceUrl);
    }
    if (hits.length) confidence = 'web';
    await sleep(delayMs);
  }

  if (!row) {
    const stub = bestEffortNarrativeStub({
      fullName: kol.name,
      crunchbaseUrl: kol.socialLinks.crunchbase ?? '',
      jobTitle: '',
      primaryOrganization: '',
      linkedin: kol.socialLinks.linkedin ?? '',
      twitter: kol.socialLinks.twitter ?? '',
      location: kol.location,
      shortDescription: '',
      fullDescription: kol.description,
      foundedOrgs: '',
      investments: '',
    });
    return {
      kol: {
        ...kol,
        description: stub,
        shortDescription: kol.shortDescription || stub.split(/(?<=[.!?])\s+/)[0],
      },
      meta: {
        confidence: 'low-confidence',
        words: kolDescriptionWordCount(stub),
        sourceUrls: [],
        updatedAt: new Date().toISOString(),
      },
    };
  }

  let description = buildKolNarrativeDescription(row, { supplementalTexts: supplemental });
  if (!meetsPageContentBar(description, kol.shortDescription)) {
    description = bestEffortNarrativeStub(row, description);
    confidence = sourceUrls.length ? 'web' : 'low-confidence';
  } else if (sourceUrls.length) {
    confidence = 'web';
  }

  let shortDescription = buildKolShortDescription(description, row);
  let words = kolDescriptionWordCount(description);
  if (words < prevWords || words < MIN_KOL_DESCRIPTION_WORDS) {
    description = kol.description;
    shortDescription = kol.shortDescription;
    words = prevWords;
    confidence = words >= MIN_KOL_DESCRIPTION_WORDS ? 'csv' : 'low-confidence';
  } else if (words < MIN_KOL_DESCRIPTION_WORDS) {
    confidence = 'low-confidence';
  }

  return {
    kol: { ...kol, description, shortDescription },
    meta: {
      confidence,
      words,
      sourceUrls,
      updatedAt: new Date().toISOString(),
    },
  };
}

async function main(): Promise<void> {
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Kol[];
  const sources: SourcesDoc = fs.existsSync(SOURCES_PATH)
    ? (JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf8')) as SourcesDoc)
    : {};
  const progress = loadProgress();

  const candidates = kols.filter((k) => {
    if (forceAll) return !progress.completed[k.slug];
    const w = kolDescriptionWordCount(k.description);
    if (w < MIN_KOL_DESCRIPTION_WORDS) return !progress.completed[k.slug];
    return false;
  });

  const batch = candidates.slice(0, batchSize);
  let webEnriched = 0;
  let lowConfidence = 0;

  const results = await mapPool(batch, concurrency, async (kol) => {
    const row = lookupSourceRow(kol.slug, kol, sources);
    return enrichOne(kol, row, progress);
  });

  const bySlug = new Map(kols.map((k) => [k.slug, k]));
  for (const { kol, meta } of results) {
    bySlug.set(kol.slug, kol);
    progress.completed[kol.slug] = meta;
    if (meta.sourceUrls.length) webEnriched += 1;
    if (meta.confidence === 'low-confidence') lowConfidence += 1;
  }

  const updated = kols.map((k) => bySlug.get(k.slug) ?? k);
  const words = updated.map((k) => descriptionWordCount(k.description));
  const ge100 = words.filter((w) => w >= MIN_KOL_DESCRIPTION_WORDS).length;
  const needingWeb = updated.filter((k) => kolDescriptionWordCount(k.description) < MIN_KOL_DESCRIPTION_WORDS).length;

  const neededWebEnrichment = updated.filter(
    (k) => kolDescriptionWordCount(k.description) < MIN_KOL_DESCRIPTION_WORDS,
  ).length;
  const sortedWords = [...words].sort((a, b) => a - b);
  const receipt = {
    batchProcessed: batch.length,
    remainingCandidates: candidates.length - batch.length,
    totalKols: updated.length,
    countAtOrAbove100Words: ge100,
    pctAtOrAbove100Words: Math.round((1000 * ge100) / updated.length) / 10,
    needingWebEnrichment: needingWeb,
    neededWebEnrichment,
    webEnrichedThisBatch: webEnriched,
    lowConfidenceThisBatch: lowConfidence,
    minWords: sortedWords[0] ?? 0,
    medianWords: sortedWords[Math.floor(sortedWords.length / 2)] ?? 0,
  };

  console.log(JSON.stringify(receipt, null, 2));

  if (apply) {
    fs.writeFileSync(KOLS_PATH, `${JSON.stringify(updated, null, 2)}\n`);
    fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(updated, null, 2)}\n`);
    saveProgress(progress);
    fs.writeFileSync(RECEIPT_PATH, `${JSON.stringify({ ...receipt, lastRun: new Date().toISOString() }, null, 2)}\n`);
  } else {
    console.log('\nDry run. Pass --apply to write kols.json and progress.');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});