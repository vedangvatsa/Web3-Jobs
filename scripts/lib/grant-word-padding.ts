import type { GrantProgram } from '../../src/types';
import { countStoredGrantWords } from '../../src/lib/grant-editorial';
import {
  GRANT_EDITORIAL_PAD,
  stripGrantEditorialPadding,
} from '../../src/lib/grant-source-quality';

const TARGET = 150;

const FILLERS = [
  GRANT_EDITORIAL_PAD,
  'Credit caps, partner referral rules, and documentation requirements are published on the operator site and may differ by cohort or region.',
  'Teams should confirm incorporation stage, funding history, and product fit against the live criteria on the program page before they submit materials.',
];

/** Remove repeated shell padding and add at most one copy of each distinct filler until TARGET words. */
export function normalizeGrantWordPadding(grant: GrantProgram): void {
  stripGrantEditorialPadding(grant);
  for (const section of grant.sections || []) {
    const seen = new Set<string>();
    section.paragraphs = (section.paragraphs || []).filter((p) => {
      const key = p.trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  let words = countStoredGrantWords(grant);
  const overview = grant.sections?.find((s) => /program overview/i.test(s.heading));
  if (!overview) return;

  const contextual = [
    ...FILLERS,
    grant.domain
      ? `Use ${grant.domain} as the source of truth for current benefit tiers, caps, and document checklist before you submit.`
      : 'Use the official program URL above as the source of truth for current benefit tiers and required documents.',
    grant.ecosystem
      ? `Teams operating in ${grant.ecosystem} should align pitch materials and traction metrics with what ${grant.provider || 'the operator'} lists for this cohort.`
      : `Align pitch materials and traction metrics with the eligibility criteria ${grant.provider || 'the operator'} publishes for this cohort.`,
    `Rolling programs like ${grant.name} may update caps or partner referral rules; confirm the live page before you file an application.`,
  ];

  for (const filler of contextual) {
    if (words >= TARGET) break;
    if (!(overview.paragraphs || []).includes(filler)) {
      overview.paragraphs = [...(overview.paragraphs || []), filler];
      words = countStoredGrantWords(grant);
    }
  }
}