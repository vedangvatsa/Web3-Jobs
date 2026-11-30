import type { CbdcProfile } from '../../src/types';
import {
  isGenericCbdcCurrencyName,
  isPollutedCbdcOverview,
  isThinCbdcOverview,
} from '../../src/lib/cbdc-display';

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function titleCaseFromTag(tag: string): string | undefined {
  const parts = tag.split('-');
  if (parts.length < 2) return undefined;
  const tail = parts.slice(1).join(' ').replace(/_/g, ' ').trim();
  if (!tail || tail === 'cbdc') return undefined;
  return tail
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function resolveDigitalCurrencyName(raw: {
  digitalCurrency?: string | null;
  tag?: string;
  country: string;
}): string {
  const fromApi = (raw.digitalCurrency || '').trim();
  if (fromApi && !isGenericCbdcCurrencyName(fromApi)) return fromApi;

  const fromTag = raw.tag ? titleCaseFromTag(raw.tag) : undefined;
  if (fromTag) return fromTag;

  return `${raw.country} CBDC`;
}

export function resolveGoals(goals?: string | null, description?: string | null): string {
  const g = (goals || '').trim();
  if (!isThinCbdcOverview(g)) return g;
  const d = (description || '').trim();
  if (d && d !== g) return d;
  return g;
}

export function parseAnnouncementYear(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'number') {
    if (value > 1_000_000_000) return new Date(value).getFullYear().toString();
    return value.toString();
  }
  return String(value).trim();
}

export function mergeCbdcRecord(
  item: Record<string, unknown>,
  countryName: string,
  countryCode: string,
  existing?: CbdcProfile
): CbdcProfile {
  const tag = typeof item.tag === 'string' ? item.tag : '';
  const currencyName = resolveDigitalCurrencyName({
    digitalCurrency: typeof item.digitalCurrency === 'string' ? item.digitalCurrency : undefined,
    tag,
    country: countryName,
  });

  let baseSlug = tag ? slugify(tag) : slugify(`${countryName}-${currencyName}`);
  const uid = typeof item.uid === 'string' ? item.uid : '';
  if (!baseSlug) baseSlug = slugify(uid || 'cbdc');

  const status = String(item.status || 'Research').trim();
  const type = String(item.type || 'Retail').trim();
  const dlt = String(item.dlt || 'Traditional').trim();
  const goals = resolveGoals(
    typeof item.goals === 'string' ? item.goals : undefined,
    typeof item.description === 'string' ? item.description : undefined
  );

  const next: CbdcProfile = {
    id: uid || existing?.id || baseSlug,
    slug: existing?.slug || baseSlug,
    aliases: existing?.aliases,
    country: countryName,
    countryCode: countryCode || existing?.countryCode || '',
    digitalCurrency:
      existing && !isGenericCbdcCurrencyName(existing.digitalCurrency)
        ? existing.digitalCurrency
        : currencyName,
    centralBank: String(item.centralBank || existing?.centralBank || 'Central Bank').trim(),
    status,
    type,
    dlt,
    announcementYear: parseAnnouncementYear(item.announcementYear) || existing?.announcementYear || '',
    goals:
      existing?.goalsEnrichedOn &&
      (existing.goals || '').trim() &&
      !isPollutedCbdcOverview(existing.goals) &&
      !isThinCbdcOverview(existing.goals)
        ? existing.goals
        : !isThinCbdcOverview(existing?.goals) && isThinCbdcOverview(goals)
          ? existing!.goals
          : goals,
    description: typeof item.description === 'string' ? item.description.trim() : existing?.description,
    technologyName:
      typeof item.technologyName === 'string' ? item.technologyName.trim() : existing?.technologyName,
    structure: typeof item.structure === 'string' ? item.structure.trim() : existing?.structure,
    governanceStructure:
      typeof item.governanceStructure === 'string'
        ? item.governanceStructure.trim()
        : existing?.governanceStructure,
    whitepaperLink:
      typeof item.whitepaperLink === 'string' ? item.whitepaperLink.trim() : existing?.whitepaperLink,
    announcementLink:
      String(item.announcementLink || existing?.announcementLink || 'https://cbdctracker.org').trim(),
    crossBorderProject: Boolean(item.crossBorderProject),
    verifiedOn: new Date().toISOString().split('T')[0],
    goalsEnrichedOn: existing?.goalsEnrichedOn,
  };

  return next;
}