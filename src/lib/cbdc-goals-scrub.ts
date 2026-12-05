import { isCbdcGeneratedPadding, parseCbdcOverviewBlocks, stripCbdcOverviewMarkdown } from '@/lib/cbdc-overview-format';
import { isCbdcStoredParagraphJunk, sanitizeCbdcProse } from '@/lib/cbdc-prose-sanitize';

/** Drop scrape and site-chrome paragraphs from stored catalog goals; rebuild markdown. */
export function scrubCbdcGoalsMarkdown(goals: string): string {
  const raw = (goals || '').trim();
  if (!raw) return '';

  const { introParagraphs, sections } = parseCbdcOverviewBlocks(raw);
  const intro = introParagraphs
    .map((p) => sanitizeCbdcProse(p))
    .filter((p) => p && !isCbdcStoredParagraphJunk(p) && !isCbdcGeneratedPadding(p));

  const cleanSections = sections.map((section) => ({
    heading: section.heading,
    paragraphs: section.paragraphs
      .map((p) => sanitizeCbdcProse(p))
      .filter((p) => p && !isCbdcStoredParagraphJunk(p) && !isCbdcGeneratedPadding(p)),
  }));

  const introBlock = intro.join('\n\n');
  const sectionBlock = cleanSections
    .filter((s) => s.paragraphs.length > 0)
    .map((s) => `## ${s.heading}\n\n${s.paragraphs.join('\n\n')}`)
    .join('\n\n');

  return [introBlock, sectionBlock].filter(Boolean).join('\n\n').trim();
}

export function goalsLacksResearchedIntro(goals: string, minWords = 25): boolean {
  const { introParagraphs } = parseCbdcOverviewBlocks(goals);
  const words = stripCbdcOverviewMarkdown(introParagraphs.join(' ')).split(/\s+/).filter(Boolean).length;
  return words < minWords;
}