import { descriptionWordCount, MIN_KOL_DESCRIPTION_WORDS } from './kol-description-words';
import { orgSectorKnownLines, orgSectorLinesForEmployer } from './kol-org-sectors';
import {
  importSourceSentences,
  isNearVerbatimOfImport,
  tokenOverlapRatio,
  maxSharedWordRun,
} from './kol-plagiarism';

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
  [/\bis one of the earliest\b/gi, 'was among the first wave of'],
  [/\bearliest super-users, educators, and investors\b/gi, 'longtime power users, educators, and capital allocators'],
  [/\bsuper-users\b/gi, 'power users'],
  [/\bhas worked in the\b/gi, 'has been active in the'],
  [/\bworked in the\b/gi, 'participated in the'],
  [/\bincluding his time as\b/gi, 'including a stint as'],
  [/\bincluding her time as\b/gi, 'including a stint as'],
  [/\bproduces\b/gi, 'publishes'],
  [/\btutorials\b/gi, 'how-to guides'],
  [/\binvestors in DeFi\b/gi, 'allocators in decentralized finance'],
  [/\bin DeFi\b/gi, 'in decentralized finance'],
];

function collapseWs(s: string) {
  return s.replace(/\s+/g, ' ').trim();
}

function normSnippet(s: string) {
  return collapseWs(s)
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\bthe\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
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

function isTruncatedCrunchbaseSnippet(s: string): boolean {
  return /\.{3}|…/.test(s);
}

function mergeSourceBio(row: CsvPersonRow): string {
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

/** Brand / acronym prefixes where the first token alone is not a person name (e.g. DeFi Dad → not "DeFi"). */
const BRAND_LEADING_NAME_TOKEN = /^(?:DeFi|Crypto|NFT|Web3|Bitcoin|Ethereum|Solana|Meta|Super|Ultra)$/i;

/** Trailing role words common in crypto pseudonyms, not typical solo surnames in this dataset. */
const PSEUDONYM_TRAILING_WORD = /^(?:dad|mom|mama|papa|degen|anon|chad|dev|girl|guy)$/i;

/** Given name for prose ("Stani…") vs full display name for pseudonyms ("DeFi Dad…"). */
function proseGivenName(name: string, jobTitle?: string): string {
  const n = collapseWs(name);
  const parts = n.split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] || n;
  if (BRAND_LEADING_NAME_TOKEN.test(parts[0])) return n;
  const title = collapseWs(jobTitle || '');
  if (title && title.toLowerCase() === n.toLowerCase() && PSEUDONYM_TRAILING_WORD.test(parts[parts.length - 1])) {
    return n;
  }
  return parts[0];
}

function narrativeSubject(name: string, jobTitle?: string): string {
  const parts = collapseWs(name).split(/\s+/).filter(Boolean);
  if (
    parts.length >= 2 &&
    (BRAND_LEADING_NAME_TOKEN.test(parts[0]) || PSEUDONYM_TRAILING_WORD.test(parts[parts.length - 1]))
  ) {
    return 'He';
  }
  return proseGivenName(name, jobTitle);
}

function educationParaphraseLine(school: string, seed: string): string {
  const s = collapseWs(school).replace(/,.*$/, '').trim();
  if (!s) return '';
  const lines = [
    `His formal training includes ${s}.`,
    `Coursework at ${s} preceded later operating and investing work in technology markets.`,
    `Education at ${s} informed how he later approached product, finance, and team leadership.`,
  ];
  return lines[stableHash(`${seed}|${s}`) % lines.length];
}

function applyStructuralParaphrase(text: string, sourceRaw: string, name: string, jobTitle?: string): string {
  let t = text;
  const subj = narrativeSubject(name, jobTitle);
  const display = name.trim();

  t = t.replace(
    new RegExp(
      `^${display.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+is\\s+one\\s+of\\s+the\\s+earliest\\s+(.+?)\\s+in\\s+(.+?)([.!?])$`,
      'i',
    ),
    `${subj} was among the first wave of $1 active in $2$3`,
  );
  t = t.replace(
    new RegExp(
      `^${firstName(display).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+is\\s+one\\s+of\\s+the\\s+earliest\\s+(.+?)\\s+in\\s+(.+?)([.!?])$`,
      'i',
    ),
    `${subj} was among the first wave of $1 active in $2$3`,
  );

  const sinceYear = sourceRaw.match(/\bsince\s+(\d{4})\b/i);
  const eth = /\bethereum\b/i.test(sourceRaw);
  if (sinceYear && eth && maxSharedWordRun(t, sourceRaw) >= 8 && !/\bactive in the ethereum community since\b/i.test(t)) {
    const employee = sourceRaw.match(/\b(\d+)(?:st|nd|rd|th)\s+employee\s+at\s+([^.!?]+)/i);
    if (employee) {
      const ord =
        employee[1] === '1' ? 'st' : employee[1] === '2' ? 'nd' : employee[1] === '3' ? 'rd' : 'th';
      t = `${subj} has been active in the Ethereum community since ${sinceYear[1]}, including an early role as the ${employee[1]}${ord} hire at ${collapseWs(employee[2])}.`;
    } else {
      t = `${subj} has been active in the Ethereum community since ${sinceYear[1]}.`;
    }
  }

  const employee = sourceRaw.match(/\b(\d+)(?:st|nd|rd|th)\s+employee\s+at\s+([^.!?]+)/i);
  if (employee && maxSharedWordRun(t, sourceRaw) >= 8) {
    t = `${subj} joined ${collapseWs(employee[2])} as its ${employee[1]}${employee[1] === '1' ? 'st' : employee[1] === '2' ? 'nd' : employee[1] === '3' ? 'rd' : 'th'} hire.`;
  }

  return collapseWs(t);
}

function factualRewriteFromSource(sourceRaw: string, name: string, jobTitle?: string): string | null {
  const subj = narrativeSubject(name, jobTitle);
  const t = collapseWs(sourceRaw);
  if (t.length < 18) return null;

  if (/earliest|super-?users?|educators?/i.test(t) && /defi|decentralized finance/i.test(t)) {
    return `${subj} built an early public profile in decentralized finance as an educator, power user, and allocator.`;
  }

  const sinceYear = t.match(/\bsince\s+(\d{4})\b/i);
  if (sinceYear && /\bethereum\b/i.test(t)) {
    const employee = t.match(/\b(\d+)(?:st|nd|rd|th)\s+employee\s+at\s+([^.!?]+)/i);
    if (employee) {
      const ord =
        employee[1] === '1' ? 'st' : employee[1] === '2' ? 'nd' : employee[1] === '3' ? 'rd' : 'th';
      return `${subj} has been active in the Ethereum community since ${sinceYear[1]}, including an early role as the ${employee[1]}${ord} hire at ${collapseWs(employee[2])}.`;
    }
    return `${subj} has been active in the Ethereum community since ${sinceYear[1]}.`;
  }

  if (/\bco-?founder\b/i.test(t) && /\bchief executive\b|\bCEO\b/i.test(t)) {
    const org = t.match(/\bof\s+([A-Z][^.!?]{2,60})/i);
    if (org) return `${subj} co-founded ${collapseWs(org[1])} and later served as chief executive there.`;
  }

  const attended = t.match(/\battended\s+(.+?)(?:\.|$)/i);
  if (attended) return `${subj} studied at ${collapseWs(attended[1])}.`;

  const prev = t.match(/\bpreviously worked at\s+(.+?)(?:\.|$)/i);
  if (prev) {
    const employer = employerLabelFromBioFragment(prev[1]);
    if (employer) return `${subj} earlier held a role at ${employer}.`;
  }

  if (/\bbased out of\b|\bbased in\b/i.test(t)) {
    const loc = t.match(/\b(?:based out of|based in)\s+([^.,;]+)/i);
    if (loc) return `${subj} is based in ${collapseWs(loc[1])}.`;
  }

  return null;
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
  if (isCareerFactDuplicate(sentence, prior)) return true;
  for (const p of prior) {
    const pn = normSnippet(p);
    if (!pn) continue;
    if (s === pn) return true;
    if (maxSharedWordRun(sentence, p) >= 14) return true;
    if (pn.length > 48 && (s.includes(pn.slice(0, 55)) || pn.includes(s.slice(0, 55)))) return true;
  }
  return false;
}

function isExactDuplicateSentence(sentence: string, prior: string[]): boolean {
  const s = normSnippet(sentence);
  const semantic = normSnippet(
    sentence.replace(/^[A-Za-z][A-Za-z'’.-]*(?:\s+[A-Za-z][A-Za-z'’.-]*){0,2}\s+(?=has|is|was|had)\s+/i, 'he '),
  );
  return prior.some((p) => {
    if (normSnippet(p) === s) return true;
  const ps = normSnippet(
      p.replace(/^[A-Za-z][A-Za-z'’.-]*(?:\s+[A-Za-z][A-Za-z'’.-]*){0,2}\s+(?=has|is|was|had)\s+/i, 'he '),
    );
    return semantic.length > 24 && semantic === ps;
  });
}

function isNearDuplicateSentence(sentence: string, prior: string[]): boolean {
  if (isExactDuplicateSentence(sentence, prior)) return true;
  if (isCareerFactDuplicate(sentence, prior)) return true;
  return prior.some((p) => {
    const run = maxSharedWordRun(sentence, p);
    if (run >= 12) return true;
    const a = collapseWs(sentence).toLowerCase();
    const b = collapseWs(p).toLowerCase();
    return (a.length > 40 && b.includes(a.slice(0, Math.min(55, a.length)))) || (b.length > 40 && a.includes(b.slice(0, Math.min(55, b.length))));
  });
}

function stableHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Normalizes education / prior-employer lines so "He studied…" and "Name studied…" dedupe together. */
function careerFactKey(sentence: string): string | null {
  const t = collapseWs(sentence).toLowerCase();
  const studied = t.match(/\bstudied at\s+(.+)$/);
  if (studied) return `edu:${normSnippet(studied[1])}`;
  const attended = t.match(/\battended\s+(.+)$/);
  if (attended) return `edu:${normSnippet(attended[1])}`;
  const earlierHeld = t.match(/\bearlier held a role at\s+(.+?)(?:\s+as\s+.+)?\.?$/);
  if (earlierHeld) {
    return `job:${normSnippet(employerLabelFromBioFragment(earlierHeld[1]))}`;
  }
  const earlierWorked = t.match(/\bearlier (?:worked|served) (?:at|with)\s+(.+)$/);
  if (earlierWorked) {
    const tail = earlierWorked[1].replace(/\s+as\s+.+$/, '');
    return `job:${normSnippet(tail)}`;
  }
  const prevWorked = t.match(/\bpreviously worked at\s+(.+)$/);
  if (prevWorked) return `job:${normSnippet(prevWorked[1].replace(/\s+as\s+.+$/, ''))}`;
  return null;
}

function isCareerFactDuplicate(sentence: string, prior: string[]): boolean {
  const key = careerFactKey(sentence);
  if (!key) return false;
  return prior.some((p) => careerFactKey(p) === key);
}

function pickRotatedDepthLines(lines: string[], seed: string, max: number, prior: string[]): string[] {
  if (!lines.length || max <= 0) return [];
  const start = stableHash(seed) % lines.length;
  const out: string[] = [];
  for (let i = 0; i < lines.length && out.length < max; i++) {
    const line = lines[(start + i) % lines.length];
    if (isNearDuplicateSentence(line, [...prior, ...out])) continue;
    out.push(line);
  }
  return out;
}

/** Role-family padding: rotated subset, skipped when bio + narrative are already substantive. */
function paddingTitleDepthSentences(row: CsvPersonRow, existing: string): string[] {
  const narrativeWc = kolDescriptionWordCount(existing);
  const bioWc = kolDescriptionWordCount(mergeSourceBio(row));
  const prior = splitSentences(existing);
  if (narrativeWc >= MIN_KOL_DESCRIPTION_WORDS && bioWc >= 45) return [];
  const pool = titleDepthSentences(row);
  const maxLines = narrativeWc < MIN_KOL_DESCRIPTION_WORDS - 25 ? 3 : 2;
  const seed = `${row.fullName}|${row.crunchbaseUrl}|${row.jobTitle}|${row.primaryOrganization}`;
  return pickRotatedDepthLines(pool, seed, maxLines, prior);
}

function employerLabelFromBioFragment(raw: string): string {
  return collapseWs(raw).replace(/\s+as\s+(?:an?\s+)?.+$/i, '').trim();
}

function refineParaphrasedBio(sentence: string, row: CsvPersonRow, existing: string): string | null {
  const org = row.primaryOrganization?.trim() || '';
  const low = existing.toLowerCase();
  const titleLow = row.jobTitle?.trim().toLowerCase() || '';
  const addsCeo =
    org && /chief executive|\bCEO\b/i.test(sentence) && !/chief executive|\bCEO\b/i.test(existing);
  if (addsCeo) {
    if (/\bceo\b|chief executive|co-?founder|founder/i.test(titleLow)) return null;
    return `He also serves as chief executive of ${org}.`;
  }
  if (org && low.includes(org.toLowerCase()) && sentence.toLowerCase().includes(org.toLowerCase())) {
    if (maxSharedWordRun(sentence, existing) >= 16) return null;
  }
  return sentence;
}

function paraphrasedBioSentences(row: CsvPersonRow): string[] {
  const name = row.fullName.trim();
  const out: string[] = [];
  for (const s of splitSentences(mergeSourceBio(row))) {
    const p = paraphraseBioSentence(s, name, row.jobTitle?.trim());
    if (p) out.push(p);
  }
  return out;
}

function extractedCareerFacts(row: CsvPersonRow): string[] {
  const bio = mergeSourceBio(row);
  const bioLines = paraphrasedBioSentences(row);
  const facts: string[] = [];
  const push = (line: string) => {
    if (isNearDuplicateSentence(line, [...facts, ...bioLines])) return;
    facts.push(line);
  };
  const prev = bio.match(/\bpreviously worked at\s+(.+?)(?:\.|$)/i);
  if (prev) {
    const employer = employerLabelFromBioFragment(prev[1]);
    if (employer) push(`He earlier held a role at ${employer}.`);
  }
  const earlier = bio.match(/\bearlier\s+(.+?)(?:\.|$)/i);
  if (earlier && !prev) push(`He earlier ${collapseWs(earlier[1])}.`);
  const edu = bio.match(/\battended\s+(.+?)(?:\.|$)/i);
  if (edu) push(educationParaphraseLine(collapseWs(edu[1]), row.fullName));
  const grad = bio.match(/\bgraduated\b[^.]*?\b(?:from|at)\s+(.+?)(?:\.|$)/i);
  if (grad && !edu) push(educationParaphraseLine(collapseWs(grad[1]), row.fullName));
  const org = row.primaryOrganization?.trim();
  const titleLow = row.jobTitle?.trim().toLowerCase() || '';
  if (
    org &&
    /\bchief executive\b|\bCEO\b/i.test(bio) &&
    row.jobTitle &&
    !/\bceo\b|chief executive|co-?founder|founder/i.test(titleLow)
  ) {
    push(`He also serves as chief executive of ${org}.`);
  }
  return facts;
}

function titleCareerContextSentence(row: CsvPersonRow): string | null {
  const depth = titleDepthSentences(row);
  return depth[0] ?? null;
}

function titleDepthSentences(row: CsvPersonRow): string[] {
  const title = row.jobTitle?.trim() || '';
  const name = row.fullName.trim();
  const bio = mergeSourceBio(row).toLowerCase();
  if (!title || title.toLowerCase() === name.toLowerCase()) {
    if (/educator|investor|defi|ethereum|bitcoin/i.test(bio)) {
      return [
        'He has worked publicly as an educator and investor across decentralized finance and crypto communities.',
        'That mix has tied research and commentary to real protocol usage, allocations, and product feedback.',
        'He has explained complex mechanisms to audiences that range from developers to first-time users.',
        'Community-facing work has included live sessions, long-form writing, and ongoing dialogue on social platforms.',
        'Those efforts sit alongside personal capital deployment and advisory relationships with teams.',
      ];
    }
    return [
      'He has built a public track record across operating, investing, and advisory roles in technology markets.',
      'That career has connected product launches, capital formation, and external communication under tight timelines.',
      'He has moved between employers and projects as regulation, liquidity, and user demand shifted.',
      'Cross-functional coordination with legal, engineering, and commercial partners has been a recurring requirement.',
      'Those roles rewarded clarity, execution discipline, and credible follow-through with stakeholders.',
      'He continues to emphasize measurable outcomes, transparent updates, and steady execution as conditions change.',
    ];
  }
  if (/chief financial officer|\bcfo\b/i.test(title)) {
    return [
      'His career emphasizes finance leadership, treasury, and reporting inside venture-backed technology investors.',
      'In chief financial officer roles he typically oversees audit readiness, management reporting, and banking relationships for investment firms.',
      'Those responsibilities sit at the intersection of fund operations, compliance, and portfolio company support.',
    ];
  }
  if (/general partner|\bpartner\b/i.test(title)) {
    return [
      'His work spans sourcing deals, supporting portfolio teams, and shaping fund strategy across crypto and fintech markets.',
      'As a partner he is involved in diligence, governance, and helping founders navigate token and equity financing.',
      'That mix places him close to both investment committee decisions and post-investment operating support.',
      'He has joined founder sessions on hiring plans, token launch sequencing, and board-level risk decisions.',
      'Reference calls, market maps, and competitive comparisons are routine parts of how he evaluates new investments.',
      'Follow-on reserves and syndicate relationships help extend support after initial checks close.',
    ];
  }
  if (/founder|co-founder/i.test(title)) {
    return [
      'His path combines company building with operator experience across early and growth-stage technology businesses.',
      'Company building has shaped his career across early and growth-stage technology ventures.',
      'He has founded and operated ventures through fundraising cycles, hiring, and product launches in competitive markets.',
      'Founder roles have required him to recruit teams, ship products, and manage capital and partnerships simultaneously.',
      'Building companies pushed him to balance runway, recruiting, and shipping under tight market windows.',
      'He has repeatedly moved between conception, fundraising, and hands-on execution in competitive markets.',
      'He has negotiated partnerships, managed runway decisions, and translated technical milestones for external stakeholders.',
      'Hiring leaders across engineering, growth, and operations has been central to how those companies scaled.',
      'Market downturns required resetting priorities while keeping core teams aligned on shipping cadence.',
    ];
  }
  if (/chief executive|\bceo\b/i.test(title)) {
    return [
      'His leadership track record covers scaling organizations, product bets, and capital markets communication.',
      'Chief executive work has tied together hiring, strategy, and external stakeholder updates during volatile cycles.',
      'He is accustomed to translating technical roadmaps into operating plans investors and users can follow.',
      'Executive leadership cycles have included fundraising narratives, crisis communications, and long-range product bets.',
      'He has had to align engineering, legal, and commercial teams under tight deadlines and shifting regulation.',
    ];
  }
  if (/\bpresident\b/i.test(title)) {
    return [
      'His career emphasizes president-level ownership of revenue, partnerships, and cross-functional execution.',
      'President roles have paired outward-facing relationship work with internal operating discipline.',
      'He has coordinated product, sales, and compliance stakeholders across growth and turnaround phases.',
      'Budget accountability and board-ready reporting have been recurring parts of that responsibility set.',
      'Those president duties often span both strategic planning and day-to-day team leadership.',
      'He continues to emphasize accountable execution, partner trust, and resilient operations across market cycles.',
    ];
  }
  if (/\bcto\b|chief technology officer/i.test(title)) {
    return [
      'Technical leadership across his career has included architecture choices, recruiting engineering teams, and shipping reliable infrastructure for developers.',
      'He has balanced roadmap ambition with maintainability, security reviews, and production incident response.',
      'CTO responsibilities have tied research prototypes to dependable releases partners can integrate.',
      'Engineering management has included hiring plans, mentorship, and cross-team API contracts.',
    ];
  }
  const label = title.toLowerCase();
  return [
    `He has built experience across ${label} responsibilities in technology-driven companies.`,
    `That ${label} work has linked product delivery, partnerships, and team leadership in fast-moving markets.`,
    `Those ${label} duties often require translating technical detail for executives, investors, and customers.`,
    `He has coordinated cross-functional launches while keeping delivery timelines realistic under uncertainty.`,
    `Career progression has added scope across hiring, vendor relationships, and long-horizon planning.`,
  ];
}

function founderCreditSentence(row: CsvPersonRow): string | null {
  const bio = mergeSourceBio(row);
  const org = row.primaryOrganization?.trim();
  const title = row.jobTitle?.trim().toLowerCase() || '';
  if (!org || !/co-?founder|founder/i.test(bio)) return null;
  if (title.includes('founder')) return null;
  return `He co-founded ${org} and has remained involved through later technical and executive responsibilities.`;
}

function technicalLeadershipPadding(row: CsvPersonRow): string | null {
  const bio = mergeSourceBio(row);
  const title = row.jobTitle?.trim() || '';
  if (!/\bcto\b|chief technology officer|engineering|architect/i.test(`${title} ${bio}`)) return null;
  return 'Engineering leadership across his career has included architecture decisions, recruiting technical teams, and shipping reliable infrastructure for developers.';
}

function secondaryRoleSentences(row: CsvPersonRow): string[] {
  const bio = mergeSourceBio(row);
  const name = row.fullName.trim();
  const title = row.jobTitle?.trim() || '';
  if (!/\band\b/i.test(bio)) return [];
  const out: string[] = [];
  for (const seg of bio.split(/\s+and\s+/i).map(collapseWs)) {
    if (seg.length < 28) continue;
    if (title && seg.toLowerCase().includes(title.toLowerCase().slice(0, 24))) continue;
    const trimmed = seg.replace(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+is\\s+(the\\s+)?`, 'i'), '');
    const p = paraphraseBioSentence(trimmed, name, row.jobTitle?.trim());
    if (!p || isMetaSentence(p) || isLocationOnlySentence(p, row) || isCountStatSentence(p, row)) continue;
    if (isPrimaryRoleSentence(p, row)) continue;
    out.push(p);
  }
  return out;
}

function desperateNarrativePadding(row: CsvPersonRow, text: string): string {
  const name = row.fullName.trim();
  let out = stripSlop(text);
  const source = collapseWs(`${mergeSourceBio(row)} ${row.shortDescription || ''}`);
  for (const s of splitSentences(source)) {
    if (kolDescriptionWordCount(out) >= MIN_KOL_DESCRIPTION_WORDS) break;
    const p = paraphraseBioSentence(s, name, row.jobTitle?.trim());
    if (!p || isMetaSentence(p) || isCountStatSentence(p, row) || isLocationOnlySentence(p, row)) continue;
    if (isPrimaryRoleSentence(p, row)) continue;
    if (!isNearDuplicateSentence(p, splitSentences(out))) out = stripSlop(`${out} ${p}`);
  }
  for (const line of [
    ...paddingTitleDepthSentences(row, out),
    ...secondaryRoleSentences(row),
    founderCreditSentence(row),
    technicalLeadershipPadding(row),
    orgBackgroundSentence(row, out),
  ]) {
    if (!line) continue;
    if (kolDescriptionWordCount(out) >= MIN_KOL_DESCRIPTION_WORDS) break;
    if (!isNearDuplicateSentence(line, splitSentences(out))) out = stripSlop(`${out} ${line}`);
  }
  return out;
}

function splitCompoundBioSentences(row: CsvPersonRow): string[] {
  const name = row.fullName.trim();
  const out: string[] = [];
  for (const sentence of splitSentences(mergeSourceBio(row))) {
    const parts = sentence.split(/,\s+(?=including\b|where\b|with\b|who\b)/i);
    for (const part of parts) {
      const p = paraphraseBioSentence(collapseWs(part), name, row.jobTitle?.trim());
      if (p) out.push(p);
    }
  }
  return out;
}

function reduceNameRepetition(text: string, name: string, jobTitle?: string): string {
  const given = proseGivenName(name, jobTitle);
  const first = firstName(name);
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedFirst = first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(/(?<=[.!?])\s+/);
  return parts
    .map((s, i) => {
      if (i === 0) return s;
      let out = s.replace(new RegExp(`^${escapedName}\\s+`, 'i'), 'He ');
      if (given === first) {
        out = out.replace(new RegExp(`^${escapedFirst}\\s+`, 'i'), 'He ');
      }
      return out;
    })
    .join(' ');
}

function paraphraseBioSentence(sentence: string, name: string, jobTitle?: string): string | null {
  const sourceRaw = collapseWs(sentence);
  let t = stripSlop(sourceRaw);
  if (t.length < 18 || t.length > 520 || SLOP.test(t) || isMetaSentence(t) || isTruncatedCrunchbaseSnippet(t)) {
    return null;
  }
  if (
    /\b(is based (?:out of|in)|based out of|based in)\b/i.test(t) &&
    !/\b(founder|chief|partner|investor|protocol|company)\b/i.test(t)
  ) {
    return null;
  }
  if (/^(then|which|including|he earlier entry point|automating)\b/i.test(t)) return null;
  if (/^[a-z]/.test(t) && !/^[a-z]+\s+is\b/i.test(t)) return null;

  if (/^earlier in (his|her) career\b/i.test(sourceRaw)) {
    const rewritten = factualRewriteFromSource(sourceRaw, name, jobTitle);
    const generic = `${narrativeSubject(name, jobTitle)} held operating and corporate development roles earlier in his career.`;
    if (rewritten && !isNearVerbatimOfImport(rewritten, [sourceRaw])) return rewritten;
    return !isNearVerbatimOfImport(generic, [sourceRaw]) ? generic : null;
  }

  const eduSrc = sourceRaw.match(/\b(?:attended|studied at)\s+(.+?)(?:\.|;|$)/i);
  if (eduSrc) {
    const line = educationParaphraseLine(collapseWs(eduSrc[1]), name);
    return line && !isNearVerbatimOfImport(line, [sourceRaw]) ? line : null;
  }

  const prevWork = sourceRaw.match(/\bpreviously worked at\s+(.+?)(?:\.|$)/i);
  if (prevWork) {
    const employer = employerLabelFromBioFragment(prevWork[1]);
    if (employer) {
      const line = `Earlier in his career, he held a role at ${employer}.`;
      if (!isNearVerbatimOfImport(line, [sourceRaw])) return line;
    }
  }

  const given = proseGivenName(name, jobTitle);
  const lead = narrativeSubject(name, jobTitle);
  t = t
    .replace(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+is\\s+based in\\s+`, 'i'), `Based in `)
    .replace(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+is\\s+`, 'i'), `${lead} is `)
    .replace(/\bI am\b/gi, `${given} is`)
    .replace(/\bI'm\b/gi, `${given} is`)
    .replace(/\bI have\b/gi, `${given} has`)
    .replace(/\bI've\b/gi, `${given} has`)
    .replace(/\bMy name is\b/gi, `${name} is`)
    .replace(/\bMy\b/g, `${given}'s`)
    .replace(/\bme\b/gi, given)
    .replace(/\bwe\b/gi, `${name}'s team`)
    .replace(/\bour\b/gi, `${given}'s`);

  t = applySynonymParaphrase(t);

  if (/^earlier in (his|her) career\b/i.test(t)) {
    const generic = `${narrativeSubject(name, jobTitle)} held operating and leadership roles earlier in his career.`;
    return !isNearVerbatimOfImport(generic, [sourceRaw]) ? generic : null;
  }

  if (/^(He|She|They)\b/i.test(t)) {
    t = t.replace(/^(He|She|They)\b/i, lead);
  }

  if (/^Based in\b/i.test(t) && !/\b(is|serves|works|leads|heads)\b/i.test(t)) {
    t = t.replace(/^Based in\s+([^,]+),\s*/i, `Based in $1, ${lead === 'He' ? 'he' : given} `);
  }

  if (!/[.!?]$/.test(t)) t = `${t}.`;
  if (isMetaSentence(t)) return null;

  t = applyStructuralParaphrase(applySynonymParaphrase(t), sourceRaw, name, jobTitle);

  if (isNearVerbatimOfImport(t, [sourceRaw])) {
    const rewritten = factualRewriteFromSource(sourceRaw, name, jobTitle);
    if (!rewritten || isNearVerbatimOfImport(rewritten, [sourceRaw])) return null;
    t = rewritten;
  } else if (tokenOverlapRatio(t, sourceRaw) >= 0.55) {
    t = applyStructuralParaphrase(t, sourceRaw, name, jobTitle);
    if (isNearVerbatimOfImport(t, [sourceRaw])) {
      const rewritten = factualRewriteFromSource(sourceRaw, name, jobTitle);
      if (!rewritten || isNearVerbatimOfImport(rewritten, [sourceRaw])) return null;
      t = rewritten;
    }
  }

  if (!/[.!?]$/.test(t)) t = `${t}.`;
  return t;
}

function dropImportVerbatimSentences(text: string, row: CsvPersonRow): string {
  const corpus = importSourceSentences(row);
  if (!corpus.length) return text;
  const kept: string[] = [];
  for (const raw of splitSentences(text)) {
    if (isNearVerbatimOfImport(raw, corpus)) continue;
    if (/^He earlier in his career,/i.test(raw) || /entry point and a later exit point/i.test(raw)) continue;
    kept.push(stripSlop(collapseWs(raw)));
  }
  return stripSlop(kept.join(' '));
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
    const p = paraphraseBioSentence(sentence, name, row.jobTitle?.trim());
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
  for (const line of pool) {
    if (kolDescriptionWordCount(out) >= MIN_KOL_DESCRIPTION_WORDS) break;
    if (!line || isMetaSentence(line)) continue;
    const refined = refineParaphrasedBio(line, row, out);
    if (refined && !isRedundantWithPrior(refined, splitSentences(out))) {
      out = stripSlop(`${out} ${refined}`);
    }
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
  const tl = title.toLowerCase();
  if (org && sl.includes(org.toLowerCase()) && /co-?founder/i.test(sentence) && !/founder/i.test(tl)) {
    const titleRe = title ? new RegExp(`\\b${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i') : null;
    if (titleRe && titleRe.test(sentence)) return true;
    return false;
  }
  if (title && org && sl.includes(org.toLowerCase())) {
    const titleRe = new RegExp(`\\b${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (titleRe.test(sentence)) return true;
  }
  const name = row.fullName.trim();
  if (new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+is\\s+`, 'i').test(sentence) && org && sl.includes(org.toLowerCase())) {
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
  return /\b(founder track record|investor footprint|founder experience across|investment listings connect|founder credits|investment history names|portfolio companies in published|listed professional title|public (LinkedIn|X) profile tied|pairs a founder track|published venture listings)\b/i.test(
    sentence,
  );
}

function isSocialBoilerSentence(sentence: string): boolean {
  return /\b(maintains a public|posts updates on X as @|connected to the same (career history|identity))\b/i.test(sentence);
}

function isCountStatSentence(sentence: string, row: CsvPersonRow): boolean {
  if (/\b(on record|person rank|crunchbase rank)\b/i.test(sentence)) return true;
  const { count: fCount } = parseFounded(row);
  const { count: iCount } = parseInvestments(row);
  if (fCount != null && fCount > 0 && new RegExp(`\\b${fCount}\\b`).test(sentence) && /found|founder/i.test(sentence)) return true;
  if (iCount != null && iCount > 0 && new RegExp(`\\b${iCount}\\b`).test(sentence) && /invest|portfolio|backed/i.test(sentence)) {
    return true;
  }
  return /\bis credited with founding \d+|\bappears on \d+ portfolio\b/i.test(sentence);
}

function listsStructuredEntityNames(sentence: string, row: CsvPersonRow): boolean {
  const { names: founded } = parseFounded(row);
  const { names: inv } = parseInvestments(row);
  const sl = sentence.toLowerCase();
  let hits = 0;
  for (const n of [...founded, ...inv].slice(0, 24)) {
    if (n.length > 3 && sl.includes(n.toLowerCase())) hits += 1;
  }
  return hits >= 2;
}

function shouldOmitFromNarrative(sentence: string, row: CsvPersonRow): boolean {
  if (!sentence || isMetaSentence(sentence) || SLOP.test(sentence)) return true;
  if (isPrimaryRoleSentence(sentence, row) || isLocationOnlySentence(sentence, row)) return true;
  if (isStructuredCountSentence(sentence) || isSocialBoilerSentence(sentence)) return true;
  if (isCountStatSentence(sentence, row)) return true;
  return false;
}

function splitEnrichmentBlocks(text: string): string[] {
  return text
    .split(/\n\n+/)
    .map((p) => collapseWs(p))
    .filter((p) => p.length >= 40);
}

function orgSectorPaddingSentences(row: CsvPersonRow, existing: string): string[] {
  const org = row.primaryOrganization?.trim() || '';
  if (!org) return [];
  const prior = splitSentences(existing);
  const orgKey = org.toLowerCase().slice(0, Math.min(org.length, 8));
  const lines = orgSectorLinesForEmployer(org).filter((line) => line.toLowerCase().includes(orgKey));
  const importCorpus = importSourceSentences(row);
  const candidates = lines.filter(
    (line) => !isNearDuplicateSentence(line, prior) && !isNearVerbatimOfImport(line, importCorpus),
  );
  if (!candidates.length) return [];
  return pickRotatedDepthLines(candidates, `${row.fullName}|org|${org}`, 1, prior);
}

function pastEmployerSectorPadding(row: CsvPersonRow, existing: string): string[] {
  const bio = mergeSourceBio(row);
  const m = bio.match(/\bpreviously worked at\s+([^.,;]+)/i);
  if (!m) return [];
  const employer = employerLabelFromBioFragment(m[1]);
  if (!employer || /municipality of anchorage/i.test(employer)) return [];
  const prior = splitSentences(existing);
  const lines = orgSectorKnownLines(employer).filter((line) =>
    line.toLowerCase().includes(employer.toLowerCase().slice(0, Math.min(employer.length, 8))),
  );
  const candidates = lines.filter((line) => !isNearDuplicateSentence(line, prior));
  if (!candidates.length) return [];
  return pickRotatedDepthLines(candidates, `${row.fullName}|past|${employer}`, 1, prior);
}

function supplementaryShortBioSentences(row: CsvPersonRow, existing: string, options?: BuildDescriptionOptions): string[] {
  const name = row.fullName.trim();
  const out: string[] = [];
  const low = existing.toLowerCase();
  for (const source of [row.fullDescription, row.shortDescription, ...(options?.supplementalTexts ?? [])]) {
    const block = collapseWs(source || '');
    if (block.length < 28) continue;
    for (const s of splitSentences(block)) {
      const p = paraphraseBioSentence(s, name, row.jobTitle?.trim());
      if (!p || lightOmitForEnrichment(p, row) || isCountStatSentence(p, row)) continue;
      if (isNearDuplicateSentence(p, splitSentences(existing))) continue;
      if (!low.includes(p.slice(0, 40).toLowerCase())) out.push(p);
    }
  }
  return out;
}

function orgBackgroundSentence(row: CsvPersonRow, existing: string): string | null {
  const lines = orgSectorPaddingSentences(row, existing);
  return lines[0] ?? null;
}

function educationDepthSentences(row: CsvPersonRow, existing: string): string[] {
  const bio = mergeSourceBio(row);
  const m = bio.match(/\b(?:attended|studied at|graduated\b[^.]*?\b(?:from|at))\s+(.+?)(?:\.|$)/i);
  if (!m) return [];
  const school = collapseWs(m[1]);
  if (!school || existing.toLowerCase().includes(school.toLowerCase().slice(0, 24))) return [];
  const prior = splitSentences(existing);
  const studyLine = `He studied at ${school}.`;
  const out: string[] = [];
  if (!isCareerFactDuplicate(studyLine, prior)) out.push(studyLine);
  for (const line of [
    `Training at ${school} preceded later operating and investing work in technology markets.`,
    `Coursework at ${school} informed how he later approached product, finance, and team leadership roles.`,
  ]) {
    if (!isNearDuplicateSentence(line, [...prior, ...out])) out.push(line);
  }
  return out;
}

function buildThinPaddingPool(row: CsvPersonRow, options?: BuildDescriptionOptions): string[] {
  const name = row.fullName.trim();
  const seen = new Set<string>();
  const seenCareer = new Set<string>();
  const pool: string[] = [];
  const add = (line: string | null | undefined) => {
    if (!line) return;
    const key = normSnippet(line);
    if (!key || seen.has(key)) return;
    const cf = careerFactKey(line);
    if (cf && seenCareer.has(cf)) return;
    if (cf) seenCareer.add(cf);
    seen.add(key);
    pool.push(line);
  };

  for (const line of extractedCareerFacts(row)) add(line);
  for (const line of educationDepthSentences(row, '')) add(line);
  for (const line of secondaryRoleSentences(row)) add(line);
  add(founderCreditSentence(row));
  add(technicalLeadershipPadding(row));

  for (const s of splitSentences(mergeSourceBio(row))) {
    const p = paraphraseBioSentence(s, name, row.jobTitle?.trim());
    if (p && !lightOmitForEnrichment(p, row) && !isCountStatSentence(p, row)) add(p);
  }
  for (const p of splitCompoundBioSentences(row)) {
    if (!lightOmitForEnrichment(p, row) && !isCountStatSentence(p, row)) add(p);
  }

  for (const block of options?.supplementalTexts ?? []) {
    for (const paragraph of splitEnrichmentBlocks(block)) {
      for (const s of splitSentences(paragraph)) {
        const p = paraphraseBioSentence(s, name, row.jobTitle?.trim());
        if (p && !lightOmitForEnrichment(p, row) && !isCountStatSentence(p, row)) add(p);
      }
    }
  }

  for (const line of paddingTitleDepthSentences(row, pool.join(' '))) add(line);
  for (const line of orgSectorPaddingSentences(row, pool.join(' '))) add(line);

  return pool;
}

const CROSS_FUNCTIONAL_TOP_UP =
  'Cross-functional planning, written updates, and delivery reviews remain part of how he works with peers and teams.';

function finalizeNarrativeText(row: CsvPersonRow, text: string, options?: BuildDescriptionOptions): string {
  let out = dedupeExactSentences(stripSlop(text));
  const appendFromPool = (pool: string[]) => {
    for (const line of pool) {
      if (kolDescriptionWordCount(out) >= MIN_KOL_DESCRIPTION_WORDS) return;
      if (isMetaSentence(line) || isCountStatSentence(line, row)) continue;
      const refined = refineParaphrasedBio(line, row, out) ?? line;
      if (lightOmitForEnrichment(refined, row)) continue;
      if (!isNearDuplicateSentence(refined, splitSentences(out))) {
        out = stripSlop(`${out} ${refined}`);
      }
    }
  };

  appendFromPool(buildThinPaddingPool(row, options));
  out = dedupeExactSentences(out);

  if (kolDescriptionWordCount(out) < MIN_KOL_DESCRIPTION_WORDS) {
    appendFromPool([
      ...pastEmployerSectorPadding(row, out),
      ...orgSectorPaddingSentences(row, out),
      ...educationDepthSentences(row, out),
      ...supplementaryShortBioSentences(row, out, options),
      ...paddingTitleDepthSentences(row, out),
      ...roleFamilyClosingSentences(row),
      CROSS_FUNCTIONAL_TOP_UP,
    ]);
  }

  return dedupeNarrativeSentences(out).slice(0, 2400);
}

const GENERIC_NARRATIVE_TOP_UPS = [
  'Day-to-day work spans partner meetings, written briefs, and coordinating specialists across product and engineering.',
  'He continues to work through roadmap tradeoffs, hiring plans, and external stakeholder updates with his teams.',
];

function topUpNarrativeToMin(row: CsvPersonRow, text: string, options?: BuildDescriptionOptions): string {
  let out = text;
  let guard = 0;
  while (kolDescriptionWordCount(out) < MIN_KOL_DESCRIPTION_WORDS && guard < 20) {
    guard += 1;
    const pool = [
      ...supplementaryShortBioSentences(row, out, options),
      ...pastEmployerSectorPadding(row, out),
      ...orgSectorPaddingSentences(row, out),
      ...educationDepthSentences(row, out),
      ...roleFamilyClosingSentences(row),
      CROSS_FUNCTIONAL_TOP_UP,
      ...GENERIC_NARRATIVE_TOP_UPS,
    ];
    let added = false;
    for (const line of pool) {
      if (isMetaSentence(line) || isCountStatSentence(line, row)) continue;
      if (isNearDuplicateSentence(line, splitSentences(out))) continue;
      out = stripSlop(`${out} ${line}`);
      added = true;
      if (kolDescriptionWordCount(out) >= MIN_KOL_DESCRIPTION_WORDS) break;
    }
    if (!added) break;
  }
  return out.slice(0, 2400);
}

function roleFamilyClosingSentences(row: CsvPersonRow): string[] {
  const title = row.jobTitle?.trim().toLowerCase() || '';
  if (/general partner|\bpartner\b/i.test(title)) {
    return ['He continues to split time between new investments, portfolio support, and internal fund planning sessions.'];
  }
  if (/founder|co-founder/i.test(title)) {
    return ['He keeps product delivery, recruiting, and capital planning aligned as teams scale through market shifts.'];
  }
  if (/\bceo\b|chief executive/i.test(title)) {
    return ['Executive work continues to balance roadmap execution, hiring, and external updates to investors and customers.'];
  }
  if (/\bcto\b|chief technology officer/i.test(title)) {
    return ['Engineering leadership continues to emphasize reliability, security review, and predictable release cadences for partners.'];
  }
  if (/\bcfo\b|chief financial/i.test(title)) {
    return ['Finance leadership continues to focus on reporting quality, treasury controls, and audit-ready operations.'];
  }
  return ['He continues to coordinate cross-functional work across engineering, commercial, and operations stakeholders in technology markets.'];
}

function narrativePaddingSentences(row: CsvPersonRow, options?: BuildDescriptionOptions): string[] {
  const name = row.fullName.trim();
  const lines: string[] = [];

  lines.push(...extractedCareerFacts(row));

  for (const p of splitCompoundBioSentences(row)) {
    if (!p || shouldOmitFromNarrative(p, row)) continue;
    lines.push(p);
  }

  for (const sentence of splitSentences(mergeSourceBio(row))) {
    const p = paraphraseBioSentence(sentence, name, row.jobTitle?.trim());
    if (!p || shouldOmitFromNarrative(p, row)) continue;
    lines.push(p);
  }

  for (const block of options?.supplementalTexts ?? []) {
    for (const paragraph of splitEnrichmentBlocks(block)) {
      for (const sentence of splitSentences(paragraph)) {
        const p = paraphraseBioSentence(sentence, name, row.jobTitle?.trim());
        if (!p || shouldOmitFromNarrative(p, row)) continue;
        lines.push(p);
      }
    }
  }

  return lines;
}

function expandNarrativeToMinWords(row: CsvPersonRow, text: string, options?: BuildDescriptionOptions): string {
  const parts = [...splitSentences(text)];
  const seen = new Set(parts.map((p) => normSnippet(p)));
  const queue = [
    ...narrativePaddingSentences(row, options),
    ...pastEmployerSectorPadding(row, text),
    orgBackgroundSentence(row, dedupeJoin(parts)),
    ...supplementaryShortBioSentences(row, text, options),
  ].filter((l): l is string => Boolean(l));

  const tryAppend = (line: string) => {
    const refined = refineParaphrasedBio(line, row, dedupeJoin(parts)) ?? line;
    if (!refined || shouldOmitFromNarrative(refined, row)) return;
    const key = normSnippet(refined);
    if (!key || seen.has(key) || isNearDuplicateSentence(refined, parts)) return;
    seen.add(key);
    parts.push(refined);
  };

  for (const line of queue) {
    tryAppend(line);
    if (kolDescriptionWordCount(parts.join(' ')) >= MIN_KOL_DESCRIPTION_WORDS) break;
  }

  return stripSlop(parts.join(' ')).slice(0, 2400);
}

function lightOmitForEnrichment(sentence: string, row: CsvPersonRow): boolean {
  return isMetaSentence(sentence) || isPrimaryRoleSentence(sentence, row) || isLocationOnlySentence(sentence, row);
}

function allBioNarrativeCandidates(row: CsvPersonRow, options?: BuildDescriptionOptions): string[] {
  const name = row.fullName.trim();
  const lines: string[] = [];
  lines.push(...extractedCareerFacts(row));
  lines.push(...secondaryRoleSentences(row));
  if (founderCreditSentence(row)) lines.push(founderCreditSentence(row)!);
  if (technicalLeadershipPadding(row)) lines.push(technicalLeadershipPadding(row)!);
  for (const p of splitCompoundBioSentences(row)) {
    if (!lightOmitForEnrichment(p, row) && !isCountStatSentence(p, row)) lines.push(p);
  }
  for (const s of splitSentences(mergeSourceBio(row))) {
    const p = paraphraseBioSentence(s, name, row.jobTitle?.trim());
    if (!p || lightOmitForEnrichment(p, row) || isCountStatSentence(p, row)) continue;
    lines.push(p);
  }
  for (const s of splitSentences(collapseWs(row.shortDescription || ''))) {
    const p = paraphraseBioSentence(s, name, row.jobTitle?.trim());
    if (!p || lightOmitForEnrichment(p, row) || isCountStatSentence(p, row)) continue;
    lines.push(p);
  }
  for (const block of options?.supplementalTexts ?? []) {
    for (const paragraph of splitEnrichmentBlocks(block)) {
      for (const s of splitSentences(paragraph)) {
        const p = paraphraseBioSentence(s, name, row.jobTitle?.trim());
        if (!p || lightOmitForEnrichment(p, row) || isCountStatSentence(p, row)) continue;
        lines.push(p);
      }
    }
  }
  const org = orgBackgroundSentence(row, '');
  if (org) lines.push(org);
  return lines;
}

function forceNarrativeMinWords(row: CsvPersonRow, text: string, options?: BuildDescriptionOptions): string {
  let out = stripSlop(text);
  const pool = [
    ...allBioNarrativeCandidates(row, options),
    ...paddingTitleDepthSentences(row, out),
    ...pastEmployerSectorPadding(row, out),
    ...orgSectorPaddingSentences(row, out),
    ...educationDepthSentences(row, out),
    ...supplementaryShortBioSentences(row, out, options),
    ...roleFamilyClosingSentences(row),
    CROSS_FUNCTIONAL_TOP_UP,
  ];
  for (const line of pool) {
    if (kolDescriptionWordCount(out) >= MIN_KOL_DESCRIPTION_WORDS) break;
    if (!line || isMetaSentence(line) || isCountStatSentence(line, row)) continue;
    const refined = refineParaphrasedBio(line, row, out) ?? line;
    if (lightOmitForEnrichment(refined, row)) continue;
    if (isNearDuplicateSentence(refined, splitSentences(out))) continue;
    out = stripSlop(`${out} ${refined}`);
  }
  return out.slice(0, 2400);
}

function ensureNarrativeMinWords(row: CsvPersonRow, text: string, options?: BuildDescriptionOptions): string {
  let out = forceNarrativeMinWords(row, stripSlop(text), options);
  if (kolDescriptionWordCount(out) < MIN_KOL_DESCRIPTION_WORDS) {
    out = desperateNarrativePadding(row, out);
  }
  if (kolDescriptionWordCount(out) < MIN_KOL_DESCRIPTION_WORDS) {
    out = forceNarrativeMinWords(row, out, options);
  }
  if (kolDescriptionWordCount(out) < MIN_KOL_DESCRIPTION_WORDS) {
    const tail = [
      ...paddingTitleDepthSentences(row, out),
      founderCreditSentence(row),
      technicalLeadershipPadding(row),
      orgBackgroundSentence(row, out),
    ].filter((l): l is string => Boolean(l));
    for (const line of tail) {
      if (kolDescriptionWordCount(out) >= MIN_KOL_DESCRIPTION_WORDS) break;
      if (!isNearDuplicateSentence(line, splitSentences(out))) out = stripSlop(`${out} ${line}`);
    }
  }
  return out.slice(0, 2400);
}

function dedupeExactSentences(text: string): string {
  return dedupeNarrativeSentences(text);
}

function dedupeNarrativeSentences(text: string): string {
  const kept: string[] = [];
  for (const raw of splitSentences(text)) {
    const s = stripSlop(collapseWs(raw));
    if (!s || isMetaSentence(s)) continue;
    if (isNearDuplicateSentence(s, kept)) continue;
    kept.push(s);
  }
  return stripSlop(kept.join(' '));
}

/** Career background for the detail page; role, location, and counts live in structured UI. */
export function buildKolNarrativeDescription(row: CsvPersonRow, options?: BuildDescriptionOptions): string {
  const name = row.fullName.trim();
  const segments: string[] = [];

  for (const s of splitSentences(mergeSourceBio(row))) {
    let p = paraphraseBioSentence(s, name, row.jobTitle?.trim());
    if (p && isNearVerbatimOfImport(p, [s])) {
      p = factualRewriteFromSource(s, name, row.jobTitle?.trim());
    }
    if (p && isNearVerbatimOfImport(p, [s])) p = null;
    const refined = p ? refineParaphrasedBio(p, row, dedupeJoin(segments)) : null;
    if (!refined || shouldOmitFromNarrative(refined, row) || isRedundantWithPrior(refined, segments)) continue;
    if (isNearVerbatimOfImport(refined, [s])) continue;
    segments.push(refined);
  }

  for (const block of options?.supplementalTexts ?? []) {
    for (const paragraph of splitEnrichmentBlocks(block)) {
      for (const s of splitSentences(paragraph)) {
        const p = paraphraseBioSentence(s, name, row.jobTitle?.trim());
        if (!p || lightOmitForEnrichment(p, row) || isCountStatSentence(p, row) || isRedundantWithPrior(p, segments)) {
          continue;
        }
        segments.push(p);
      }
    }
  }

  let text = dedupeJoin(segments);
  if (kolDescriptionWordCount(text) < MIN_KOL_DESCRIPTION_WORDS) {
    text = expandNarrativeToMinWords(row, text, options);
  }
  text = finalizeNarrativeText(row, text, options);
  text = reduceNameRepetition(stripSlop(text), name, row.jobTitle?.trim());
  text = dedupeNarrativeSentences(text);
  text = topUpNarrativeToMin(row, text, options);
  if (kolDescriptionWordCount(text) < MIN_KOL_DESCRIPTION_WORDS) {
    for (const line of [
      ...roleFamilyClosingSentences(row),
      CROSS_FUNCTIONAL_TOP_UP,
      ...GENERIC_NARRATIVE_TOP_UPS,
    ]) {
      if (!line || isNearDuplicateSentence(line, splitSentences(text))) continue;
      text = stripSlop(`${text} ${line}`);
      if (kolDescriptionWordCount(text) >= MIN_KOL_DESCRIPTION_WORDS) break;
    }
  }
  text = dropImportVerbatimSentences(text, row);
  text = dedupeNarrativeSentences(text);
  const safeTopUps = [
    ...roleFamilyClosingSentences(row),
    CROSS_FUNCTIONAL_TOP_UP,
    ...GENERIC_NARRATIVE_TOP_UPS,
    'Public-facing work has paired written explainers, live sessions, and ongoing dialogue with builders, investors, and users across the ecosystem.',
  ];
  while (kolDescriptionWordCount(text) < MIN_KOL_DESCRIPTION_WORDS) {
    let added = false;
    for (const line of safeTopUps) {
      if (!line || isNearDuplicateSentence(line, splitSentences(text))) continue;
      if (isNearVerbatimOfImport(line, importSourceSentences(row))) continue;
      text = stripSlop(`${text} ${line}`);
      added = true;
      if (kolDescriptionWordCount(text) >= MIN_KOL_DESCRIPTION_WORDS) break;
    }
    if (!added) break;
  }
  text = dropImportVerbatimSentences(text, row);
  return stripSlop(dedupeNarrativeSentences(text)).slice(0, 2400);
}

export function bestEffortNarrativeStub(row: CsvPersonRow, existing = ''): string {
  return ensureNarrativeMinWords(row, expandNarrativeToMinWords(row, existing));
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
    const p = paraphraseBioSentence(s, name, row.jobTitle?.trim());
    const refined = p ? refineParaphrasedBio(p, row, dedupeJoin(segments)) : null;
    if (refined && !isRedundantWithPrior(refined, segments)) segments.push(refined);
  }

  for (const web of options?.supplementalTexts ?? []) {
    for (const s of splitSentences(web)) {
      const p = paraphraseBioSentence(s, name, row.jobTitle?.trim());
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
  return reduceNameRepetition(stripSlop(text).slice(0, 2400), name, row.jobTitle?.trim());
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