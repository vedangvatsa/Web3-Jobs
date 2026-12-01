/**
 * Remove enrichment scrape junk from stored goals and apply hand-written intros where needed.
 *
 *   npx tsx scripts/scrub-cbdc-junk-goals.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import { formatCbdcOverviewMarkdown, stripTemplateSectionsFromGoals } from '../src/lib/cbdc-overview-format';
import {
  goalsLacksResearchedIntro,
  scrubCbdcGoalsMarkdown,
} from '../src/lib/cbdc-goals-scrub';
import { isCbdcStoredParagraphJunk } from '../src/lib/cbdc-prose-sanitize';
import { parseCbdcOverviewBlocks } from '../src/lib/cbdc-overview-format';

const CATALOG_PATH = path.join(process.cwd(), 'content', 'cbdc-catalog.json');
const MANUAL_PATH = path.join(process.cwd(), 'content', 'cbdc-manual-intros.json');

const apply = process.argv.includes('--apply');
const manualIntros = JSON.parse(fs.readFileSync(MANUAL_PATH, 'utf-8')) as Record<string, string>;

function storedHasJunk(goals: string): boolean {
  const { introParagraphs, sections } = parseCbdcOverviewBlocks(goals);
  const all = [...introParagraphs, ...sections.flatMap((s) => s.paragraphs)];
  return all.some((p) => isCbdcStoredParagraphJunk(p));
}

function mergeManualIntro(scrubbed: string, slug: string): string {
  const manual = manualIntros[slug]?.trim();
  if (!manual) return scrubbed;

  const sections = scrubbed
    .split(/\n(?=## )/)
    .filter((p) => p.trim().startsWith('## '))
    .join('\n\n');

  return [manual.trim(), sections].filter(Boolean).join('\n\n').trim();
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8')) as CbdcProfile[];
  let scrubbed = 0;
  let manual = 0;

  const next = catalog.map((row) => {
    const before = row.goals || '';
    if (!storedHasJunk(before) && !manualIntros[row.slug]) return row;

    let goals = scrubCbdcGoalsMarkdown(before);
    const needsManual = Boolean(manualIntros[row.slug]);
    if (needsManual) {
      goals = mergeManualIntro(goals, row.slug);
      manual++;
    } else if (storedHasJunk(goals) || goalsLacksResearchedIntro(goals, 25)) {
      goals = mergeManualIntro(goals, row.slug);
    }
    goals = formatCbdcOverviewMarkdown({ ...row, goals });
    if (goals !== before) scrubbed++;
    return { ...row, goals };
  });

  const remaining = next.filter((row) => storedHasJunk(row.goals || ''));
  if (remaining.length > 0) {
    console.error('Still junk in goals:', remaining.map((r) => r.slug).join(', '));
    process.exit(1);
  }

  if (apply) {
    fs.writeFileSync(CATALOG_PATH, JSON.stringify(next, null, 2));
    console.log(`Scrubbed ${scrubbed} profiles (${manual} manual intros applied)`);
  } else {
    console.log(`Dry run: would scrub ${scrubbed} profiles (${manual} manual intros)`);
  }
}

main();