#!/usr/bin/env tsx
/** Rebuild kols.json descriptions from kols-import-sources.json (no CSV re-stream). */
import fs from 'node:fs';
import path from 'node:path';
import { buildKolNarrativeDescription, buildKolShortDescription, type CsvPersonRow } from './lib/kol-description-build';

const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const RUNTIME_PATH = path.join(ROOT, 'content/kols-runtime.json');
const SOURCES_PATH = path.join(ROOT, 'content/kols-import-sources.json');
const ENRICHMENTS_PATH = path.join(ROOT, 'content/kol-enrichments.json');

type Kol = { slug: string; description: string; shortDescription: string; [k: string]: unknown };

const apply = process.argv.includes('--apply');
const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Kol[];
const sources = JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf8')) as Record<string, CsvPersonRow>;
const enrichments = fs.existsSync(ENRICHMENTS_PATH)
  ? (JSON.parse(fs.readFileSync(ENRICHMENTS_PATH, 'utf8')) as Record<string, string>)
  : {};

for (const kol of kols) {
  const row = sources[kol.slug];
  if (!row) continue;
  const supplemental = enrichments[kol.slug]?.trim();
  kol.description = buildKolNarrativeDescription(row, supplemental ? { supplementalTexts: [supplemental] } : undefined);
  kol.shortDescription = buildKolShortDescription(kol.description, row);
}

console.log(JSON.stringify({ rebuilt: kols.length, apply }, null, 2));
if (apply) {
  fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kols, null, 2)}\n`);
}