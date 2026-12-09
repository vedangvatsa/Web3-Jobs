/**
 * Conservative legitimacy scoring for Crunchbase-sourced KOL profiles.
 * Famous founders/investors with Crunchbase + role signals should stay.
 */
import type { CsvPersonRow } from './kol-description-build';
import { descriptionWordCount as kolDescriptionWordCount } from './kol-description-words';
import { primaryOrgHomonymReason } from './kol-org-homonyms';

export type KolRecord = {
  slug: string;
  name: string;
  xHandle?: string;
  kolType?: string;
  shortDescription?: string;
  description?: string;
  location?: string;
  socialLinks?: { linkedin?: string; twitter?: string; crunchbase?: string };
};

const MANUAL_KEEP_NAMES = new Set(
  [
    'cobie',
    'hsaka',
    'zachxbt',
    'hasu',
    'ansem',
    'pentoshi',
    'gcr',
    'planb',
    'sassal',
    'gmoney',
    'punk6529',
    'farokh',
    'defi dad',
    'cygaar',
    'foobar',
    'dcbuilder',
    'banteg',
    'vitalik buterin',
    'brian armstrong',
    'changpeng zhao',
    'cz',
    'hayden adams',
    'stani kulechov',
    'sandeep nailwal',
    'gavin wood',
    'charles hoskinson',
    'barry silbert',
    'michael saylor',
    'cathie wood',
    'sam bankman-fried',
    'do kwon',
    'adam back',
    'chris dixon',
    'martin casado',
    'alex rampell',
  ].map((s) => s.toLowerCase()),
);

const COMPANY_SUFFIX =
  /\b(inc\.?|llc\.?|ltd\.?|corp\.?|gmbh|s\.?a\.?|plc|co\.?|company|protocol|foundation|ventures|capital|network|exchange|wallet|dao|labs|studios|games|media|holdings|group|technologies|technology|systems|solutions|analytics|consulting|partners)\s*\.?$/i;

const ORG_NOT_PERSON =
  /^(the\s+)?(aave|uniswap|coinbase|binance|ethereum|polygon|solana|arbitrum|optimism|chainlink|ledger|metamask|opensea|kraken|circle|ripple|starkware|compound|makerdao|filecoin|consensys|alchemy|messari|paradigm|a16z|andreessen)(\s+(labs|protocol|foundation|ventures|network))?$/i;

const WEAK_TITLE_ONLY =
  /\b(blockchain enthusiast|crypto enthusiast|web3 enthusiast|brand ambassador|campus ambassador|community manager intern|nft collector only)\b/i;

const JUNK_HANDLE = /^(test|user|admin|guest|null|undefined|crypto|web3|nft|defi|bitcoin|ethereum)\d{0,6}$/i;

const EXEC_SIGNAL =
  /\b(ceo|cto|cfo|coo|chief|founder|co-?founder|president|chair(man|woman)?|general partner|managing partner|venture partner|principal)\b/i;

const KNOWN_WEB3_ORG_SNIPPET =
  /\b(coinbase|ethereum|consensys|binance|kraken|circle|ripple|blockchain|chainlink|aave|uniswap|polygon|solana|arbitrum|optimism|compound|makerdao|opensea|alchemy|messari|paradigm|andreessen|a16z|polychain|dragonfly|pantera|galaxy digital|blockstream|wintermute|fireblocks|anchorage|chainalysis|openzeppelin|flashbots|coinfund|electric capital|haun ventures|jump crypto|delphi digital|binance labs|framework ventures|variant fund|1kx|microstrategy|grayscale|gemini|okx|bybit|ledger|metamask|lido|curve|eigenlayer|worldcoin|dydx|celestia|starknet|immutable|filecoin|protocol labs|bitmain|figment)\b/i;

export type LegitimacyVerdict = {
  keep: boolean;
  score: number;
  reasons: string[];
};

function normCb(url: string | undefined): string {
  return (url || '').trim().toLowerCase().split('?')[0].replace(/\/$/, '');
}

function normHandle(h: string | undefined): string {
  return (h || '').replace(/^@/, '').trim().toLowerCase().replace(/_/g, '');
}

function parseRank(raw: string | undefined): number {
  if (!raw || raw === '-') return 0;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? n : 0;
}

function personNamePlausible(name: string): boolean {
  const n = name.trim();
  if (n.length < 3 || n.length > 80) return false;
  if (ORG_NOT_PERSON.test(n)) return false;
  if (COMPANY_SUFFIX.test(n) && !/\s[A-Z][a-z]+\s/.test(n)) {
    const parts = n.split(/\s+/);
    if (parts.length <= 2 && COMPANY_SUFFIX.test(parts[parts.length - 1] || n)) return false;
  }
  const words = n.split(/\s+/).filter(Boolean);
  if (words.length === 1 && words[0].length > 14 && !/^[a-z]+$/i.test(words[0])) return false;
  if (/^\d+$/.test(n) || /^test\b/i.test(n)) return false;
  return true;
}

function hasLinkedin(kol: KolRecord): boolean {
  return Boolean(kol.socialLinks?.linkedin?.includes('linkedin'));
}

function hasTwitter(kol: KolRecord): boolean {
  return Boolean(kol.socialLinks?.twitter || normHandle(kol.xHandle));
}

function hasCrunchbasePerson(kol: KolRecord): boolean {
  const cb = kol.socialLinks?.crunchbase || '';
  return normCb(cb).includes('/person/');
}

function structuredCsvSignals(kol: KolRecord, src?: CsvPersonRow): boolean {
  const d = kol.description || '';
  if (/\bFounded organizations|Investment names|founded entities|investments listed/i.test(d)) return true;
  if (!src) return false;
  const fo = (src.foundedOrgs || '').trim();
  const inv = (src.investments || '').trim();
  if (fo && fo !== '-' && fo !== '0') return true;
  if (inv && inv !== '-' && inv.length > 2) return true;
  if (parseRank(src.personRank) > 0 && parseRank(src.personRank) <= 50000) return true;
  return false;
}

function fameKeep(src?: CsvPersonRow): boolean {
  if (!src?.fameScore) return false;
  if (src.fameScore >= 88) return true;
  if (src.fameReasons?.includes('allowlist')) return true;
  return false;
}

/**
 * Score 0–100 (higher = more legitimate). `keep` is conservative toward notable operators.
 */
export function scoreKolLegitimacy(kol: KolRecord, src?: CsvPersonRow): LegitimacyVerdict {
  const reasons: string[] = [];
  let score = 50;
  const nameKey = kol.name.trim().toLowerCase();
  const titleBlob = `${kol.kolType || ''} ${kol.shortDescription || ''} ${kol.description || ''} ${
    src?.jobTitle || ''
  } ${src?.primaryOrganization || ''}`;

  if (MANUAL_KEEP_NAMES.has(nameKey)) {
    return { keep: true, score: 100, reasons: ['KEEP:manual_notable_name'] };
  }

  if (!personNamePlausible(kol.name)) {
    reasons.push('REMOVE:company_or_nonsense_name');
    score -= 40;
  }

  if (!hasCrunchbasePerson(kol)) {
    reasons.push('REMOVE:missing_crunchbase_person_url');
    score -= 35;
  } else {
    score += 10;
  }

  const li = hasLinkedin(kol);
  const tw = hasTwitter(kol);
  if (li) score += 12;
  if (tw) score += 10;
  if (li && tw) score += 8;

  const handle = normHandle(kol.xHandle) || normHandle(kol.socialLinks?.twitter?.split('/').pop());
  if (handle && (handle.length < 2 || JUNK_HANDLE.test(handle))) {
    reasons.push('REMOVE:bot_or_test_handle');
    score -= 25;
  }

  const descWords = kolDescriptionWordCount(kol.description || '');
  const thin = descWords < 70 && !structuredCsvSignals(kol, src);
  if (!li && !tw && thin) {
    reasons.push('REMOVE:no_verifiable_identity_thin_cb_only');
    score -= 30;
  }

  if (WEAK_TITLE_ONLY.test(titleBlob) && !EXEC_SIGNAL.test(titleBlob)) {
    reasons.push('REMOVE:weak_enthusiast_title_only');
    score -= 28;
  }

  const titleOnlyName =
    src &&
    src.jobTitle?.trim().toLowerCase() === nameKey &&
    !structuredCsvSignals(kol, src) &&
    descWords < 90;
  if (titleOnlyName) {
    reasons.push('REMOVE:title_equals_name_no_substance');
    score -= 20;
  }

  const homonymReason =
    primaryOrgHomonymReason(src?.primaryOrganization) ??
    primaryOrgHomonymReason(kol.shortDescription);
  if (homonymReason) {
    reasons.push(`REMOVE:wrong_org_homonym:${homonymReason}`);
    score -= 50;
  }

  if (src) {
    const fame = src.fameScore ?? 0;
    if (fame >= 88) {
      reasons.push('KEEP:high_fame_score');
      score += 15;
    } else if (fame > 0 && fame < 68) {
      reasons.push('REMOVE:fame_below_import_min');
      score -= 22;
    }
    if (EXEC_SIGNAL.test(src.jobTitle || '') && KNOWN_WEB3_ORG_SNIPPET.test(`${src.primaryOrganization} ${titleBlob}`)) {
      reasons.push('KEEP:exec_at_known_web3_org');
      score += 20;
    }
    if (!src.crunchbaseUrl?.includes('/person/') && !(src.shortDescription || src.fullDescription)) {
      reasons.push('REMOVE:empty_csv_row_no_cb_url');
      score -= 40;
    }
    if (ORG_NOT_PERSON.test(src.fullName?.trim() || '')) {
      reasons.push('REMOVE:csv_name_is_org');
      score -= 35;
    }
  }

  if (EXEC_SIGNAL.test(titleBlob)) score += 12;
  if (KNOWN_WEB3_ORG_SNIPPET.test(titleBlob)) score += 8;
  if (kol.kolType === 'Investor' || kol.kolType === 'Founder, Industry') score += 6;
  if (structuredCsvSignals(kol, src)) score += 10;

  if (reasons.some((r) => r.startsWith('REMOVE:wrong_org_homonym'))) {
    return { keep: false, score: Math.min(score, 25), reasons };
  }

  if (fameKeep(src)) {
    return { keep: true, score: Math.max(score, 85), reasons: [...reasons, 'KEEP:fame_gate_pass'] };
  }

  const hardRemove = reasons.some((r) => r.startsWith('REMOVE:'));
  const strongKeep = reasons.some((r) => r.startsWith('KEEP:'));
  const keep =
    strongKeep ||
    (!hardRemove && score >= 52) ||
    (hasCrunchbasePerson(kol) && (li || tw) && (EXEC_SIGNAL.test(titleBlob) || structuredCsvSignals(kol, src)));

  return { keep, score: Math.min(100, Math.max(0, score)), reasons };
}

export function findDuplicateSlugs(
  kols: KolRecord[],
): Map<string, { slug: string; reason: string }[]> {
  const byCb = new Map<string, string[]>();
  const byHandle = new Map<string, string[]>();
  for (const k of kols) {
    const cb = normCb(k.socialLinks?.crunchbase);
    if (cb) {
      const list = byCb.get(cb) || [];
      list.push(k.slug);
      byCb.set(cb, list);
    }
    const h = normHandle(k.xHandle);
    if (h.length >= 2) {
      const list = byHandle.get(h) || [];
      list.push(k.slug);
      byHandle.set(h, list);
    }
  }
  const dupReasons = new Map<string, { slug: string; reason: string }[]>();
  for (const [, slugs] of byCb) {
    if (slugs.length <= 1) continue;
    const sorted = [...slugs].sort();
    const keeper = sorted[0];
    for (const slug of sorted.slice(1)) {
      const arr = dupReasons.get(slug) || [];
      arr.push({ slug: keeper, reason: 'duplicate_crunchbase_person_url' });
      dupReasons.set(slug, arr);
    }
  }
  for (const [, slugs] of byHandle) {
    if (slugs.length <= 1) continue;
    const sorted = [...slugs].sort();
    const keeper = sorted[0];
    for (const slug of sorted.slice(1)) {
      if (dupReasons.has(slug)) continue;
      const arr = dupReasons.get(slug) || [];
      arr.push({ slug: keeper, reason: 'duplicate_x_handle' });
      dupReasons.set(slug, arr);
    }
  }
  return dupReasons;
}