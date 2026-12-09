#!/usr/bin/env tsx
/** Rebuild kols.json descriptions from kols-import-sources.json (no CSV re-stream). */
import fs from 'node:fs';
import path from 'node:path';
import { buildKolNarrativeDescription, buildKolShortDescription, type CsvPersonRow } from './lib/kol-description-build';
import { descriptionWordCount, MIN_KOL_DESCRIPTION_WORDS } from './lib/kol-description-words';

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

function normHandle(h: string): string {
  return (h || '').replace(/^@/, '').trim().toLowerCase().replace(/_/g, '');
}

function resolveEnrichment(slug: string, name: string, xHandle?: string): string | undefined {
  const direct = enrichments[slug]?.trim();
  if (direct) return direct;
  const handleKey = normHandle(xHandle || '');
  if (handleKey && enrichments[handleKey]?.trim()) return enrichments[handleKey].trim();
  const slugCompact = slug.toLowerCase().replace(/[^a-z0-9]/g, '');
  const nameCompact = name.toLowerCase().replace(/[^a-z]/g, '');
  for (const [key, text] of Object.entries(enrichments)) {
    const keyCompact = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (keyCompact === nameCompact) return text.trim();
    if (slugCompact.length >= 6 && (keyCompact === slugCompact || keyCompact.startsWith(slugCompact))) {
      return text.trim();
    }
  }
  return undefined;
}

const ENRICHMENT_ONLY_SLUGS = new Set(['cz', 'saylor', 'vitalik']);

function applyEnrichmentDescription(kol: Kol, enrichment: string): void {
  const text = enrichment.trim();
  kol.description = text;
  const first = text.split(/\n\n+/)[0]?.trim() || text;
  kol.shortDescription = first.length > 200 ? `${first.slice(0, 197)}...` : first;
}

for (const kol of kols) {
  const row = sources[kol.slug];
  if (!row) continue;
  const enrichment = resolveEnrichment(kol.slug, kol.name as string, kol.xHandle as string | undefined);
  if (ENRICHMENT_ONLY_SLUGS.has(kol.slug) && enrichment) {
    applyEnrichmentDescription(kol, enrichment);
    continue;
  }
  kol.description = buildKolNarrativeDescription(
    row,
    enrichment ? { supplementalTexts: [enrichment] } : undefined,
  );
  kol.shortDescription = buildKolShortDescription(kol.description, row);
}

const failures: Array<{ slug: string; words: number }> = [];
for (const kol of kols) {
  const wc = descriptionWordCount(kol.description);
  if (wc < MIN_KOL_DESCRIPTION_WORDS) failures.push({ slug: kol.slug, words: wc });
}

const report = { rebuilt: kols.length, apply, belowMinWords: failures.length, failures };
console.log(JSON.stringify(report, null, 2));

const FAIL_PATH = path.join(ROOT, 'content/kol-narrative-failures.json');
if (apply) {
  fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  fs.writeFileSync(FAIL_PATH, `${JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), ...report }, null, 2)}\n`);
}