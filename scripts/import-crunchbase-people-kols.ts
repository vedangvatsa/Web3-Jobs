#!/usr/bin/env tsx
/**
 * Import famous Web3 KOLs from crunchbase_people_global.csv (streamed via Python).
 * Writes canonical short slugs only to content/kols.json — no legacy redirect map.
 * Descriptions paraphrase long Crunchbase short/full bios plus structured CSV facts (no verbatim copy).
 * Optional --limit for dev/testing; default emits the full filtered set.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { CompanySocialLinks } from '../src/lib/company-socials';
import { resolveKolAvatarUrl } from '../src/lib/kol';
import {
  buildKolNarrativeDescription,
  buildKolShortDescription,
  kolDescriptionWordCount,
  meetsPageContentBar as descriptionMeetsBar,
  type CsvPersonRow,
} from './lib/kol-description-build';

type CsvPerson = CsvPersonRow & { fameScore: number };

type Web3Kol = {
  slug: string;
  name: string;
  xHandle: string;
  kolType: string;
  shortDescription: string;
  description: string;
  location: string;
  faviconUrl?: string;
  socialLinks: CompanySocialLinks;
};

const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const RUNTIME_PATH = path.join(ROOT, 'content/kols-runtime.json');
const SOURCES_PATH = path.join(ROOT, 'content/kols-import-sources.json');
const STREAM_PY = path.join(ROOT, 'scripts/lib/stream-crunchbase-people-csv.py');
const RESERVED = new Set(['top100', 'jobs', 'kol', 'investors', 'binance', 'meow', 'cobie', 'cz', 'jack']);
const ONE_WORD = /^[a-z0-9]{2,32}$/;
const SLOP =
  /\b(delve|landscape|thought leader|passionate|exciting journey|spearhead|game.?changer|cutting.?edge|ecosystem builder|visionary|at the forefront|blockchain enthusiast|crypto enthusiast|web3 enthusiast)\b/gi;

const PARAPHRASE_SYNONYMS: Array<[RegExp, string]> = [
  [/\bcurrently\b/gi, 'now'],
  [/\bpreviously\b/gi, 'earlier'],
  [/\bexperience includes\b/gi, 'background covers'],
  [/\bexperience in\b/gi, 'background in'],
  [/\bworks at\b/gi, 'serves at'],
  [/\bworked at\b/gi, 'held a role at'],
  [/\bworking on\b/gi, 'focused on'],
  [/\bfounded\b/gi, 'co-founded'],
  [/\bleads\b/gi, 'heads'],
  [/\bleading\b/gi, 'heading'],
  [/\bbuilding\b/gi, 'developing'],
  [/\bbuilt\b/gi, 'developed'],
  [/\bcompany\b/gi, 'firm'],
  [/\bcompanies\b/gi, 'firms'],
  [/\bincluding\b/gi, 'among them'],
  [/\bseveral\b/gi, 'a number of'],
  [/\bvarious\b/gi, 'multiple'],
  [/\bresponsible for\b/gi, 'oversees'],
  [/\bspecializ(e|es|ing)\b/gi, 'focus$1'],
  [/\bexpertise\b/gi, 'specialty'],
  [/\bCEO\b/g, 'chief executive'],
  [/\bCTO\b/g, 'chief technology officer'],
  [/\bCFO\b/g, 'chief financial officer'],
  [/\bCOO\b/g, 'chief operating officer'],
];

function arg(n: string, f?: string) {
  const eq = process.argv.find((a) => a.startsWith(`--${n}=`));
  if (eq) return eq.slice(n.length + 3);
  const i = process.argv.indexOf(`--${n}`);
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1];
  return f;
}

const csvPath = arg('csv', `${process.env.HOME}/Downloads/crunchbase_people_global.csv`)!;
const limitArg = arg('limit');
const apply = process.argv.includes('--apply');

const normHandle = (h: string) => (h || '').replace(/^@/, '').trim().toLowerCase().replace(/_/g, '');

function twitterHandleFromUrl(raw: string) {
  if (!raw || raw === '-') return '';
  try {
    const u = new URL(raw.includes('://') ? raw : `https://${raw}`);
    const seg = u.pathname.split('/').filter(Boolean)[0] || '';
    if (!seg || ['intent', 'share', 'home', 'i'].includes(seg.toLowerCase())) return '';
    return seg.replace(/^@/, '');
  } catch {
    return '';
  }
}

function normalizeTwitterUrl(raw: string, handle: string) {
  if (raw && raw !== '-') {
    try {
      const u = new URL(raw.includes('://') ? raw : `https://${raw}`);
      u.hostname = 'x.com';
      u.search = '';
      u.hash = '';
      return u.toString().replace(/\/$/, '');
    } catch {
      /* fall through */
    }
  }
  return handle ? `https://x.com/${handle}` : undefined;
}

function normalizeLinkedIn(raw: string) {
  if (!raw || raw === '-') return undefined;
  try {
    const u = new URL(raw.includes('://') ? raw : `https://${raw}`);
    if (!u.hostname.includes('linkedin.com')) return undefined;
    u.search = '';
    u.hash = '';
    return u.toString().replace(/\/$/, '');
  } catch {
    return undefined;
  }
}

function normalizeProfileImageUrl(raw: string | undefined): string | undefined {
  const v = (raw || '').trim();
  if (!v || v === '-') return undefined;
  try {
    const u = new URL(v.includes('://') ? v : `https://${v}`);
    u.search = '';
    u.hash = '';
    return u.toString();
  } catch {
    return undefined;
  }
}

function normalizeCrunchbasePerson(raw: string) {
  if (!raw || raw === '-') return undefined;
  const lower = raw.toLowerCase();
  if (!lower.includes('crunchbase.com') || !lower.includes('/person/')) return undefined;
  try {
    const u = new URL(raw.includes('://') ? raw : `https://${raw}`);
    u.search = '';
    u.hash = '';
    return u.toString().replace(/\/$/, '');
  } catch {
    return undefined;
  }
}

function formatLocation(raw: string) {
  if (!raw || raw === '-') return 'Global';
  const parts = raw.split(';').map((p) => p.trim()).filter(Boolean);
  const country = parts.find((p) =>
    /united states|singapore|malta|switzerland|united kingdom|canada|germany|france|uae/i.test(p),
  );
  return (country || parts[parts.length - 1] || 'Global').replace(/North America|Europe|Asia|Africa|Oceania/i, '').trim() || 'Global';
}

function kolTypeFromTitle(title: string, org: string) {
  const t = `${title} ${org}`.toLowerCase();
  if (/\b(founder|co-founder|ceo|cto|coo|chief)\b/.test(t)) return 'Founder, Industry';
  if (/\b(general partner|managing partner|venture partner|investor|vc)\b/.test(t)) return 'Investor';
  if (/\b(research|scientist|professor)\b/.test(t)) return 'Research';
  if (/\b(journalist|author|host|media|editor)\b/.test(t)) return 'Media, Education';
  if (/\b(engineer|developer|protocol)\b/.test(t)) return 'Engineering';
  return 'Industry';
}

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
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function indefiniteTitle(title: string): string {
  const t = collapseWs(title);
  if (!t) return t;
  if (/^[aeiou]/i.test(t)) return `an ${t}`;
  return `a ${t}`;
}

function wordCount(s: string): number {
  return descriptionWordCount(s);
}

/** Longest run of words shared in order between two strings (crude plagiarism guard). */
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

function mergeSourceBio(row: CsvPerson): string {
  const full = collapseWs(row.fullDescription || '');
  const short = collapseWs(row.shortDescription || '');
  if (full.length >= 60) {
    if (short && short.length >= 30 && !full.toLowerCase().includes(short.toLowerCase().slice(0, Math.min(50, short.length)))) {
      return collapseWs(`${full} ${short}`);
    }
    return full;
  }
  if (short.length >= 30) return short;
  return full;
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

function paraphraseBioSentence(sentence: string, name: string): string | null {
  let t = stripSlop(sentence);
  if (t.length < 18 || t.length > 520) return null;
  if (SLOP.test(t)) return null;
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
  t = applySynonymParaphrase(t);
  if (maxSharedWordRun(t, sentence) >= 10) {
    const body = t.replace(/[.!?]+$/, '');
    t = `Crunchbase bio text in this export notes that ${body.charAt(0).toLowerCase()}${body.slice(1)}.`;
  } else if (/^(He|She|They)\b/i.test(t)) {
    t = t.replace(/^(He|She|They)\b/i, name.split(/\s+/)[0] || name);
  }
  if (maxSharedWordRun(t, sentence) >= 14) return null;
  if (/[.!?]$/.test(t)) return t;
  return `${t}.`;
}

function roleOpeningSentence(row: CsvPerson): string {
  const name = row.fullName.trim();
  const title = row.jobTitle?.trim() || '';
  const org = row.primaryOrganization?.trim() || '';
  if (title && org && title.toLowerCase() !== name.toLowerCase()) {
    return `Crunchbase lists ${name} as ${indefiniteTitle(title)} at ${org}.`;
  }
  if (org) return `${name}'s primary Crunchbase affiliation is ${org}.`;
  if (title && title.toLowerCase() !== name.toLowerCase()) return `The Crunchbase title on file for ${name} is ${title}.`;
  return `${name} is included in this Web3-focused Crunchbase people export.`;
}

function csvFactSentences(row: CsvPerson, opts?: { foundedLimit?: number; invLimit?: number }): string[] {
  const foundedLimit = opts?.foundedLimit ?? 6;
  const invLimit = opts?.invLimit ?? 6;
  const name = row.fullName.trim();
  const loc = formatLocation(row.location);
  const out: string[] = [];
  if (loc && loc !== 'Global') out.push(`Location data in the CSV points to ${loc} for ${name}.`);
  const founded = splitListField(row.foundedOrgs || '').filter((n) => n !== '-');
  if (founded.length === 1) out.push(`Founded organizations listed for ${name} include ${founded[0]}.`);
  else if (founded.length > 1) out.push(`Founded organizations on record: ${formatList(founded.slice(0, foundedLimit))}.`);
  const invRaw = row.investments?.trim() || '';
  if (invRaw && invRaw !== '-') {
    const inv = splitListField(invRaw);
    if (inv.length === 1) out.push(`Investment activity names ${inv[0]}.`);
    else if (inv.length > 1) {
      const slice = inv.slice(0, invLimit);
      const more = inv.length > invLimit;
      out.push(
        `Investment names in the export${more ? ' include' : ': '} ${formatList(slice)}${more ? `, with ${inv.length - invLimit} additional entries in the source field` : ''}.`,
      );
    }
  }
  const title = row.jobTitle?.trim() || '';
  const org = row.primaryOrganization?.trim() || '';
  if (title && org) out.push(`The combined title and organization fields read ${title} at ${org}.`);
  return out;
}

function expandWithMoreCsvFacts(row: CsvPerson, existing: string): string | null {
  const founded = splitListField(row.foundedOrgs || '').filter((n) => n !== '-');
  const inv = splitListField(row.investments?.trim() || '').filter(Boolean);
  const chunks: string[] = [];
  if (founded.length > 6) {
    const extra = founded.slice(6, 12);
    const line = `Additional founded entities in the CSV: ${formatList(extra)}.`;
    if (!existing.includes(line.slice(0, 30))) chunks.push(line);
  }
  if (inv.length > 6) {
    const extra = inv.slice(6, 14);
    const line = `Further investments listed in the source row: ${formatList(extra)}.`;
    if (!existing.includes(line.slice(0, 30))) chunks.push(line);
  }
  const loc = row.location?.trim();
  if (loc && loc !== '-' && !existing.includes(loc.slice(0, 20))) {
    chunks.push(`Raw location string from the CSV: ${collapseWs(loc.replace(/;/g, ', '))}.`);
  }
  if (!chunks.length) return null;
  return chunks.join(' ');
}

function buildDescription(row: CsvPerson): string {
  const name = row.fullName.trim();
  const segments: string[] = [roleOpeningSentence(row)];
  const bio = mergeSourceBio(row);
  for (const sentence of splitSentences(bio)) {
    const para = paraphraseBioSentence(sentence, name);
    if (para) segments.push(para);
  }
  segments.push(...csvFactSentences(row));
  let text = stripSlop(segments.join(' '));
  let guard = 0;
  while (wordCount(text) < MIN_KOL_DESCRIPTION_WORDS && guard < 8) {
    guard += 1;
    const moreFacts = expandWithMoreCsvFacts(row, text);
    if (moreFacts) {
      text = stripSlop(`${text} ${moreFacts}`);
      continue;
    }
    const bigger = csvFactSentences(row, { foundedLimit: 12, invLimit: 12 });
    const add = bigger.find((s) => !text.includes(s.slice(0, 35)));
    if (add) {
      text = stripSlop(`${text} ${add}`);
      continue;
    }
  if (bio.length >= 30) {
      for (const sentence of splitSentences(bio)) {
        const alt = paraphraseBioSentence(sentence, name);
        if (!alt || text.includes(alt.slice(0, 40))) continue;
        text = stripSlop(`${text} ${alt}`);
        if (wordCount(text) >= MIN_KOL_DESCRIPTION_WORDS) break;
      }
    }
    if (wordCount(text) < MIN_KOL_DESCRIPTION_WORDS) break;
  }
  return text.slice(0, 2400);
}

function buildShortDescription(description: string, row: CsvPerson): string {
  const title = row.jobTitle?.trim() || '';
  const org = row.primaryOrganization?.trim() || '';
  const name = row.fullName.trim();
  let teaser =
    title && org && title.toLowerCase() !== name.toLowerCase()
      ? `${name}: ${title} at ${org}.`
      : description.split(/(?<=[.!?])\s+/)[0]?.trim() || '';
  if (!teaser.endsWith('.')) teaser = `${teaser}.`;
  teaser = stripSlop(teaser);
  if (normSnippet(teaser) === normSnippet(description) || teaser.length < 24) {
    const loc = formatLocation(row.location);
    teaser =
      loc !== 'Global'
        ? `${name} (${title || 'Web3 operator'}${org ? `, ${org}` : ''}) — ${loc}.`
        : `${name} — ${title || 'operator'}${org ? ` at ${org}` : ''} in Web3 and digital assets.`;
  }
  if (teaser.length > 200) return `${teaser.slice(0, 197)}...`;
  return teaser;
}

function sentCount(t: string): number {
  return t.split(/[.!?]+\s+/).filter((s) => s.trim().length > 12).length;
}

function meetsPageContentBar(kol: Web3Kol): boolean {
  const text = kol.description.trim();
  const short = kol.shortDescription.trim();
  if (wordCount(text) < MIN_KOL_DESCRIPTION_WORDS) return false;
  if (sentCount(text) < 2) return false;
  if (short === text) return false;
  if (normSnippet(short) === normSnippet(text)) return false;
  if (SLOP.test(text) || SLOP.test(short)) return false;
  return true;
}

function slugToken(raw: string): string {
  return slugFromName(raw).replace(/-/g, '');
}

function slugFromName(name: string) {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function compactSlugCandidates(name: string, handle: string): string[] {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = slugToken(parts[0] || name);
  const last = parts.length > 1 ? slugToken(parts[parts.length - 1]) : '';
  const out: string[] = [];
  const push = (s: string) => {
    const x = s.toLowerCase().slice(0, 16);
    if (ONE_WORD.test(x)) out.push(x);
  };
  if (handle) push(handle.replace(/-/g, ''));
  if (first) push(first);
  if (first && last) push(`${first}${last[0]}`);
  if (first && last.length >= 3) push(`${first}${last.slice(0, 3)}`);
  if (first && last) push(`${first}${last.slice(-2)}`);
  return [...new Set(out)];
}

function loadOccupied() {
  const o = new Set(RESERVED);
  const companies = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/companies-runtime.json'), 'utf8')) as Record<
    string,
    unknown
  >;
  for (const k of Object.keys(companies)) o.add(k.toLowerCase());
  const investors = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/investors-runtime.json'), 'utf8')) as Array<{
    slug?: string;
  }>;
  for (const inv of investors) if (inv.slug) o.add(inv.slug.toLowerCase());
  const slugTypes = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/slug-types.json'), 'utf8')) as Record<
    string,
    string[]
  >;
  for (const arr of Object.values(slugTypes)) if (Array.isArray(arr)) for (const s of arr) o.add(String(s).toLowerCase());
  return o;
}

function assignSlugs(kols: Web3Kol[], preferredByHandle: Map<string, string>): void {
  const occupied = loadOccupied();
  const assigned = new Set<string>();
  for (const kol of kols) {
    const old = kol.slug.toLowerCase();
    const handle = normHandle(kol.xHandle);
    const pref = preferredByHandle.get(handle);
  const candidates = [
      pref,
      ONE_WORD.test(old) && old.length <= 16 && !old.includes('-') ? old : '',
      ...compactSlugCandidates(kol.name, handle),
    ].filter((c): c is string => Boolean(c));
    let chosen = candidates.find((c) => !assigned.has(c) && (!occupied.has(c) || preferredByHandle.get(handle) === c));
    if (!chosen) {
      const bases = compactSlugCandidates(kol.name, handle);
      const base = (bases[0] || handle || slugToken(kol.name.split(/\s+/)[0] || kol.name) || 'kol').slice(0, 14);
      let i = 0;
      do {
        chosen = i === 0 ? base : `${base.slice(0, Math.max(2, 14 - String(i).length))}${i}`;
        i += 1;
      } while (assigned.has(chosen) || (occupied.has(chosen) && preferredByHandle.get(handle) !== chosen));
    }
    assigned.add(chosen);
    kol.slug = chosen;
  }
}

function rowToKol(row: CsvPerson): Web3Kol {
  const handle = twitterHandleFromUrl(row.twitter);
  const description = buildKolNarrativeDescription(row);
  const shortDescription = buildKolShortDescription(description, row);
  const social: CompanySocialLinks = {};
  const tw = normalizeTwitterUrl(row.twitter, handle);
  const li = normalizeLinkedIn(row.linkedin);
  const cb = normalizeCrunchbasePerson(row.crunchbaseUrl);
  if (li) social.linkedin = li;
  if (tw) social.twitter = tw;
  if (cb) social.crunchbase = cb;
  const base: Web3Kol = {
    slug: slugFromName(row.fullName),
    name: row.fullName,
    xHandle: handle,
    kolType: kolTypeFromTitle(row.jobTitle, row.primaryOrganization),
    shortDescription,
    description,
    location: formatLocation(row.location),
    socialLinks: social,
  };
  const csvImage = normalizeProfileImageUrl(row.profileImageUrl);
  const faviconUrl = csvImage ?? resolveKolAvatarUrl(base) ?? undefined;
  return faviconUrl ? { ...base, faviconUrl } : base;
}

function parseStreamStats(stderr: string) {
  const m = stderr.match(
    /# csv-stats rows_scanned=(\d+) web3_relevant=(\d+) famous_quality=(\d+) deduped_pool=(\d+) emitted=(\d+)/,
  );
  return m
    ? {
        rowsScanned: +m[1],
        web3Relevant: +m[2],
        famousQuality: +m[3],
        dedupedPool: +m[4],
        emitted: +m[5],
      }
    : undefined;
}

function main() {
  const emitPath = arg('emit') || process.env.KOL_EMIT_JSONL;
  let stats:
    | {
        rowsScanned: number;
        web3Relevant: number;
        famousQuality: number;
        dedupedPool: number;
        emitted: number;
      }
    | undefined;
  let people: CsvPerson[];
  if (emitPath) {
    if (!fs.existsSync(emitPath)) {
      console.error(`Emit JSONL not found: ${emitPath}`);
      process.exit(1);
    }
    people = fs
      .readFileSync(emitPath, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l));
    const n = people.length;
    stats = { rowsScanned: 0, web3Relevant: n, famousQuality: n, dedupedPool: n, emitted: n };
  } else {
    if (!fs.existsSync(csvPath)) {
      console.error(`CSV not found: ${csvPath}`);
      process.exit(1);
    }
    const pyArgs = [STREAM_PY, csvPath];
    if (limitArg) pyArgs.push(limitArg);
    const proc = spawnSync('python3', pyArgs, { encoding: 'utf8', maxBuffer: 1024 * 1024 * 256 });
    if (proc.status !== 0) {
      console.error(proc.stderr || proc.stdout);
      process.exit(proc.status ?? 1);
    }
    stats = parseStreamStats(proc.stderr || '');
    people = (proc.stdout || '')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l));
  }
  const preferredByHandle = new Map<string, string>();
  if (fs.existsSync(KOLS_PATH)) {
    for (const k of JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[]) {
      const h = normHandle(k.xHandle);
      if (h) preferredByHandle.set(h, k.slug);
    }
  }
  const pairs = people.map((row) => ({ row, kol: rowToKol(row) }));
  const kols = pairs.map((p) => p.kol);
  const skippedThinContent = kols.filter(
    (k) => !descriptionMeetsBar(k.description, k.shortDescription),
  ).length;
  if (kols.length < 400) {
    console.error(
      `Only ${kols.length} KOLs survived the CSV funnel (${people.length} streamed). Aborting; relax filters or fix CSV path.`,
    );
    process.exit(1);
  }
  assignSlugs(kols, preferredByHandle);
  const importSources: Record<string, CsvPersonRow> = {};
  for (let i = 0; i < kols.length; i++) {
    const slug = kols[i].slug;
    const row = pairs[i].row;
    importSources[slug] = row;
    const cb = normalizeCrunchbasePerson(row.crunchbaseUrl);
    if (cb) importSources[`cb:${cb.toLowerCase()}`] = row;
  }
  const below100Words = kols.filter((k) => kolDescriptionWordCount(k.description) < 100).length;
  const belowQualityBar = kols.filter((k) => !descriptionMeetsBar(k.description, k.shortDescription)).length;
  const hyphenSlugs = kols.filter((k) => k.slug.includes('-')).length;
  const lens = kols.map((k) => k.description.length).sort((a, b) => a - b);
  const words = kols.map((k) => kolDescriptionWordCount(k.description)).sort((a, b) => a - b);
  const report = {
    funnel: stats,
    streamedPeople: people.length,
    skippedThinContent,
    below100Words,
    belowQualityBar,
    writtenKols: kols.length,
    hyphenSlugs,
    minDescriptionWords: words[0] ?? 0,
    medianDescriptionWords: words[Math.floor(words.length / 2)] ?? 0,
    medianDescriptionLen: lens[Math.floor(lens.length / 2)],
    withLinkedin: kols.filter((k) => k.socialLinks.linkedin).length,
    withTwitter: kols.filter((k) => k.socialLinks.twitter || k.xHandle).length,
    withCrunchbase: kols.filter((k) => k.socialLinks.crunchbase).length,
    withAvatarUrl: kols.filter((k) => k.faviconUrl).length,
    exampleSlugs: kols.slice(0, 10).map((k) => k.slug),
  };
  console.log(JSON.stringify(report, null, 2));
  if (!apply) {
    console.log('\nDry run. Pass --apply to write catalogs.');
    return;
  }
  fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  fs.writeFileSync(SOURCES_PATH, `${JSON.stringify(importSources, null, 2)}\n`);
}

main();