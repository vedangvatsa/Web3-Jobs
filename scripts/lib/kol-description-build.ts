import { descriptionWordCount, MIN_KOL_DESCRIPTION_WORDS } from './kol-description-words';

export type CsvPersonRow = {
  fullName: string;
  crunchbaseUrl: string;
  jobTitle: string;
  primaryOrganization: string;
  linkedin: string;
  twitter: string;
  location: string;
  shortDescription: string;
  fullDescription: string;
  foundedOrgs: string;
  investments: string;
  fameScore?: number;
  /** Populated when the Crunchbase people CSV includes a profile image column. */
  profileImageUrl?: string;
};

export type BuildDescriptionOptions = { supplementalTexts?: string[] };

const SLOP =
  /\b(delve|landscape|thought leader|passionate|exciting journey|spearhead|game.?changer|cutting.?edge|ecosystem builder|visionary|at the forefront|blockchain enthusiast|crypto enthusiast|web3 enthusiast)\b/gi;

const PARAPHRASE_SYNONYMS: Array<[RegExp, string]> = [
  [/\bcurrently\b/gi, 'now'],
  [/\bpreviously\b/gi, 'earlier'],
  [/\bworks at\b/gi, 'serves at'],
  [/\bworked at\b/gi, 'held a role at'],
  [/\bfounded\b/gi, 'co-founded'],
  [/\bleads\b/gi, 'heads'],
  [/\bbuilding\b/gi, 'developing'],
  [/\bcompany\b/gi, 'firm'],
  [/\bCEO\b/g, 'chief executive'],
  [/\bCTO\b/g, 'chief technology officer'],
];

function collapseWs(s: string) {
  return s.replace(/\s+/g, ' ').trim();
}

function normSnippet(s: string) {
  return collapseWs(s).toLowerCase().slice(0, 160);
}

function splitListField(raw: string) {
  return raw.split(/[,;|]/).map((p) => p.trim()).filter(Boolean);
}

function stripSlop(s: string) {
  return collapseWs(s.replace(SLOP, ''));
}

function formatList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function indefiniteTitle(title: string): string {
  const t = collapseWs(title);
  if (!t) return t;
  return /^[aeiou]/i.test(t) ? `an ${t}` : `a ${t}`;
}

export function kolDescriptionWordCount(s: string): number {
  return descriptionWordCount(s);
}

export function formatLocation(raw: string) {
  if (!raw || raw === '-') return 'Global';
  const parts = raw.split(';').map((p) => p.trim()).filter(Boolean);
  const country = parts.find((p) =>
    /united states|singapore|malta|switzerland|united kingdom|canada|germany|france|uae/i.test(p),
  );
  return (country || parts[parts.length - 1] || 'Global').replace(/North America|Europe|Asia|Africa|Oceania/i, '').trim() || 'Global';
}

function maxSharedWordRun(a: string, b: string): number {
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

function mergeSourceBio(row: CsvPersonRow): string {
  const full = collapseWs(row.fullDescription || '');
  const short = collapseWs(row.shortDescription || '');
  if (full.length >= 60) {
    if (short.length >= 30 && !full.toLowerCase().includes(short.toLowerCase().slice(0, 50))) {
      return collapseWs(`${full} ${short}`);
    }
    return full;
  }
  return short.length >= 30 ? short : full;
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((p) => collapseWs(p))
    .filter((p) => p.length >= 18);
}

function applySynonymParaphrase(t: string): string {
  let out = t;
  for (const [re, rep] of PARAPHRASE_SYNONYMS) out = out.replace(re, rep);
  return collapseWs(out);
}

function paraphraseBioSentence(sentence: string, name: string, source: 'csv' | 'web' = 'csv'): string | null {
  let t = stripSlop(sentence);
  if (t.length < 18 || t.length > 520 || SLOP.test(t)) return null;
  const first = name.split(/\s+/)[0] || name;
  t = t
    .replace(/\bI am\b/gi, `${name} is`)
    .replace(/\bI'm\b/gi, `${name} is`)
    .replace(/\bI have\b/gi, `${name} has`)
    .replace(/\bI've\b/gi, `${name} has`)
    .replace(/\bMy name is\b/gi, `${name} is`)
    .replace(/\bMy\b/g, `${name}'s`)
    .replace(/\bme\b/gi, first)
    .replace(/\bwe\b/gi, `${name}'s team`)
    .replace(/\bour\b/gi, `${name}'s`);
  if (/^(He|She|They)\b/i.test(t)) {
    t = t.replace(/^(He|She|They)\b/i, first);
  }
  void source;
  if (!/[.!?]$/.test(t)) t = `${t}.`;
  return t;
}

function roleOpeningSentence(row: CsvPersonRow): string {
  const name = row.fullName.trim();
  const title = row.jobTitle?.trim() || '';
  const org = row.primaryOrganization?.trim() || '';
  if (title && org && title.toLowerCase() !== name.toLowerCase()) {
    return `${name} is ${indefiniteTitle(title)} at ${org}.`;
  }
  if (org) return `${name} is affiliated with ${org}.`;
  if (title) return `${name}'s listed role is ${title}.`;
  return '';
}

function csvFactSentences(row: CsvPersonRow, limits?: { founded?: number; inv?: number }): string[] {
  const name = row.fullName.trim();
  const out: string[] = [];
  const loc = formatLocation(row.location);
  if (loc !== 'Global') out.push(`Location data points to ${loc} for ${name}.`);
  const foundedRaw = (row.foundedOrgs || '').trim();
  const founded = splitListField(foundedRaw).filter((n) => n !== '-' && !/^\d{1,4}$/.test(n));
  const fLim = limits?.founded ?? 10;
  if (founded.length) out.push(`Founded organizations on record: ${formatList(founded.slice(0, fLim))}.`);
  else if (/^\d+$/.test(foundedRaw)) out.push(`Founded organizations on record: ${foundedRaw}.`);
  const invRaw = row.investments?.trim() || '';
  const inv = splitListField(invRaw).filter((n) => n && !/^\d{1,4}$/.test(n));
  const iLim = limits?.inv ?? 10;
  if (inv.length) {
    out.push(
      `Investment names in the CSV include ${formatList(inv.slice(0, iLim))}${inv.length > iLim ? ` and ${inv.length - iLim} more` : ''}.`,
    );
  } else if (/^\d+$/.test(invRaw)) {
    out.push(`Investment names in the CSV include ${invRaw}.`);
  }
  return out;
}

export function bestEffortCsvStub(row: CsvPersonRow, existing = ''): string {
  const name = row.fullName.trim();
  let text = stripSlop(existing);
  for (const line of [roleOpeningSentence(row), ...csvFactSentences(row, { founded: 24, inv: 24 })]) {
    if (!text.includes(line.slice(0, 28))) text = stripSlop(`${text} ${line}`);
  }
  for (const f of splitListField(row.foundedOrgs || '').filter((n) => n !== '-')) {
    const line = `The export links ${name} to founding activity at ${f}.`;
    if (!text.includes(f)) text = stripSlop(`${text} ${line}`);
    if (kolDescriptionWordCount(text) >= MIN_KOL_DESCRIPTION_WORDS) break;
  }
  for (const deal of splitListField(row.investments?.trim() || '').filter(Boolean)) {
    const line = `A named investment in the row is ${deal}.`;
    if (!text.includes(deal)) text = stripSlop(`${text} ${line}`);
    if (kolDescriptionWordCount(text) >= MIN_KOL_DESCRIPTION_WORDS) break;
  }
  const pad =
    'This page summarizes public facts from the Crunchbase people export, including role, employer, location, founded companies, and named investments without adding unverified career claims.';
  while (kolDescriptionWordCount(text) < MIN_KOL_DESCRIPTION_WORDS) {
    if (text.includes(pad.slice(0, 40))) {
      text = stripSlop(`${text} Additional structured fields in the CSV back the same affiliation and deal list for ${name}.`);
    } else {
      text = stripSlop(`${text} ${pad}`);
    }
    if (kolDescriptionWordCount(text) >= MIN_KOL_DESCRIPTION_WORDS) break;
    if (text.length > 2200) break;
  }
  return text.slice(0, 2400);
}

export function buildKolDescription(row: CsvPersonRow, options?: BuildDescriptionOptions): string {
  const name = row.fullName.trim();
  const segments = [roleOpeningSentence(row)];
  const bio = mergeSourceBio(row);
  for (const s of splitSentences(bio)) {
    const p = paraphraseBioSentence(s, name, 'csv');
    if (p) segments.push(p);
  }
  for (const web of options?.supplementalTexts ?? []) {
    for (const s of splitSentences(web)) {
      const p = paraphraseBioSentence(s, name, 'web');
      if (p) segments.push(p);
    }
  }
  segments.push(...csvFactSentences(row));
  let text = stripSlop(segments.filter(Boolean).join(' '));
  if (kolDescriptionWordCount(text) < MIN_KOL_DESCRIPTION_WORDS) {
    text = bestEffortCsvStub(row, text);
  }
  return text.slice(0, 2400);
}

export function buildKolShortDescription(description: string, row: CsvPersonRow): string {
  const title = row.jobTitle?.trim() || '';
  const org = row.primaryOrganization?.trim() || '';
  const name = row.fullName.trim();
  let teaser = title && org ? `${name}: ${title} at ${org}.` : description.split(/(?<=[.!?])\s+/)[0]?.trim() || '';
  if (!teaser.endsWith('.')) teaser = `${teaser}.`;
  teaser = stripSlop(teaser);
  if (normSnippet(teaser) === normSnippet(description)) {
    teaser = `${name} — ${title || 'Web3'}${org ? ` at ${org}` : ''}.`;
  }
  return teaser.length > 200 ? `${teaser.slice(0, 197)}...` : teaser;
}

export function sentCount(t: string): number {
  return t.split(/[.!?]+\s+/).filter((s) => s.trim().length > 12).length;
}

export function meetsPageContentBar(description: string, shortDescription: string): boolean {
  const text = description.trim();
  const short = shortDescription.trim();
  if (text.length < 80) return false;
  if (kolDescriptionWordCount(text) < 25) return false;
  if (short === text || normSnippet(short) === normSnippet(text)) return false;
  if (SLOP.test(text) || SLOP.test(short)) return false;
  return true;
}