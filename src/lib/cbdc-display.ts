import type { CbdcProfile } from '@/types';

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
  return cbdcOverviewWordCount(t) < 35;
}

const POLLUTED_OVERVIEW =
  /gov\.sg|trusted websites|how to identify|back to home|a singapore government agency|official website links end with|share sensitive information only on official|mas[''] approach to supervision|find out (?:about|how)|get information on ssb|read about mas|view data on singapore['']s financial sector/i;

/** Jina markdown from some central-bank pages pulls site chrome instead of article body. */
export function isPollutedCbdcOverview(text: string): boolean {
  return POLLUTED_OVERVIEW.test(text);
}

function cbdcFallbackParagraph(cbdc: CbdcProfile): string {
  const name = deriveCbdcCurrencyName(cbdc);
  const type = cbdc.type?.trim() || 'digital currency';
  const status = cbdc.status?.trim() || 'in development';
  const dlt = cbdc.dlt?.trim() || 'distributed ledger technology';
  const crossBorder = cbdc.crossBorderProject
    ? 'The initiative includes cross-border settlement or multi-central-bank experimentation.'
    : 'The work focuses on domestic clearing, settlement, and payment rails.';

  return `${name} is a ${type.toLowerCase()} central bank digital currency programme led by ${cbdc.centralBank} in ${cbdc.country}. The project is currently in the "${status}" phase and is built on a ${dlt.toLowerCase()} architecture. ${crossBorder}`;
}

/** Primary narrative block for detail pages and SEO. */
export function buildCbdcOverview(cbdc: CbdcProfile): string {
  const goals = (cbdc.goals || '').trim();
  if (goals && !isThinCbdcOverview(goals)) return goals;

  const parts: string[] = [];
  if (goals && !isPollutedCbdcOverview(goals)) parts.push(goals);

  const desc = (cbdc.description || '').trim();
  if (desc && desc !== goals && !parts.includes(desc)) parts.push(desc);

  const techBits: string[] = [];
  if (cbdc.technologyName?.trim()) techBits.push(`Technology stack: ${cbdc.technologyName.trim()}`);
  if (cbdc.structure?.trim()) techBits.push(`Ledger model: ${cbdc.structure.trim()}`);
  if (cbdc.governanceStructure?.trim()) techBits.push(`Governance: ${cbdc.governanceStructure.trim()}`);
  if (techBits.length) parts.push(techBits.join('. ') + '.');

  const combined = parts.join('\n\n').trim();
  if (cbdcOverviewWordCount(combined) >= 80) return combined;

  const fallback = cbdcFallbackParagraph(cbdc);
  if (!combined) return fallback;
  if (cbdcOverviewWordCount(combined) < 50) {
    return `${combined}\n\n${fallback}`;
  }
  return combined.length >= 80 ? combined : `${combined}\n\n${fallback}`;
}

export function getCbdcDisplayCurrency(cbdc: CbdcProfile): string {
  return deriveCbdcCurrencyName(cbdc);
}

/** Persisted catalog text when enrichment/API leave `goals` empty or polluted. */
export function synthesizeCatalogGoals(cbdc: CbdcProfile): string {
  const parts: string[] = [];
  const desc = (cbdc.description || '').trim();
  if (desc && !isPollutedCbdcOverview(desc)) parts.push(desc);

  const techBits: string[] = [];
  if (cbdc.technologyName?.trim()) techBits.push(`Technology stack: ${cbdc.technologyName.trim()}`);
  if (cbdc.structure?.trim()) techBits.push(`Ledger model: ${cbdc.structure.trim()}`);
  if (cbdc.governanceStructure?.trim()) techBits.push(`Governance: ${cbdc.governanceStructure.trim()}`);
  if (techBits.length) parts.push(techBits.join('. ') + '.');

  const combined = parts.join('\n\n').trim();
  if (cbdcOverviewWordCount(combined) >= 35) return combined;
  return cbdcFallbackParagraph(cbdc);
}