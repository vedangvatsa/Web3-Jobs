import { findCbdcEditorialInstructions } from '@/lib/cbdc-editorial-instructions';
import { assertNoCbdcMetaLeaks } from '@/lib/cbdc-reader-prose';

/** Scrape failures and site chrome from Jina or central-bank pages — never show on CBDC profiles. */
export const CBDC_SCRAPE_GARBAGE =
  /tailor our content specifically|we use cookies to personalize|your consent allows us to offer|warning\. this page maybe|requiring captcha|malicious bots|verify you are not a bot|think you were a bot|cached snapshot of the original page|explicitly specify a timeout|security service to protect against|renovamos nuestra plataforma web|debido a esta actualización|cookies esenciales para su funcionamiento|política de uso de datos|centro de atención|se abre en una pestaña nueva|skip to main content|videos you watch may be added|sign in to youtube on your computer|information about the organisation|information about the main functions of|information about the rupiah|publications include regulations, reports and papers|this is a mint premium article|gifted to you|search when typing in this field|sorry, we couldn't find the page|public procurement gateway and contract award service|connecting decision makers to a dynamic network|our monetary policy strategy, the tools we use|presentaci[oó]n de la presidenta|cộng hòa xã hội chủ nghĩa việt nam|komentář _v\. bendy|governorkeynote|divulga[cç][aã]o\/banco central|d i g i t a l a s s e t i n d e x|a k t u e l l e e n t w i c k l u n g e n|erprobung von interoperabilitätslösungen|meilensteine im dlt-pilot-regime|deutsche kryptoverwahrlizenz gilt nur noch|detaillierte informationen zur berechnung des index/i;

/** Paragraphs that must never persist in catalog goals (intro or body). */
const STORED_JUNK =
  /^>\s|^views expressed in this work are those of the authors/i;

const AUTHOR_PAGE_SOUP =
  /central bank of brazil brasilia|31st august 2017|aldenio de vilaca burgos/i;

function proseWithoutUrls(text: string): string {
  return text
    .replace(/\[[^\]]+\]\(https?:\/\/[^)]+\)/gi, ' ')
    .replace(/https?:\/\/[^\s)\]]+/gi, ' ');
}

export function isCbdcStoredParagraphJunk(paragraph: string): boolean {
  const t = paragraph.trim();
  if (!t) return true;
  if (CBDC_SCRAPE_GARBAGE.test(t)) return true;
  if (INTRO_JUNK.test(proseWithoutUrls(t))) return true;
  if (/\[[^\]]+\]\(javascript[.:]/i.test(t)) return true;
  if (/\[\!\[Image|\[Image \d:/i.test(t)) return true;
  if (STORED_JUNK.test(t)) return true;
  if (AUTHOR_PAGE_SOUP.test(t)) return true;
  if (/^\d{2,4}(\s+\d{2,4}){5,}/.test(t)) return true;
  if (/^(?:\d+\s+){2,}[A-Z]{2}\s+\d{4}/.test(t)) return true;
  if (/^\[skip to main content\]/i.test(t)) return true;
  if (/(?:[A-Z][a-z]+\s+){6,}/.test(t) && t.length < 220 && !/\b(?:paper|research|bank|settlement|ledger)\b/i.test(t)) {
    return true;
  }
  if (t.length >= 40 && isCbdcIntroJunk(t)) return true;
  return false;
}

const INTRO_JUNK =
  /^\[?\]?\(https?:|skip to:|welcome to |why cookies|request blocked|cloudfront|global finance:|paypers|are you an arabic|© |graphic design by|voto \d|prnewswire|black friday|wall street journal|mint at flat|necessary cookies|information guide for|hereinafter|valor had|photo:|under the previous strategy|annual transaction volumes grew at/i;

const AI_PHRASES: [RegExp, string][] = [
  [/\bcross-checked\b/gi, 'checked'],
  [/\bis tracked as\b/gi, 'is listed as'],
  [/\bcatalog data lists\b/gi, 'public materials list'],
  [/\bprofile records\b/gi, 'public notes describe'],
  [/\bprofile fields\b/gi, 'overview fields'],
  [/\bthis entry is flagged\b/gi, 'public notes flag'],
  [/\bthe listing emphasises\b/gi, 'official materials stress'],
  [/\btypically envision\b/gi, 'often aim for'],
  [/\bprioritize\b/gi, 'prioritise'],
  [/\bmay still inform\b/gi, 'can still shape'],
  [/\breaders should\b/gi, ''],
  [/\bshould be distinguished\b/gi, 'differs from'],
  [/\bstrategic shift\b/gi, 'shift'],
  [/\bcutting edge\b/gi, 'new'],
  [/\bfoster(ing)?\b/gi, 'support$1'],
  [/\bleverage\b/gi, 'use'],
  [/\blandscape\b/gi, 'market'],
  [/\brobust\b/gi, 'strong'],
  [/\bcomprehensive\b/gi, 'full'],
  [/\bin (?:this )?context\b/gi, ''],
  [/\bfurthermore\b/gi, ''],
  [/\badditionally\b/gi, ''],
  [/\bit is anticipated that\b/gi, ''],
];

export function isCbdcScrapeGarbage(text: string): boolean {
  return CBDC_SCRAPE_GARBAGE.test(text);
}

export function isCbdcIntroJunk(paragraph: string): boolean {
  const t = paragraph.trim();
  if (t.length < 40) return true;
  if (CBDC_SCRAPE_GARBAGE.test(t)) return true;
  if (INTRO_JUNK.test(proseWithoutUrls(t))) return true;
  if (/\[\!\[Image|\[Image \d:/i.test(t)) return true;
  // Reject scraped nav/menu link dumps while preserving analytical prose with inline citations.
  const linkCount = (t.match(/\[[^\]]+\]\(https?:\/\//gi) || []).length;
  const stripped = t.replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/gi, '$1').trim();
  if (linkCount > 0 && (linkCount > 5 || (linkCount > 2 && stripped.split(/\s+/).length < 25))) {
    return true;
  }
  if ((t.match(/https?:\/\//g) || []).length > 6) return true;
  if (/^\*\*/.test(t) && t.length < 120) return true;
  return false;
}

/** Plain prose rules for CBDC pages (no em dash, no colons except inside URLs). */
export function sanitizeCbdcProse(text: string): string {
  let t = text.replace(/\r\n/g, '\n').trim();
  if (!t) return t;

  const urlPlaceholders: string[] = [];
  t = t.replace(/https?:\/\/[^\s)\]]+/gi, (url) => {
    urlPlaceholders.push(url);
    return `__CBDC_URL_${urlPlaceholders.length - 1}__`;
  });

  t = t.replace(/\*\*/g, '');
  t = t.replace(/[—–]/g, ', ');
  t = t.replace(/\s*;\s*/g, '. ');
  t = t.replace(/:+\s*/g, '. ');

  for (const [pattern, replacement] of AI_PHRASES) {
    t = t.replace(pattern, replacement);
  }

  t = t.replace(/[^\S\n]+/g, ' ');
  t = t.replace(/\.\s*\./g, '.');
  t = t.replace(/,\s*,/g, ',');
  t = t.trim();

  urlPlaceholders.forEach((url, i) => {
    t = t.replace(`__CBDC_URL_${i}__`, url);
  });

  return t;
}

export function assertCleanCbdcProse(text: string, slug: string): void {
  if (/[—–]/.test(text)) {
    throw new Error(`${slug}: em dash or en dash in overview`);
  }
  const withoutUrls = text.replace(/https?:\/\/\S+/gi, '');
  if (/: /.test(withoutUrls) || /(?<=\w):\s/.test(withoutUrls)) {
    throw new Error(`${slug}: colon in overview prose`);
  }
  assertNoCbdcMetaLeaks(text, slug);
  const instruction = findCbdcEditorialInstructions(text);
  if (instruction) {
    throw new Error(`${slug}: editorial instruction in overview ("${instruction}")`);
  }
}