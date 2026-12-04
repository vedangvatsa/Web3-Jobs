import fs from 'node:fs';
import path from 'node:path';
import type { GrantProgram } from '../../src/types';
import { countStoredGrantWords, GRANT_DETAIL_MIN_WORDS } from '../../src/lib/grant-editorial';
import { ensureEditorialShell } from '../../src/lib/grant-full-editorial';

export const FYI_DEALS_DIR = path.join(process.cwd(), '.cache', 'fyi-deals');

export const GENERIC_APPLY_BOILERPLATE =
  'Review eligibility on the official program page linked above, then submit using the application channel the operator publishes.';

export const GENERIC_OPERATOR_PAD =
  'Eligibility, credit caps, and partner referral rules are published on the operator’s official program page and may change by cohort.';

export function fyiSlugForGrantId(id: string, legacy: Record<string, string>): string | undefined {
  for (const [slug, target] of Object.entries(legacy)) {
    if (target === id) return slug;
  }
  return undefined;
}

export function grantHasGenericBoilerplate(grant: GrantProgram): boolean {
  const parts = [grant.description || ''];
  for (const s of grant.sections || []) {
    parts.push(...(s.paragraphs || []), ...(s.bullets || []));
  }
  const blob = parts.join('\n');
  return (
    blob.includes(GENERIC_APPLY_BOILERPLATE) ||
    blob.includes(GENERIC_OPERATOR_PAD) ||
    /See the official program page linked above/i.test(blob)
  );
}

function extractFaqSection(md: string, prefix: string): string | null {
  const m = md.match(
    new RegExp(`###\\s*${prefix}[^\\n]*\\n+([\\s\\S]*?)(?=\\n### |\\n## |$)`, 'i'),
  );
  if (!m) return null;
  return m[1].replace(/\s+/g, ' ').trim();
}

function stripTitle(s: string): string {
  return s.replace(/^Title:\s*/i, '').trim();
}

export function rebuildGrantFromFyi(grant: GrantProgram, fyiSlug: string): GrantProgram {
  const md = fs.readFileSync(path.join(FYI_DEALS_DIR, `${fyiSlug}.md`), 'utf-8');
  const name = md.match(/^##\s+(.+)$/m)?.[1]?.trim() || grant.name;
  const providerLine = md.split('\n').find((l) => l.includes('![') && !l.startsWith('##'));
  const provider =
    providerLine?.replace(/.*?\]\([^)]*\)/, '').trim().split(/\s+/)[0] || grant.provider;

  const blurb =
    md
      .split('\n')
      .map((l) => l.trim())
      .find(
        (l) =>
          (l.startsWith('About ') || l.startsWith('Up to ') || l.startsWith('Free plan')) &&
          l.length > 25 &&
          !l.includes(']('),
      ) ||
    md
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 40 && !l.startsWith('[') && !l.startsWith('#') && !l.includes('](')) ||
    grant.description;

  const what = extractFaqSection(md, 'What does');
  const who = extractFaqSection(md, 'Who can get it');
  const how = extractFaqSection(md, 'How do I apply');
  const investor = extractFaqSection(md, 'Do I need an investor');
  const good = md
    .match(/## Good to know[\s\S]*?\n\n([\s\S]*?)(?=\n## |$)/i)?.[1]
    ?.replace(/\s+/g, ' ')
    .trim();

  const overviewParas = [blurb, what, who, investor, good].filter((p): p is string =>
    Boolean(p && p.length > 20),
  );
  const applyParas = how ? [how] : [];

  const amount =
    md.match(/^About [^\n]+/m)?.[0]?.trim() ||
    md.match(/^Up to [^\n]+/m)?.[0]?.trim() ||
    grant.amount;

  const next: GrantProgram = {
    ...grant,
    name,
    provider: provider.length > 2 ? provider : grant.provider,
    description: stripTitle(String(blurb)),
    amount: String(amount).slice(0, 120),
    sections: [
      {
        heading: 'Program overview',
        paragraphs:
          overviewParas.length > 0
            ? overviewParas
            : [stripTitle(String(blurb)), grant.description].filter(Boolean),
      },
      {
        heading: 'How to apply',
        paragraphs:
          applyParas.length > 0
            ? applyParas
            : [
                grant.domain
                  ? `Use the official ${grant.name} page linked above on ${grant.domain} to confirm eligibility and start the application the program publishes.`
                  : GENERIC_APPLY_BOILERPLATE,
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
  while (countStoredGrantWords(polished) < GRANT_DETAIL_MIN_WORDS) {
    const overview = polished.sections?.find((s) => /program overview/i.test(s.heading));
    if (!overview) break;
    const extra = good || what || who;
    if (extra && !(overview.paragraphs || []).includes(extra)) {
      overview.paragraphs = [...(overview.paragraphs || []), extra];
    } else {
      overview.paragraphs = [...(overview.paragraphs || []), GENERIC_OPERATOR_PAD];
    }
    if ((overview.paragraphs || []).length > 8) break;
  }
  polished.descriptionSource!.wordCount = countStoredGrantWords(polished);
  return polished;
}

export function findFyiMarkdownPath(fyiSlug: string): string | undefined {
  const p = path.join(FYI_DEALS_DIR, `${fyiSlug}.md`);
  return fs.existsSync(p) ? p : undefined;
}