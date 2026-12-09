import type { GrantProgram } from '../../src/types';
import {
  countGrantDescriptionWords,
  GRANT_DESCRIPTION_MIN_WORDS,
} from '../../src/lib/grant-editorial';
import { isGrammarJunkParagraph } from '../../src/lib/grant-grammar';
import { sanitizeFyiUserFacingText } from './fyi-grant-rebuild';
import {
  paraphraseBeyondCapitalParagraph,
  paraphraseCapitalFocusParagraph,
  paraphraseEcosystemOverviewLead,
  paraphraseMilestoneTrancheLine,
} from './ecosystem-grant-paraphrase';

const JUNK_DESC_PATTERNS = [
  /startupcredits\.fyi/i,
  /Reading as an AI agent/i,
  /Paste the prompt into Cursor/i,
  /Warning: This page maybe requiring CAPTCHA/i,
  /^!\s*Image \d/i,
];

function normalizeKey(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

function countWords(text: string): number {
  return countGrantDescriptionWords(text);
}

function ensurePeriod(s: string): string {
  const t = s.trim();
  if (!t) return t;
  if (/[.!?]$/.test(t)) return t;
  return `${t}.`;
}

function splitSentences(paragraph: string): string[] {
  const cleaned = paragraph.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  return cleaned
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"($])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);
}

function isCookieOrConsentCopy(text: string): boolean {
  if (/give your consent by selecting each category/i.test(text)) return true;
  if (/You also consent to the processing of your personal data/i.test(text)) return true;
  if (/only necessary cookies will be used/i.test(text)) return true;
  if (/If you do not select an additional category/i.test(text)) return true;
  if (/see our Privacy Policy/i.test(text) && text.length < 80) return true;
  if (/types of cookies to provide our services/i.test(text)) return true;
  return (
    /cookie/i.test(text) &&
    (/accept all/i.test(text) ||
      /privacy policy/i.test(text) ||
      /types of cookies/i.test(text) ||
      /EEA\/EU/i.test(text))
  );
}

function isJunkSentence(text: string): boolean {
  const t = text.trim();
  if (t.length < 20) return true;
  if (isCookieOrConsentCopy(t)) return true;
  if (isGrammarJunkParagraph(t)) return true;
  for (const re of JUNK_DESC_PATTERNS) {
    if (re.test(t)) return true;
  }
  return false;
}

function isDuplicateProviderSlug(desc: string, grant: GrantProgram): boolean {
  const provider = (grant.provider || '').replace(/\s+/g, '');
  if (!provider || provider.length < 2) return false;
  const compact = desc.replace(/\s+/g, '');
  const pLow = provider.toLowerCase();
  return (
    compact.toLowerCase() === pLow ||
    compact.toLowerCase() === pLow + pLow ||
    compact.toLowerCase() === grant.name.replace(/\s+/g, '').toLowerCase() + pLow
  );
}

export function isUnusableGrantDescription(desc: string, grant: GrantProgram): boolean {
  const t = sanitizeFyiUserFacingText(desc || '');
  if (!t || t.length < 15) return true;
  if (isJunkSentence(t)) return true;
  if (isCookieOrConsentCopy(t)) return true;
  if (isDuplicateProviderSlug(t, grant)) return true;
  for (const re of JUNK_DESC_PATTERNS) {
    if (re.test(t)) return true;
  }
  return false;
}

function sectionParagraphs(grant: GrantProgram): string[] {
  const order = [
    /program overview/i,
    /program details/i,
    /focus areas/i,
    /what gets funded/i,
    /eligibility/i,
  ];
  const sections = grant.sections || [];
  const sorted = [...sections].sort((a, b) => {
    const ai = order.findIndex((re) => re.test(a.heading));
    const bi = order.findIndex((re) => re.test(b.heading));
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
  const out: string[] = [];
  for (const section of sorted) {
    for (const p of section.paragraphs || []) {
      const clean = sanitizeFyiUserFacingText(p);
      if (clean && !isJunkSentence(clean)) out.push(clean);
    }
    for (const b of section.bullets || []) {
      const clean = sanitizeFyiUserFacingText(b);
      if (clean && clean.length >= 40 && !isJunkSentence(clean)) {
        out.push(clean.slice(0, 320));
      }
    }
  }
  return out;
}

function candidateSentences(grant: GrantProgram): string[] {
  const seen = new Set<string>();
  const sentences: string[] = [];
  for (const para of sectionParagraphs(grant)) {
    for (const sent of splitSentences(para)) {
      if (isJunkSentence(sent)) continue;
      const key = normalizeKey(sent).slice(0, 100);
      if (seen.has(key)) continue;
      seen.add(key);
      sentences.push(sent);
    }
  }
  return sentences;
}

function isNearDuplicate(existing: string[], sentence: string): boolean {
  const key = normalizeKey(sentence);
  const blob = normalizeKey(existing.join(' '));
  if (blob.includes(key)) return true;
  if (key.length > 40 && blob.includes(key.slice(0, Math.min(key.length, 80)))) return true;
  return false;
}

function formatAmount(amount: string | undefined): string {
  const a = (amount || '').trim();
  if (!a || /^see official/i.test(a)) return 'benefits described on the official program page';
  return a.replace(/\.$/, '');
}

function isBountyGrant(grant: GrantProgram): boolean {
  return /\bbounty\b/i.test(grant.name) || grant.type === 'Bounty';
}

function isEcosystemGrant(grant: GrantProgram): boolean {
  return grant.category === 'Web3 Ecosystem';
}

function isCreditPerk(grant: GrantProgram): boolean {
  return /credit|perk|discount|startup/i.test(`${grant.category} ${grant.type} ${grant.name}`);
}

function synthesizedLead(grant: GrantProgram): string {
  if (isEcosystemGrant(grant)) {
    return paraphraseEcosystemOverviewLead(grant);
  }
  if (isBountyGrant(grant)) {
    const provider = grant.provider?.trim() || grant.name;
    return `The ${grant.name} pays security researchers for responsible disclosure of vulnerabilities affecting ${provider} contracts, frontends, and supporting infrastructure.`;
  }
  if (isCreditPerk(grant)) {
    const provider = grant.provider?.trim() || grant.name;
    return `${grant.name} is an official startup perk from ${provider}, offering ${formatAmount(grant.amount)} to help early-stage teams adopt the vendor's platform during product build and scale-up.`;
  }
  const eco =
    grant.ecosystem && grant.ecosystem !== 'Other' && grant.ecosystem !== 'Global'
      ? grant.ecosystem
      : '';
  const netNote = eco ? ` on ${eco}` : '';
  const provider = grant.provider?.trim() || grant.name;
  return `${grant.name} is a ${grant.type.toLowerCase()} from ${provider} that provides ${formatAmount(grant.amount)} for teams shipping software${netNote}.`;
}

function supplementalSentences(grant: GrantProgram): string[] {
  const out: string[] = [];
  if (isEcosystemGrant(grant)) {
    out.push(paraphraseCapitalFocusParagraph(grant));
    out.push(paraphraseBeyondCapitalParagraph(grant));
    if (/milestone/i.test(grant.amount || '')) {
      out.push(paraphraseMilestoneTrancheLine(grant.id, grant.amount));
    }
  } else if (isBountyGrant(grant)) {
    out.push(
      `Researchers review in-scope assets on ${grant.domain || 'the program page'}, document reproduction steps, and submit through the operator's published disclosure channel for triage and payout.`,
    );
    out.push(
      `Reward tiers follow severity and impact guidelines ${grant.provider || 'the operator'} publishes; confirm scope boundaries before testing production systems.`,
    );
  } else {
    out.push(
      `Eligibility, caps, and partner referral rules for ${grant.name} are listed on ${grant.domain || 'the official program site'}; confirm cohort requirements before applying.`,
    );
    out.push(
      `${grant.provider || 'The operator'} typically asks for company stage, product summary, and billing or incorporation details aligned with the ${grant.category.toLowerCase()} track.`,
    );
  }
  const rolling = /rolling|always open|open/i.test(grant.deadline || '');
  if (rolling) {
    out.push(`Intake is rolling unless the operator posts a pause or close date on the live program page.`);
  }
  return out.map(ensurePeriod);
}

/** Build a listing-card description of at least GRANT_DESCRIPTION_MIN_WORDS words. */
export function expandGrantDescription(grant: GrantProgram): string {
  const min = GRANT_DESCRIPTION_MIN_WORDS;
  let lead = sanitizeFyiUserFacingText(grant.description || '');

  if (isUnusableGrantDescription(lead, grant)) {
    lead = '';
  }

  const parts: string[] = [];
  if (lead) {
    const leadSents = splitSentences(lead);
    const usableLead = leadSents.filter((s) => !isJunkSentence(s));
    if (usableLead.length > 0) {
      for (const s of usableLead) parts.push(ensurePeriod(s));
    } else if (!isJunkSentence(lead)) {
      parts.push(ensurePeriod(lead));
    } else {
      parts.push(ensurePeriod(synthesizedLead(grant)));
    }
  } else {
    parts.push(ensurePeriod(synthesizedLead(grant)));
  }

  const add = (sentence: string) => {
    const s = ensurePeriod(sanitizeFyiUserFacingText(sentence));
    if (!s || isJunkSentence(s)) return;
    if (isNearDuplicate(parts, s)) return;
    parts.push(s);
  };

  for (const sent of candidateSentences(grant)) {
    if (countWords(parts.join(' ')) >= min) break;
    add(sent);
  }

  for (const sent of supplementalSentences(grant)) {
    if (countWords(parts.join(' ')) >= min) break;
    add(sent);
  }

  const cleanedParts = parts.filter((p) => !isJunkSentence(p));
  const working = cleanedParts.length > 0 ? cleanedParts : parts;
  let result = working.join(' ').replace(/\s+/g, ' ').trim();
  while (countWords(result) < min) {
    add(
      `Teams should verify current benefit tiers and document checklists on ${grant.url} before submitting materials to ${grant.name}.`,
    );
    result = parts.join(' ').replace(/\s+/g, ' ').trim();
    if (parts.length > 12) break;
  }

  return result.slice(0, 1200);
}

export function grantDescriptionNeedsExpansion(grant: GrantProgram): boolean {
  const desc = grant.description || '';
  const words = countGrantDescriptionWords(desc);
  if (words < GRANT_DESCRIPTION_MIN_WORDS) return true;
  if (isUnusableGrantDescription(desc, grant)) return true;
  for (const sent of splitSentences(desc)) {
    if (isJunkSentence(sent)) return true;
  }
  return false;
}

export { GRANT_DESCRIPTION_MIN_WORDS };