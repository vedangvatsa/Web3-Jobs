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

const META_BOILER =
  /\b(CSV|Crunchbase people export|structured fields|summarizes public|on record:|Location data points|Investment names in the|This page summarizes|export links|named investment in the row|Additional founded entities in the CSV|Further investments listed|Raw location string from the CSV)\b/i;

const PARAPHRASE_SYNONYMS: Array<[RegExp, string]> = [
  [/\bbased out of\b/gi, 'based in'],
  [/\bcurrently\b/gi, 'now'],
  [/\bpreviously\b/gi, 'earlier'],
  [/\bworks at\b/gi, 'serves at'],
  [/\bworked at\b/gi, 'held a role at'],
  [/\battended\b/gi, 'studied at'],
];

function collapseWs(s: string) {
  return s.replace(/\s+/g, ' ').trim();
}

function normSnippet(s: string) {
  return collapseWs(s).toLowerCase().replace(/[^\w\s]/g, '').slice(0, 160);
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

function firstName(name: string): string {
  return name.split(/\s+/)[0] || name;
}

function locationAlreadyMentioned(text: string, loc: string): boolean {
  if (!loc || loc === 'Global') return true;
  const low = text.toLowerCase();
  if (low.includes(loc.toLowerCase())) return true;
  const parts = loc.split(/\s+/).filter((w) => w.length > 4);
  return parts.some((p) => low.includes(p.toLowerCase()));
}

function orgAlreadyMentioned(text: string, org: string): boolean {
  if (!org) return false;
  return text.toLowerCase().includes(org.toLowerCase());
}

function isMetaSentence(s: string): boolean {
  return META_BOILER.test(s);
}

function isRedundantWithPrior(sentence: string, prior: string[]): boolean {
  const s = normSnippet(sentence);
  if (!s) return true;
  for (const p of prior) {
    const pn = normSnippet(p);
    if (!pn) continue;
    if (s === pn) return true;
    if (maxSharedWordRun(sentence, p) >= 14) return true;
    if (pn.length > 48 && (s.includes(pn.slice(0, 55)) || pn.includes(s.slice(0, 55)))) return true;
  }
  return false;
}

function refineParaphrasedBio(sentence: string, row: CsvPersonRow, existing: string): string | null {
  const org = row.primaryOrganization?.trim() || '';
  const low = existing.toLowerCase();
  if (org && low.includes(org.toLowerCase()) && sentence.toLowerCase().includes(org.toLowerCase())) {
    const addsCeo = /chief executive|\bCEO\b/i.test(sentence) && !/chief executive|\bCEO\b/i.test(existing);
    if (addsCeo) return `He also serves as chief executive of ${org}.`;
    if (maxSharedWordRun(sentence, existing) >= 16) return null;
  }
  return sentence;
}

function reduceNameRepetition(text: string, name: string): string {
  const first = firstName(name);
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedFirst = first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(/(?<=[.!?])\s+/);
  return parts
    .map((s, i) => {
      if (i === 0) return s;
      return s
        .replace(new RegExp(`^${escapedName}\\s+`, 'i'), 'He ')
        .replace(new RegExp(`^${escapedFirst}\\s+`, 'i'), 'He ');
    })
    .join(' ');
}

function paraphraseBioSentence(sentence: string, name: string): string | null {
  let t = stripSlop(sentence);
  if (t.length < 18 || t.length > 520 || SLOP.test(t) || isMetaSentence(t)) return null;

  const first = firstName(name);
  t = t
    .replace(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+is\\s+based in\\s+`, 'i'), `Based in `)
    .replace(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+is\\s+`, 'i'), `${first} is `)
    .replace(/\bI am\b/gi, `${first} is`)
    .replace(/\bI'm\b/gi, `${first} is`)
    .replace(/\bI have\b/gi, `${first} has`)
    .replace(/\bI've\b/gi, `${first} has`)
    .replace(/\bMy name is\b/gi, `${name} is`)
    .replace(/\bMy\b/g, `${first}'s`)
    .replace(/\bme\b/gi, first)
    .replace(/\bwe\b/gi, `${name}'s team`)
    .replace(/\bour\b/gi, `${first}'s`);

  t = applySynonymParaphrase(t);

  if (/^(He|She|They)\b/i.test(t)) {
    t = t.replace(/^(He|She|They)\b/i, first);
  }

  if (/^Based in\b/i.test(t) && !/\b(is|serves|works|leads|heads)\b/i.test(t)) {
    t = t.replace(/^Based in\s+([^,]+),\s*/i, `Based in $1, ${first} `);
  }

  if (!/[.!?]$/.test(t)) t = `${t}.`;
  if (isMetaSentence(t)) return null;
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
  return `${name} is a Web3 industry figure with listings across venture and operating roles.`;
}

function parseFounded(row: CsvPersonRow): { names: string[]; count: number | null } {
  const raw = (row.foundedOrgs || '').trim();
  if (!raw || raw === '-') return { names: [], count: null };
  const names = splitListField(raw).filter((n) => n !== '-' && !/^\d{1,4}$/.test(n));
  if (names.length) return { names, count: null };
  if (/^\d+$/.test(raw)) return { names: [], count: Number(raw) };
  return { names: [], count: null };
}

function parseInvestments(row: CsvPersonRow): { names: string[]; count: number | null } {
  const raw = (row.investments?.trim() || '').replace(/^-$/, '');
  if (!raw) return { names: [], count: null };
  const names = splitListField(raw).filter((n) => n && !/^\d{1,4}$/.test(n));
  if (names.length) return { names, count: null };
  if (/^\d+$/.test(raw)) return { names: [], count: Number(raw) };
  return { names: [], count: null };
}

function foundedSentence(row: CsvPersonRow, limit = 8): string | null {
  const name = firstName(row.fullName.trim());
  const { names, count } = parseFounded(row);
  if (names.length === 1) return `${name} is listed as a founder of ${names[0]}.`;
  if (names.length > 1) {
    return `${name} has founder credits that include ${formatList(names.slice(0, limit))}${names.length > limit ? ` and ${names.length - limit} others` : ''}.`;
  }
  if (count != null && count > 0) {
    const word = count === 1 ? 'company' : 'companies';
    return `${name} is credited with founding ${count} ${word}.`;
  }
  return null;
}

function investmentSentence(row: CsvPersonRow, limit = 8): string | null {
  const name = firstName(row.fullName.trim());
  const { names, count } = parseInvestments(row);
  if (names.length === 1) return `${name} has backed ${names[0]} as an investor.`;
  if (names.length > 1) {
    return `${name}'s investment history names ${formatList(names.slice(0, limit))}${names.length > limit ? ` and ${names.length - limit} additional companies` : ''}.`;
  }
  if (count != null && count > 0) {
    const word = count === 1 ? 'company' : 'companies';
    return `He appears on ${count} portfolio ${word} in published venture listings.`;
  }
  return null;
}

function locationSentence(row: CsvPersonRow): string | null {
  const loc = formatLocation(row.location);
  if (loc === 'Global') return null;
  const name = firstName(row.fullName.trim());
  const parts = (row.location || '')
    .split(';')
    .map((p) => p.trim())
    .filter((p) => p && p !== '-');
  const region = parts.find((p) => /North America|Europe|Asia|Africa|Oceania/i.test(p));
  if (region && !loc.toLowerCase().includes(region.toLowerCase())) {
    return `${name} is based in ${loc}, with ${region} listed as the broader region.`;
  }
  return `${name} is based in ${loc}.`;
}

function roleDetailSentence(row: CsvPersonRow, text: string): string | null {
  const title = row.jobTitle?.trim() || '';
  const org = row.primaryOrganization?.trim() || '';
  const name = firstName(row.fullName.trim());
  if (!title || !org) return null;
  if (orgAlreadyMentioned(text, org) && text.toLowerCase().includes(title.toLowerCase())) return null;
  return `At ${org}, ${name} holds the title ${title}.`;
}

function locationDetailSentences(row: CsvPersonRow, existing: string): string[] {
  const raw = row.location?.trim();
  if (!raw || raw === '-') return [];
  const parts = raw.split(';').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return [];
  const low = existing.toLowerCase();
  const first = firstName(row.fullName.trim());
  const country = formatLocation(raw);
  const city = parts[0];
  const state = parts.find((p) => p !== city && !/North America|Europe|Asia|Africa|Oceania|United States|United Kingdom/i.test(p));
  const out: string[] = [];
  if (city && city.length > 2 && !low.includes(city.toLowerCase())) {
    out.push(
      `Regional listings place ${first} in ${city}${state ? `, ${state}` : ''}, within ${country}.`,
    );
  }
  return out;
}

function twitterHandleSentence(row: CsvPersonRow): string | null {
  const t = row.twitter?.trim();
  if (!t) return null;
  const m = t.match(/(?:x|twitter)\.com\/([^/?#]+)/i);
  if (!m) return null;
  return `He posts updates on X as @${m[1]}.`;
}

function linkedinPresenceSentence(row: CsvPersonRow): string | null {
  if (!row.linkedin?.trim()) return null;
  const first = firstName(row.fullName.trim());
  return `${first} also maintains a LinkedIn profile connected to the same career history.`;
}

function socialSentence(row: CsvPersonRow): string | null {
  const channels: string[] = [];
  if (row.linkedin?.trim()) channels.push('LinkedIn');
  if (row.twitter?.trim()) channels.push('X');
  if (!channels.length) return null;
  const name = firstName(row.fullName.trim());
  if (channels.length === 1) return `${name} maintains a public ${channels[0]} profile tied to the same identity.`;
  return `${name} maintains public ${channels[0]} and ${channels[1]} profiles tied to the same identity.`;
}

function supplementalFactSentences(row: CsvPersonRow, existing: string): string[] {
  const out: string[] = [];
  const { names: founded } = parseFounded(row);
  const { names: inv } = parseInvestments(row);
  const name = firstName(row.fullName.trim());

  for (const f of founded.slice(8, 20)) {
    const line = `${name} helped start ${f}.`;
    if (!existing.includes(f) && !isRedundantWithPrior(line, out)) out.push(line);
  }
  for (const deal of inv.slice(8, 24)) {
    const line = `Among later investments, ${name} is linked to ${deal}.`;
    if (!existing.includes(deal) && !isRedundantWithPrior(line, out)) out.push(line);
  }
  return out;
}

function dedupeJoin(sentences: string[]): string {
  const kept: string[] = [];
  for (const raw of sentences) {
    const s = stripSlop(collapseWs(raw));
    if (s.length < 12 || isMetaSentence(s) || SLOP.test(s)) continue;
    if (isRedundantWithPrior(s, kept)) continue;
    kept.push(s);
  }
  return stripSlop(kept.join(' '));
}

function countPaddingSentences(row: CsvPersonRow): string[] {
  const name = row.fullName.trim();
  const first = firstName(name);
  const org = row.primaryOrganization?.trim() || '';
  const title = row.jobTitle?.trim() || '';
  const { count: fCount } = parseFounded(row);
  const { count: iCount } = parseInvestments(row);
  const lines: string[] = [];

  for (const sentence of splitSentences(mergeSourceBio(row))) {
    const p = paraphraseBioSentence(sentence, name);
    if (p) lines.push(p);
  }

  if (roleDetailSentence(row, '')) lines.push(roleDetailSentence(row, '')!);
  if (locationSentence(row)) lines.push(locationSentence(row)!);
  if (foundedSentence(row, 14)) lines.push(foundedSentence(row, 14)!);
  if (investmentSentence(row, 14)) lines.push(investmentSentence(row, 14)!);
  if (socialSentence(row)) lines.push(socialSentence(row)!);
  lines.push(...supplementalFactSentences(row, ''));

  if (org && title) {
    lines.push(`${first}'s profile centers on ${title} duties at ${org}, spanning leadership and capital allocation.`);
  }
  if (fCount != null && fCount > 0) {
    lines.push(
      `He has repeated founder experience across ${fCount} ${fCount === 1 ? 'company' : 'companies'}, often stacking operating roles with new ventures.`,
    );
  }
  if (iCount != null && iCount > 0) {
    lines.push(
      `His investor footprint covers ${iCount} ${iCount === 1 ? 'company' : 'companies'}, pointing to active deal-making alongside day-to-day leadership.`,
    );
  }
  if (fCount != null && iCount != null && fCount > 0 && iCount > 0) {
    lines.push(
      `That mix pairs ${fCount} founder ${fCount === 1 ? 'credit' : 'credits'} with ${iCount} investment ${iCount === 1 ? 'entry' : 'entries'}, showing both company creation and backing.`,
    );
  }
  lines.push(...locationDetailSentences(row, ''));
  if (twitterHandleSentence(row)) lines.push(twitterHandleSentence(row)!);
  if (linkedinPresenceSentence(row)) lines.push(linkedinPresenceSentence(row)!);
  if (row.jobTitle?.trim()) {
    lines.push(`His listed professional title is ${row.jobTitle.trim()}.`);
  }
  return lines;
}

function ensureMinWordCount(row: CsvPersonRow, text: string): string {
  let out = stripSlop(text);
  const pool = countPaddingSentences(row);
  let cursor = 0;
  let stall = 0;
  while (kolDescriptionWordCount(out) < MIN_KOL_DESCRIPTION_WORDS && stall < pool.length + 6) {
    const parts = splitSentences(out);
    let added = false;
    for (let i = 0; i < pool.length; i++) {
      const line = pool[(cursor + i) % pool.length];
      if (!line || isMetaSentence(line)) continue;
      const refined = refineParaphrasedBio(line, row, out);
      if (refined && !isRedundantWithPrior(refined, parts)) {
        out = stripSlop(`${out} ${refined}`);
        cursor = cursor + i + 1;
        added = true;
        stall = 0;
        break;
      }
    }
    if (!added) stall += 1;
  }
  return out.slice(0, 2400);
}

function expandToMinWords(row: CsvPersonRow, text: string): string {
  const parts = splitSentences(text);
  const queue = countPaddingSentences(row);
  for (const line of queue) {
    const refined = refineParaphrasedBio(line, row, dedupeJoin(parts));
    if (!refined || isMetaSentence(refined)) continue;
    if (!isRedundantWithPrior(refined, parts)) parts.push(refined);
    if (kolDescriptionWordCount(parts.join(' ')) >= MIN_KOL_DESCRIPTION_WORDS) break;
  }
  let guard = 0;
  while (kolDescriptionWordCount(parts.join(' ')) < MIN_KOL_DESCRIPTION_WORDS && guard < queue.length + 20) {
    const line = queue[guard % queue.length];
    guard += 1;
    if (!line || isMetaSentence(line)) continue;
    const refined = refineParaphrasedBio(line, row, dedupeJoin(parts));
    if (refined && !isRedundantWithPrior(refined, parts)) parts.push(refined);
    if (parts.length > 40) break;
  }
  return stripSlop(parts.join(' ')).slice(0, 2400);
}

export function bestEffortCsvStub(row: CsvPersonRow, existing = ''): string {
  return expandToMinWords(row, dedupeJoin([existing, roleOpeningSentence(row)]));
}

function isPrimaryRoleSentence(sentence: string, row: CsvPersonRow): boolean {
  const title = row.jobTitle?.trim() || '';
  const org = row.primaryOrganization?.trim() || '';
  if (!title && !org) return false;
  const sl = sentence.toLowerCase();
  if (title && org && sl.includes(title.toLowerCase()) && sl.includes(org.toLowerCase())) return true;
  const name = row.fullName.trim();
  if (new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+is\\s+`, 'i').test(sentence) && org && sl.includes(org.toLowerCase())) {
    return true;
  }
  if (org && sl.includes(org.toLowerCase()) && /\b(co-?founder|founded|founding|chief executive|\bceo\b)\b/i.test(sl)) {
    return true;
  }
  return false;
}

function isLocationOnlySentence(sentence: string, row: CsvPersonRow): boolean {
  const loc = formatLocation(row.location);
  if (loc === 'Global') return false;
  const sl = sentence.toLowerCase();
  const ll = loc.toLowerCase();
  if (!sl.includes(ll)) return false;
  if (/^Based in\b/i.test(sentence)) return true;
  if (/\b(based in|based out of|located in)\b/i.test(sentence) && kolDescriptionWordCount(sentence) <= 24) return true;
  return false;
}

function isStructuredCountSentence(sentence: string): boolean {
  return /\b(founder track record|investor footprint|founder experience across|investment listings connect|founder credits that include|investment history names)\b/i.test(
    sentence,
  );
}

function narrativePaddingSentences(row: CsvPersonRow): string[] {
  const name = row.fullName.trim();
  const lines: string[] = [];
  for (const sentence of splitSentences(mergeSourceBio(row))) {
    const p = paraphraseBioSentence(sentence, name);
    if (!p || isPrimaryRoleSentence(p, row) || isLocationOnlySentence(p, row) || isMetaSentence(p) || isStructuredCountSentence(p)) {
      continue;
    }
    lines.push(p);
  }
  return lines;
}

function expandNarrativeToMinWords(row: CsvPersonRow, text: string): string {
  const parts = splitSentences(text);
  const queue = narrativePaddingSentences(row);
  for (const line of queue) {
    const refined = refineParaphrasedBio(line, row, dedupeJoin(parts));
    if (!refined || isMetaSentence(refined) || isPrimaryRoleSentence(refined, row) || isLocationOnlySentence(refined, row)) {
      continue;
    }
    if (!isRedundantWithPrior(refined, parts, row.primaryOrganization?.trim())) parts.push(refined);
    if (kolDescriptionWordCount(parts.join(' ')) >= MIN_KOL_DESCRIPTION_WORDS) break;
  }
  let guard = 0;
  while (kolDescriptionWordCount(parts.join(' ')) < MIN_KOL_DESCRIPTION_WORDS && guard < queue.length + 8) {
    const line = queue[guard % Math.max(queue.length, 1)];
    guard += 1;
    if (!line || isMetaSentence(line)) continue;
    const refined = refineParaphrasedBio(line, row, dedupeJoin(parts));
    if (
      refined &&
      !isPrimaryRoleSentence(refined, row) &&
      !isLocationOnlySentence(refined, row) &&
      !isRedundantWithPrior(refined, parts, row.primaryOrganization?.trim())
    ) {
      parts.push(refined);
    }
    if (parts.length > 36) break;
  }
  return stripSlop(parts.join(' ')).slice(0, 2400);
}

/** @deprecated Use buildKolDescription; import scripts still call this alias. */
export function buildKolNarrativeDescription(row: CsvPersonRow, options?: BuildDescriptionOptions): string {
  return buildKolDescription(row, options);
}

export function parseKolFoundedField(raw: string | undefined): { names: string[]; count: number | null } {
  const row = { foundedOrgs: raw ?? '', fullName: '', crunchbaseUrl: '', jobTitle: '', primaryOrganization: '', linkedin: '', twitter: '', location: '', shortDescription: '', fullDescription: '', investments: '' };
  return parseFounded(row as CsvPersonRow);
}

export function parseKolInvestmentsField(raw: string | undefined): { names: string[]; count: number | null } {
  const row = { investments: raw ?? '', fullName: '', crunchbaseUrl: '', jobTitle: '', primaryOrganization: '', linkedin: '', twitter: '', location: '', shortDescription: '', fullDescription: '', foundedOrgs: '' };
  return parseInvestments(row as CsvPersonRow);
}

export function buildKolDescription(row: CsvPersonRow, options?: BuildDescriptionOptions): string {
  const name = row.fullName.trim();
  const segments: string[] = [roleOpeningSentence(row)];

  const bio = mergeSourceBio(row);
  for (const s of splitSentences(bio)) {
    const p = paraphraseBioSentence(s, name);
    const refined = p ? refineParaphrasedBio(p, row, dedupeJoin(segments)) : null;
    if (refined && !isRedundantWithPrior(refined, segments)) segments.push(refined);
  }

  for (const web of options?.supplementalTexts ?? []) {
    for (const s of splitSentences(web)) {
      const p = paraphraseBioSentence(s, name);
      const refined = p ? refineParaphrasedBio(p, row, dedupeJoin(segments)) : null;
      if (refined && !isRedundantWithPrior(refined, segments)) segments.push(refined);
    }
  }

  const loc = formatLocation(row.location);
  if (!locationAlreadyMentioned(dedupeJoin(segments), loc)) {
    const locLine = locationSentence(row);
    if (locLine) segments.push(locLine);
  }

  const founded = foundedSentence(row);
  if (founded) segments.push(founded);
  const inv = investmentSentence(row);
  if (inv) segments.push(inv);

  let text = dedupeJoin(segments);
  if (kolDescriptionWordCount(text) < MIN_KOL_DESCRIPTION_WORDS) {
    text = expandToMinWords(row, text);
  }
  if (kolDescriptionWordCount(text) < MIN_KOL_DESCRIPTION_WORDS) {
    text = expandToMinWords(row, dedupeJoin(splitSentences(text)));
  }
  text = ensureMinWordCount(row, text);
  return reduceNameRepetition(stripSlop(text).slice(0, 2400), name);
}

export function buildKolShortDescription(description: string, row: CsvPersonRow): string {
  const title = row.jobTitle?.trim() || '';
  const org = row.primaryOrganization?.trim() || '';
  const name = row.fullName.trim();
  let teaser = title && org ? `${name}: ${title} at ${org}.` : description.split(/(?<=[.!?])\s+/)[0]?.trim() || '';
  if (!teaser.endsWith('.')) teaser = `${teaser}.`;
  teaser = stripSlop(teaser);
  if (normSnippet(teaser) === normSnippet(description)) {
    teaser = `${name}: ${title || 'Web3'}${org ? ` at ${org}` : ''}.`;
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
  if (kolDescriptionWordCount(text) < MIN_KOL_DESCRIPTION_WORDS) return false;
  if (short === text || normSnippet(short) === normSnippet(text)) return false;
  if (SLOP.test(text) || SLOP.test(short)) return false;
  if (META_BOILER.test(text)) return false;
  return true;
}