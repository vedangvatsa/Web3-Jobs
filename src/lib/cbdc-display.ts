import type { CbdcProfile } from '@/types';
import {
  CBDC_MIN_OVERVIEW_WORDS,
  formatCbdcOverviewMarkdown,
  stripCbdcOverviewMarkdown,
} from '@/lib/cbdc-overview-format';

const GENERIC_CURRENCY = /^digital currency$/i;

export function isGenericCbdcCurrencyName(name: string): boolean {
  const t = name.trim();
  return !t || GENERIC_CURRENCY.test(t);
}

function titleCaseWords(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length <= 3 && /^[a-z]+$/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(' ');
}

/** Derive a human label when the upstream API omits `digitalCurrency`. */
export function deriveCbdcCurrencyName(profile: Pick<CbdcProfile, 'digitalCurrency' | 'country' | 'slug' | 'type'>): string {
  if (!isGenericCbdcCurrencyName(profile.digitalCurrency)) {
    return profile.digitalCurrency.trim();
  }

  const slug = profile.slug.toLowerCase();
  const legacyTail = slug.includes('-') ? slug.slice(slug.indexOf('-') + 1) : '';
  if (legacyTail && legacyTail !== 'cbdc') {
    const fromSlug = titleCaseWords(legacyTail.replace(/-/g, ' '));
    if (fromSlug.length > 3) return fromSlug;
  }

  const typeLabel = profile.type?.trim() ? `${profile.type.trim()} ` : '';
  return `${profile.country} ${typeLabel}CBDC`.replace(/\s+/g, ' ').trim();
}

export function cbdcOverviewWordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export function isThinCbdcOverview(goals: string | undefined): boolean {
  const t = (goals || '').trim();
  if (!t) return true;
  if (isPollutedCbdcOverview(t)) return true;
  return cbdcOverviewWordCount(stripCbdcOverviewMarkdown(t)) < 35;
}

export function isBelowMinimumCbdcOverview(goals: string | undefined): boolean {
  const t = (goals || '').trim();
  if (!t) return true;
  if (isPollutedCbdcOverview(t)) return true;
  return cbdcOverviewWordCount(stripCbdcOverviewMarkdown(t)) < CBDC_MIN_OVERVIEW_WORDS;
}

export { CBDC_MIN_OVERVIEW_WORDS };

const POLLUTED_OVERVIEW =
  /trusted websites|how to identify|back to home|a singapore government agency|official website links end with|share sensitive information only on official|mas[''] approach to supervision|find out (?:about|how)|get information on ssb|read about mas|view data on singapore['']s financial sector|tailor our content specifically|warning\. this page maybe|requiring captcha|malicious bots|verify you are not a bot/i;

/** Jina markdown from some central-bank pages pulls site chrome instead of article body. */
export function isPollutedCbdcOverview(text: string): boolean {
  return POLLUTED_OVERVIEW.test(text);
}

function cbdcFallbackParagraph(cbdc: CbdcProfile): string {
  const name = deriveCbdcCurrencyName(cbdc);
  const type = (cbdc.type?.trim() || 'digital').toLowerCase();
  const status = (cbdc.status?.trim() || 'research').toLowerCase();
  const bank = cbdc.centralBank;
  const country = cbdc.country;

  if (status === 'launched') {
    return `${name} is live ${type} money from ${bank} in ${country}. It is already issued, not a research sketch.`;
  }
  if (status === 'cancelled') {
    return `${name} was ${type} work by ${bank} in ${country}. The programme is cancelled. There is no wallet to download.`;
  }
  if (status === 'paused') {
    return `${name} is paused ${type} work at ${bank} in ${country}. Older papers are the public record, not a current timetable.`;
  }
  if (status === 'pilot') {
    return `${name} is a ${type} pilot at ${bank} in ${country}. A pilot is not a national launch.`;
  }
  if (status === 'proof of concept') {
    return `${name} is a ${type} proof of concept at ${bank} in ${country}. Lab results are not circulation.`;
  }
  return `${name} is ${type} research at ${bank} in ${country}. The last public word is study, not issuance.`;
}

/** Formatted markdown for detail pages. Researched copy only. Do not pad to a word count. */
export function buildCbdcOverviewMarkdown(cbdc: CbdcProfile): string {
  return formatCbdcOverviewMarkdown(cbdc);
}

/** Plain text for SEO and schema (derived from formatted overview). */
export function buildCbdcOverview(cbdc: CbdcProfile): string {
  const markdown = buildCbdcOverviewMarkdown(cbdc);
  const plain = stripCbdcOverviewMarkdown(markdown);
  if (cbdcOverviewWordCount(plain) >= 80) return plain;

  const goals = (cbdc.goals || '').trim();
  const parts: string[] = [];
  if (goals && !isPollutedCbdcOverview(goals)) parts.push(stripCbdcOverviewMarkdown(goals));

  const desc = (cbdc.description || '').trim();
  if (desc && desc !== goals && !parts.includes(desc)) parts.push(desc);

  const fallback = cbdcFallbackParagraph(cbdc);
  const combined = parts.join('\n\n').trim();
  if (!combined) return fallback;
  return cbdcOverviewWordCount(combined) < 50 ? `${combined}\n\n${fallback}` : combined;
}

export function getCbdcDisplayCurrency(cbdc: CbdcProfile): string {
  return deriveCbdcCurrencyName(cbdc);
}

/** Persisted catalog text when enrichment/API leave `goals` empty or polluted. */
export function synthesizeCatalogGoals(cbdc: CbdcProfile): string {
  const draft: CbdcProfile = {
    ...cbdc,
    goals: cbdc.goals?.trim() || cbdcFallbackParagraph(cbdc),
  };
  return formatCbdcOverviewMarkdown(draft);
}