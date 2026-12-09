#!/usr/bin/env tsx
/** Merge one or more streamed CSV person records (JSONL) into kols.json / kols-runtime.json. */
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

const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const RUNTIME_PATH = path.join(ROOT, 'content/kols-runtime.json');
const SOURCES_PATH = path.join(ROOT, 'content/kols-import-sources.json');
const ENRICH_PATH = path.join(ROOT, 'content/kol-enrichments.json');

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
  if (/\b(founder|co-founder|ceo|cto|coo|chief)\b/.test(t)) return 'Founder';
  if (/\b(general partner|managing partner|venture partner|investor|vc)\b/.test(t)) return 'Investor';
  if (/\b(research|scientist|professor)\b/.test(t)) return 'Research';
  if (/\b(journalist|author|host|media|editor)\b/.test(t)) return 'Media, Education';
  if (/\b(engineer|developer|protocol)\b/.test(t)) return 'Engineering';
  return 'Operator';
}

function normHandle(h: string) {
  return (h || '').replace(/^@/, '').trim().toLowerCase().replace(/_/g, '');
}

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

const PREFERRED_SLUG_BY_HANDLE: Record<string, string> = {
  balajis: 'balajis',
  czbinance: 'cz',
  vitalikbuterin: 'vitalik',
  michaelsaylor: 'saylor',
};

function rowToKol(row: CsvPersonRow & { profileImageUrl?: string }): Web3Kol {
  const handle = twitterHandleFromUrl(row.twitter);
  let description = buildKolNarrativeDescription(row);
  let shortDescription = buildKolShortDescription(description, row);
  const enrichments = fs.existsSync(ENRICH_PATH)
    ? (JSON.parse(fs.readFileSync(ENRICH_PATH, 'utf8')) as Record<string, string>)
    : {};
  const enrichKey = normHandle(handle);
  const enrichText = enrichments[enrichKey];
  if (enrichText && kolDescriptionWordCount(enrichText) >= 100) {
    description = enrichText.trim();
    const title = row.jobTitle?.trim() || '';
    const org = row.primaryOrganization?.trim() || '';
    const name = row.fullName.trim();
    shortDescription =
      title && org && title.toLowerCase() !== name.toLowerCase()
        ? `${name}: ${title} at ${org}.`
        : buildKolShortDescription(description, row);
  }
  const social: CompanySocialLinks = {};
  const tw = normalizeTwitterUrl(row.twitter, handle);
  const li = normalizeLinkedIn(row.linkedin);
  const cb = normalizeCrunchbasePerson(row.crunchbaseUrl);
  if (li) social.linkedin = li;
  if (tw) social.twitter = tw;
  if (cb) social.crunchbase = cb;
  const slug = PREFERRED_SLUG_BY_HANDLE[enrichKey] || enrichKey || 'kol';
  const base: Web3Kol = {
    slug,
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

function main() {
  const emitPath = process.argv[2];
  if (!emitPath || !fs.existsSync(emitPath)) {
    console.error('Usage: merge-kol-from-emit.ts <emit.jsonl>');
    process.exit(2);
  }
  const rows = fs
    .readFileSync(emitPath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as CsvPersonRow & { profileImageUrl?: string });
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  const sources = fs.existsSync(SOURCES_PATH)
    ? (JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf8')) as Record<string, CsvPersonRow>)
    : {};
  let added = 0;
  for (const row of rows) {
    const kol = rowToKol(row);
    if (!descriptionMeetsBar(kol.description, kol.shortDescription)) {
      console.error(`Quality bar failed for ${kol.name} (${kolDescriptionWordCount(kol.description)} words)`);
      process.exit(1);
    }
    const idx = kols.findIndex(
      (k) => k.slug === kol.slug || normHandle(k.xHandle) === normHandle(kol.xHandle) || k.name.toLowerCase() === kol.name.toLowerCase(),
    );
    if (idx >= 0) {
      kols[idx] = { ...kols[idx], ...kol };
      console.log(`Updated existing KOL: ${kol.slug}`);
    } else {
      kols.push(kol);
      added += 1;
      console.log(`Added KOL: ${kol.slug}`);
    }
    sources[kol.slug] = row;
    const cb = normalizeCrunchbasePerson(row.crunchbaseUrl);
    if (cb) sources[`cb:${cb.toLowerCase()}`] = row;
  }
  kols.sort((a, b) => a.name.localeCompare(b.name));
  fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  fs.writeFileSync(SOURCES_PATH, `${JSON.stringify(sources, null, 2)}\n`);
  console.log(`Done. added=${added} total=${kols.length}`);
}

main();