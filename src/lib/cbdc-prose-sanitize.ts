const INTRO_JUNK =
  /^\[?\]?\(https?:|skip to:|welcome to |why cookies|request blocked|cloudfront|global finance:|paypers|are you an arabic|© |graphic design by|voto \d|prnewswire|black friday|wall street journal|mint at flat|necessary cookies|information guide for|hereinafter|valor had|photo:|under the previous strategy|annual transaction volumes grew at/i;

const AI_PHRASES: [RegExp, string][] = [
  [/\bcross-checked\b/gi, 'checked'],
  [/\bis tracked as\b/gi, 'is listed as'],
  [/\bcatalog data lists\b/gi, 'this tracker lists'],
  [/\bprofile records\b/gi, 'the listing shows'],
  [/\bprofile fields\b/gi, 'fields here'],
  [/\bthis entry is flagged\b/gi, 'this listing notes'],
  [/\bthe listing emphasises\b/gi, 'the listing focuses on'],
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

export function isCbdcIntroJunk(paragraph: string): boolean {
  const t = paragraph.trim();
  if (t.length < 40) return true;
  if (INTRO_JUNK.test(t)) return true;
  if (/\[\!\[Image|\[Image \d:/i.test(t)) return true;
  if ((t.match(/https?:\/\//g) || []).length > 2) return true;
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
}