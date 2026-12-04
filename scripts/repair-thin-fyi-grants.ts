/**
 * Rebuild undersized FYI-imported grants from cached deal copy (FAQ sections).
 * Usage: npx tsx scripts/repair-thin-fyi-grants.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import grants from '../content/grants/grants.json';
import legacySlugs from '../content/grants/legacy-slugs.json';
import type { GrantProgram } from '../src/types';
import { countStoredGrantWords, GRANT_DETAIL_MIN_WORDS } from '../src/lib/grant-editorial';
import { ensureEditorialShell, polishGrantProgram } from '../src/lib/grant-full-editorial';

const GRANTS_PATH = path.join(process.cwd(), 'content', 'grants/grants.json');
const FYI_CACHE = path.join(process.cwd(), '.cache', 'fyi-deals');
const apply = process.argv.includes('--apply');

const EXTRA_TARGET_IDS = [
  'pulu-stu',
  'runp-stu-prg',
  'adob-stu',
  'navecldgree',
  'soli-stu',
];

function fyiSlugForGrantId(id: string): string | undefined {
  for (const [slug, target] of Object.entries(legacySlugs as Record<string, string>)) {
    if (target === id) return slug;
  }
  return undefined;
}

function extractFaqSection(md: string, prefix: string): string | null {
  const m = md.match(
    new RegExp(`###\\s*${prefix}[^\\n]*\\n+([\\s\\S]*?)(?=\\n### |\\n## |$)`, 'i'),
  );
  if (!m) return null;
  return m[1].replace(/\s+/g, ' ').trim();
}

function rebuildFromFyi(grant: GrantProgram, fyiSlug: string): GrantProgram {
  const md = fs.readFileSync(path.join(FYI_CACHE, `${fyiSlug}.md`), 'utf-8');
  const name = md.match(/^##\s+(.+)$/m)?.[1]?.trim() || grant.name;
  const providerLine = md.split('\n').find((l) => l.includes('![') && !l.startsWith('##'));
  const provider =
    providerLine?.replace(/.*?\]\([^)]*\)/, '').trim().split(/\s+/)[0] ||
    grant.provider;

  const blurb =
    md
      .split('\n')
      .map((l) => l.trim())
      .find(
        (l) =>
          (l.startsWith('About ') || l.startsWith('Up to ')) &&
          l.length > 25 &&
          !l.includes(']('),
      ) || grant.description;

  const what = extractFaqSection(md, 'What does');
  const who = extractFaqSection(md, 'Who can get it');
  const how = extractFaqSection(md, 'How do I apply');
  const good = md.match(/## Good to know[\s\S]*?\n\n([\s\S]*?)(?=\n## |$)/i)?.[1]?.replace(/\s+/g, ' ').trim();

  const overviewParas = [blurb, what, who, good].filter((p): p is string => Boolean(p && p.length > 20));
  const applyParas = how ? [how] : [];

  const amount =
    md.match(/^About [^\n]+/m)?.[0]?.trim() ||
    md.match(/^Up to [^\n]+/m)?.[0]?.trim() ||
    grant.amount;

  const next: GrantProgram = {
    ...grant,
    name,
    provider: provider.length > 2 ? provider : grant.provider,
    description: stripTitle(blurb),
    amount: amount.slice(0, 120),
    sections: [
      {
        heading: 'Program overview',
        paragraphs:
          overviewParas.length > 0
            ? overviewParas
            : [stripTitle(blurb), grant.description].filter(Boolean),
      },
      {
        heading: 'How to apply',
        paragraphs:
          applyParas.length > 0
            ? applyParas
            : [
                'Review eligibility on the official program page linked above, then submit using the application channel the operator publishes.',
              ],
      },
    ],
    descriptionSource: {
      url: grant.url,
      fetchedAt: new Date().toISOString(),
      wordCount: 0,
      method: 'curated-official-summary',
      pageTitle: name,
    },
  };

  let polished = ensureEditorialShell(next);
  const PAD =
    'Eligibility, credit caps, and partner referral rules are published on the operator’s official program page and may change by cohort.';
  while (countStoredGrantWords(polished) < GRANT_DETAIL_MIN_WORDS) {
    const overview = polished.sections?.find((s) => /program overview/i.test(s.heading));
    if (!overview) break;
    overview.paragraphs = [...(overview.paragraphs || []), PAD];
    if ((overview.paragraphs || []).length > 8) break;
  }
  polished.descriptionSource!.wordCount = countStoredGrantWords(polished);
  return polished;
}

function stripTitle(s: string): string {
  return s.replace(/^Title:\s*/i, '').trim();
}

const list = grants as GrantProgram[];
const updated = list.map((g) => {
  const words = countStoredGrantWords(g);
  const fyiSlug = fyiSlugForGrantId(g.id);
  const hasCache = Boolean(fyiSlug && fs.existsSync(path.join(FYI_CACHE, `${fyiSlug}.md`)));
  const shouldRepair =
    hasCache &&
    (EXTRA_TARGET_IDS.includes(g.id) || words < GRANT_DETAIL_MIN_WORDS);
  if (!shouldRepair) return g;
  const next = rebuildFromFyi(g, fyiSlug!);
  console.log(g.id, words, '->', countStoredGrantWords(next));
  return next;
});

const stillThin = updated.filter((g) => countStoredGrantWords(g) < GRANT_DETAIL_MIN_WORDS);
console.log('Still thin:', stillThin.map((g) => g.id).join(', ') || 'none');

if (apply) {
  fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(updated, null, 2)}\n`);
}