/** Overlap checks: KOL narratives must paraphrase Crunchbase import bios, not copy them. */
import type { CsvPersonRow } from './kol-description-build';

export const VERBATIM_MIN_SHARED_WORD_RUN = 10;
export const VERBATIM_MIN_TOKEN_OVERLAP = 0.68;

const STOP = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'but',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'as',
  'by',
  'with',
  'from',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'has',
  'have',
  'had',
  'he',
  'she',
  'they',
  'his',
  'her',
  'their',
  'that',
  'this',
  'it',
  'who',
  'which',
]);

function collapseWs(s: string) {
  return s.replace(/\s+/g, ' ').trim();
}

export function normSnippet(s: string) {
  return collapseWs(s)
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\bthe\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

export function maxSharedWordRun(a: string, b: string): number {
  const wa = collapseWs(a).toLowerCase().split(/\s+/);
  const wb = collapseWs(b).toLowerCase().split(/\s+/);
  let best = 0;
  for (let i = 0; i < wa.length; i++) {
    for (let j = 0; j < wb.length; j++) {
      let k = 0;
      while (i + k < wa.length && j + k < wb.length && wa[i + k] === wb[j + k]) k++;
      if (k > best) best = k;
    }
  }
  return best;
}

export function contentTokens(s: string): string[] {
  return collapseWs(s)
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
}

export function tokenOverlapRatio(a: string, b: string): number {
  const ta = contentTokens(a);
  const tb = contentTokens(b);
  if (!ta.length || !tb.length) return 0;
  const setB = new Set(tb);
  let inter = 0;
  for (const w of ta) if (setB.has(w)) inter++;
  return inter / Math.min(ta.length, tb.length);
}

function isTruncatedCrunchbaseSnippet(s: string): boolean {
  return /\.{3}|…/.test(s);
}

function mergeImportBio(row: CsvPersonRow): string {
  const full = collapseWs(row.fullDescription || '');
  const short = collapseWs(row.shortDescription || '');
  if (full.length >= 60) {
    if (
      short.length >= 30 &&
      !isTruncatedCrunchbaseSnippet(short) &&
      !full.toLowerCase().includes(short.toLowerCase().slice(0, 50))
    ) {
      return collapseWs(`${full} ${short}`);
    }
    return full;
  }
  return short.length >= 30 && !isTruncatedCrunchbaseSnippet(short) ? short : full;
}

export function importSourceSentences(row: CsvPersonRow): string[] {
  const bio = mergeImportBio(row);
  const out: string[] = [];
  for (const raw of bio.split(/(?<=[.!?])\s+/)) {
    const s = collapseWs(raw);
    if (s.length >= 18 && !isTruncatedCrunchbaseSnippet(s)) out.push(s);
  }
  return out;
}

export type VerbatimMatch = {
  sentence: string;
  source: string;
  sharedRun: number;
  tokenOverlap: number;
};

function isAllowedFactualParaphrase(sentence: string, source: string): boolean {
  const s = sentence.toLowerCase();
  const src = source.toLowerCase();
  if (/\b(attended|studied at|graduated)\b/.test(src) && /\b(formal training includes|coursework at|education at)\b/.test(s)) {
    return true;
  }
  if (/\bpreviously worked at\b/.test(src) && /\b(earlier in his career|earlier held a role)\b/.test(s)) {
    return true;
  }
  if (/\bone of the earliest\b/.test(src) && /\b(first wave of|among the first)\b/.test(s)) {
    return true;
  }
  if (/\bworked in the ethereum community\b/.test(src) && /\b(active in the ethereum community)\b/.test(s)) {
    return true;
  }
  if (/\bemployee at\b/.test(src) && /\bhire at|joined .+ as its\b/.test(s)) {
    return true;
  }
  const citySrc = src.match(/\bbased (?:out of|in)\s+([^.,;]+)/i)?.[1];
  const cityOut = s.match(/\bbased in\s+([^.,;]+)/i)?.[1];
  if (citySrc && cityOut && normSnippet(citySrc) === normSnippet(cityOut)) {
    return true;
  }
  if (/\b(attended|studied at)\b/.test(src) && /\bstudied at\b/.test(s) && tokenOverlapRatio(sentence, source) < 0.82) {
    return true;
  }
  return false;
}

export function verbatimMatch(sentence: string, source: string): VerbatimMatch | null {
  const s = collapseWs(sentence);
  const src = collapseWs(source);
  if (s.length < 12 || src.length < 12) return null;
  if (isAllowedFactualParaphrase(s, src)) return null;
  if (normSnippet(s) === normSnippet(src)) {
    return { sentence: s, source: src, sharedRun: maxSharedWordRun(s, src), tokenOverlap: 1 };
  }
  const sharedRun = maxSharedWordRun(s, src);
  const tokenOverlap = tokenOverlapRatio(s, src);
  if (sharedRun >= VERBATIM_MIN_SHARED_WORD_RUN || tokenOverlap >= VERBATIM_MIN_TOKEN_OVERLAP) {
    return { sentence: s, source: src, sharedRun, tokenOverlap };
  }
  return null;
}

export function isNearVerbatimOfImport(sentence: string, corpus: string[]): boolean {
  return corpus.some((src) => verbatimMatch(sentence, src) !== null);
}

const GENERATED_PADDING =
  /\b(That .+ work has linked product delivery|Those .+ duties often require translating technical detail|He has built experience across .+ responsibilities in technology-driven companies|Cross-functional planning, written updates|He continues to (coordinate|split time|emphasize)|Market downturns required resetting priorities)\b/i;

function isGeneratedPaddingSentence(sentence: string): boolean {
  return GENERATED_PADDING.test(sentence);
}

export function findVerbatimInDescription(
  description: string,
  corpus: string[],
): VerbatimMatch[] {
  const hits: VerbatimMatch[] = [];
  for (const raw of description.split(/(?<=[.!?])\s+/)) {
    const s = collapseWs(raw);
    if (s.length < 12) continue;
    if (isGeneratedPaddingSentence(s)) continue;
    let worst: VerbatimMatch | null = null;
    for (const src of corpus) {
      const m = verbatimMatch(s, src);
      if (!m) continue;
      if (!worst || m.tokenOverlap > worst.tokenOverlap || m.sharedRun > worst.sharedRun) worst = m;
    }
    if (worst) hits.push(worst);
  }
  return hits;
}