/**
 * Repair FYI import scrapes: corrupted amount fields, Title:/markdown blurbs, agent junk.
 *
 * Usage: npx tsx scripts/fix-startupcredits-import-artifacts.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import type { GrantProgram } from '../src/types';
import { countStoredGrantWords, GRANT_DETAIL_MIN_WORDS } from '../src/lib/grant-editorial';
import { isFyiScrapeMetaLine, sanitizeFyiUserFacingText } from './lib/fyi-grant-rebuild';

const GRANTS_PATH = path.join(process.cwd(), 'content/grants/grants.json');
const LEGACY_PATH = path.join(process.cwd(), 'content/grants/legacy-slugs.json');
const FYI_CACHE = path.join(process.cwd(), '.cache', 'fyi-deals');
const apply = process.argv.includes('--apply');

const JUNK_PATTERNS = [
  /Reading as an AI agent/i,
  /Paste the prompt into Cursor/i,
  /Let your agent apply/i,
  /startupcredits\.fyi/i,
  /^!\s*Image \d:/i,
  /^!\s*Image \d+/i,
  /Warning: This page maybe requiring CAPTCHA/i,
];

function parseAmountFromFyiMd(md: string): string {
  const upTo = md.match(/^Up to \$[\d,.]+[^\n]*/im)?.[0]?.trim();
  if (upTo) return upTo.slice(0, 120);
  const lone = md
    .split('\n')
    .map((l) => l.trim())
    .find((l) => /^\$[\d,.]+[KMB]$/i.test(l) || /^\$[\d,.]+[KMB]\s/.test(l));
  if (lone) return lone.replace(/\$/g, '').length > 20 ? 'See official program page' : lone.slice(0, 120);
  return 'See official program page';
}

function parseNameFromFyiMd(md: string): string | null {
  const heading = md.match(/^##\s+(.+)$/m)?.[1]?.trim();
  if (!heading || /common questions/i.test(heading)) return null;
  return heading;
}

function stripTitlePrefix(text: string): string {
  return text.replace(/^Title:\s*/i, '').trim();
}

function inverseLegacy(legacy: Record<string, string>): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const [fyi, id] of Object.entries(legacy)) {
    const list = map.get(id) ?? [];
    list.push(fyi);
    map.set(id, list);
  }
  return map;
}

function cleanParagraph(p: string): string | null {
  const t = sanitizeFyiUserFacingText(p);
  if (!t) return null;
  for (const re of JUNK_PATTERNS) {
    if (re.test(t)) return null;
  }
  if (isFyiScrapeMetaLine(t)) return null;
  return t;
}

function cleanGrant(g: GrantProgram, fyiSlugs: string[]): GrantProgram {
  let changed = false;
  const grant = { ...g };

  for (const slug of fyiSlugs) {
    const cache = path.join(FYI_CACHE, `${slug}.md`);
    if (!fs.existsSync(cache)) continue;
    const md = fs.readFileSync(cache, 'utf-8');

    if ((grant.amount || '').includes('startupcredits.fyi') || (grant.amount || '').includes('](')) {
      grant.amount = parseAmountFromFyiMd(md);
      changed = true;
    }

    const cleanedDesc = sanitizeFyiUserFacingText(grant.description || '');
    if (cleanedDesc && cleanedDesc !== grant.description) {
      grant.description = cleanedDesc;
      changed = true;
    } else if (/^Title:/i.test(grant.description || '')) {
      grant.description = stripTitlePrefix(grant.description);
      changed = true;
    } else if (
      grant.description &&
      (grant.description.startsWith('!') || grant.description.length < 30)
    ) {
      const blurb = md
        .split('\n')
        .map((l) => l.trim())
        .find(
          (l) =>
            l.startsWith('Up to ') &&
            !l.includes('](') &&
            l.length > 20,
        );
      if (blurb) {
        grant.description = blurb.slice(0, 500);
        changed = true;
      }
    }

    const betterName = parseNameFromFyiMd(md);
    if (betterName && (/common questions/i.test(grant.name) || grant.name.length < 5)) {
      grant.name = betterName;
      changed = true;
    }
    if (grant.provider === 'Help' && /Help Scout/i.test(md)) {
      grant.provider = 'Help Scout';
      changed = true;
    }
    break;
  }

  if (grant.sections?.length) {
    const cleanedSections = grant.sections.map((s) => ({
      ...s,
      paragraphs: (s.paragraphs || [])
        .map((p) => cleanParagraph(p) ?? '')
        .filter((p) => p.length > 0),
      bullets: (s.bullets || [])
        .map((b) => cleanParagraph(b) ?? '')
        .filter((b) => b.length > 0),
    }));
    const before = JSON.stringify(grant.sections);
    const after = JSON.stringify(cleanedSections);
    if (before !== after) {
      grant.sections = cleanedSections;
      changed = true;
    }
  }

  for (const p of JUNK_PATTERNS) {
    if (p.test(grant.description || '')) {
      grant.description = grant.description.replace(p, '').trim() || grant.name;
      changed = true;
    }
  }

  void changed;
  return grant;
}

const grants: GrantProgram[] = JSON.parse(fs.readFileSync(GRANTS_PATH, 'utf-8'));
const legacy = JSON.parse(fs.readFileSync(LEGACY_PATH, 'utf-8')) as Record<string, string>;
const byId = inverseLegacy(legacy);

let touched = 0;
const thinAfter: string[] = [];

const updated = grants.map((g) => {
  const fyiSlugs = byId.get(g.id) ?? [];
  const needs =
    (g.amount || '').includes('startupcredits.fyi') ||
    (g.amount || '').includes('](') ||
    /URL Source:/i.test(g.description || '') ||
    /startupcredits\.fyi/i.test(JSON.stringify({ d: g.description, s: g.sections })) ||
    /^Title:/i.test(g.description || '') ||
    /^!\s*Image/i.test(g.description || '') ||
    JUNK_PATTERNS.some((p) => p.test(JSON.stringify(g.sections || []))) ||
    g.provider === 'Help';

  if (!needs) return g;

  const next = cleanGrant(g, fyiSlugs);
  if (JSON.stringify(next) !== JSON.stringify(g)) {
    touched++;
    console.log('fixed', g.id);
  }
  if (countStoredGrantWords(next) < GRANT_DETAIL_MIN_WORDS) thinAfter.push(`${next.id}:${countStoredGrantWords(next)}`);
  return next;
});

console.log(`Touched ${touched} grants. Still thin (<${GRANT_DETAIL_MIN_WORDS}w): ${thinAfter.length}`);
if (thinAfter.length) console.log(thinAfter.slice(0, 20).join(', '));

if (apply) {
  fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(updated, null, 2)}\n`);
  console.log('Wrote', GRANTS_PATH);
} else {
  console.log('Dry run — pass --apply');
}