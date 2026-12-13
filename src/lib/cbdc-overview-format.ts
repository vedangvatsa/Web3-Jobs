import type { CbdcProfile } from '@/types';
import { isCbdcIntroJunk, isCbdcStoredParagraphJunk, sanitizeCbdcProse } from '@/lib/cbdc-prose-sanitize';

export function cbdcOverviewWordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function deriveCbdcCurrencyName(profile: Pick<CbdcProfile, 'digitalCurrency' | 'country' | 'slug' | 'type'>): string {
  const generic = /^digital currency$/i.test(profile.digitalCurrency.trim());
  if (!generic && profile.digitalCurrency.trim()) return profile.digitalCurrency.trim();
  const slug = profile.slug.toLowerCase();
  const legacyTail = slug.includes('-') ? slug.slice(slug.indexOf('-') + 1) : '';
  if (legacyTail && legacyTail !== 'cbdc') {
    const fromSlug = legacyTail
      .replace(/-/g, ' ')
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    if (fromSlug.length > 3) return fromSlug;
  }
  const typeLabel = profile.type?.trim() ? `${profile.type.trim()} ` : '';
  return `${profile.country} ${typeLabel}CBDC`.replace(/\s+/g, ' ').trim();
}

/** Hard floor — honest researched copy, not word-count padding. */
export const CBDC_HARD_MIN_WORDS = 40;

/** Target word count for researched overviews. Do not pad to hit this. */
export const CBDC_MIN_OVERVIEW_WORDS = 40;

export function stripCbdcOverviewMarkdown(markdown: string): string {
  return markdown
    .replace(/^##\s+.+$/gm, '')
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/gi, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function parseCbdcOverviewBlocks(markdown: string): {
  introParagraphs: string[];
  sections: { heading: string; paragraphs: string[] }[];
} {
  const introParagraphs: string[] = [];
  const sections: { heading: string; paragraphs: string[] }[] = [];
  const parts = markdown.trim().split(/\n(?=## )/);

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('## ')) {
      const lines = trimmed.split('\n');
      const heading = lines[0].replace(/^##\s+/, '').trim();
      const body = lines.slice(1).join('\n').trim();
      const paragraphs = body
        .split(/\n\n+/)
        .map((p) => sanitizeCbdcProse(p.trim()))
        .filter(Boolean);
      sections.push({ heading, paragraphs });
    } else {
      trimmed
        .split(/\n\n+/)
        .map((p) => sanitizeCbdcProse(p.trim()))
        .filter((p) => p && !isCbdcIntroJunk(p))
        .forEach((p) => introParagraphs.push(p));
    }
  }

  return { introParagraphs, sections };
}

/** Paragraphs emitted by older template expanders — never treat as researched intro copy. */
export function isCbdcTemplateBoilerplate(paragraph: string): boolean {
  const t = paragraph.trim();
  if (!t) return true;
  return (
    /\bthe listing shows\b/i.test(t) ||
    /\bthe tracker shows status\b/i.test(t) ||
    /\bon file is\b/i.test(t) ||
    /\bthis listing (?:focuses|covers)\b/i.test(t) ||
    /\bfields here come from\b/i.test(t) ||
    /\barchitecture fields\b/i.test(t) ||
    /\btracker row last verified\b/i.test(t) ||
    /\bpublic architecture summaries\b/i.test(t) ||
    /\bin tracker data lists\b/i.test(t) ||
    /\bis recorded as a (?:retail|wholesale|digital)/i.test(t) ||
    /\bthe cbdc tracker cites\b/i.test(t) ||
    /^## Sources and verification\b/i.test(t) ||
    /\bstatus labels are a snapshot from public data\b/i.test(t) ||
    /^Wholesale CBDC work centres on banks/i.test(t) ||
    /^Retail CBDC work often targets household wallets/i.test(t) ||
    /^Ledger choice affects settlement speed/i.test(t) ||
    /^Work moves through research, pilots, and launch at different speeds/i.test(t) ||
    /sets legal tender rules and wallet access/i.test(t) ||
    /is led by .+ in .+\. It is a (?:retail|wholesale)/i.test(t) ||
    /central-bank money, not a private stablecoin/i.test(t) ||
    /defines monetary policy, payment oversight/i.test(t) ||
    /Public status labels can lag pilot press releases/i.test(t) ||
    /Supervised banks and payment firms usually join pilot cohorts/i.test(t) ||
    /Wallet eligibility, legal tender status/i.test(t) ||
    /milestone anchors the timeline here/i.test(t) ||
    /## Programme status and mandate/i.test(t) ||
    /\bprogramme led by .+ in .+\./i.test(t) ||
    /\bthe project is currently in the ["“]?.+["”]? phase\b/i.test(t) ||
    /\bis built on a (?:traditional|dlt|non-dlt) architecture\b/i.test(t) ||
    /\bissuers have described the programme around a conventional ledger stack\b/i.test(t) ||
    /\bis developing .+ as (?:retail|wholesale|digital)/i.test(t) ||
    /\bdomestic clearing and payment rails in .+ are the primary focus\b/i.test(t) ||
    /Public central-bank disclosures currently describe the effort/i.test(t) ||
    /Retail pilots and launches typically target household wallets/i.test(t) ||
    /would supervise issuance, settlement rules, and any consumer-facing wallet policies/i.test(t) ||
    /Published central-bank material on the programme dates back at least to/i.test(t) ||
    /would hold final authority over issuance limits, participant eligibility/i.test(t) ||
    /Households and merchants would interact with .+ through supervised banks/i.test(t) ||
    /Policymakers usually weigh offline resilience, transaction limits/i.test(t) ||
    /Domestic payment efficiency, cash digitisation, and competition with private wallets/i.test(t) ||
    /At the research stage, work usually focuses on architecture choices/i.test(t) ||
    /Commercial banks may need new reconciliation processes so customer balances/i.test(t) ||
    /currently classified in the .+ stage/i.test(t) ||
    /oversees .+ as a .+ central-bank digital currency initiative/i.test(t) ||
    /in retail deployment models, consumers and merchants access/i.test(t) ||
    /architecture relies on a conventional central-bank ledger stack/i.test(t) ||
    /distributed-ledger technology underpins the core settlement environment/i.test(t) ||
    /for retail usage, distribution follows a two-tier model/i.test(t) ||
    /at the wholesale tier, access is restricted to supervised commercial banks/i.test(t) ||
    /has placed .+ in public materials since about/i.test(t) ||
    /the ledger approach is described as/i.test(t) ||
    /the published focus is domestic/i.test(t) ||
    /it does not mean .+ can be downloaded/i.test(t) ||
    /research status means papers, consultations, or lab work/i.test(t) ||
    /is classified as a .+ programme in the .+ stage/i.test(t) ||
    /still has to justify itself next to/i.test(t) ||
    /not a missing payment app/i.test(t) ||
    /that is plumbing\. it does not decide legal tender/i.test(t) ||
    /would be .+ central-bank money if issued/i.test(t) ||
    /Official disclosures since \d{4} remain the baseline/i.test(t)
  );
}

/** Legacy word-count filler that read like CMS or writer instructions — never render. */
export function isCbdcInstructionLeakParagraph(paragraph: string): boolean {
  const t = paragraph.trim();
  if (!t) return false;
  return (
    /unless a separate multi-cbdc project is named/i.test(t) ||
    /public materials go back to \d{4}/i.test(t) ||
    /ledger branding is secondary/i.test(t) ||
    /if people ever use it day to day, that will come from merchant acceptance/i.test(t) ||
    (/legal tender, holding limits, wallet recovery/i.test(t) && /ledger branding is secondary/i.test(t))
  );
}

/** Generated local-market padding. Strip from stored intros so it is not treated as researched copy. */
export function isCbdcGeneratedPadding(paragraph: string): boolean {
  const t = paragraph.trim();
  if (!t) return false;
  return (
    /is the public authority behind/i.test(t) ||
    /everyday electronic value already moves on/i.test(t) ||
    /not merely add another wallet/i.test(t) ||
    /a public token would have to change cash use, deposits, or access to central-bank money/i.test(t) ||
    /the design only matters if it shortens rtgs/i.test(t) ||
    /still lists .+ as \S+ work in /i.test(t) ||
    /is (?:research|pilot|proof of concept|cancelled|paused|launched) wholesale work/i.test(t) ||
    /cross-border tests attached to .+ are a corridor experiment/i.test(t) ||
    /banks and financial-market infrastructures are the users, not shops/i.test(t) ||
    isCbdcInstructionLeakParagraph(t) ||
    /Published summaries (?:list|name|cite)/i.test(t) ||
    /The programme is in .+ status as a/i.test(t) ||
    /Governance is described as/i.test(t) ||
    /Settlement structure is described as/i.test(t) ||
    /would supervise issuance if/i.test(t) ||
    /Official releases from/i.test(t) ||
    /sit beside those rails rather than replacing them/i.test(t) ||
    /would be .+ central-bank money if issued/i.test(t) ||
    /Official disclosures since \d{4} remain the baseline/i.test(t) ||
    /stepped back from issuing/i.test(t) ||
    /That usually means .+ already covered the payment job/i.test(t) ||
    /Older notes(?: from \d{4} onward)? can still inform/i.test(t) ||
    /Cross-border trials sit alongside domestic work/i.test(t) ||
    /Day-to-day use would depend on merchant acceptance/i.test(t) ||
    /Parliament, the .+ still decide legal tender status/i.test(t) ||
    /Issuance is not the same as displacing/i.test(t)
  );
}


function extractIntroOnly(raw: string): string[] {
  const beforeSection = raw.split(/\n(?=## )/)[0] || '';
  const paragraphs = beforeSection
    .split(/\n\n+/)
    .map((p) => sanitizeCbdcProse(p.trim()))
    .filter(
      (p) =>
        p.length >= 40 &&
        !isCbdcIntroJunk(p) &&
        !isCbdcTemplateBoilerplate(p) &&
        !isCbdcGeneratedPadding(p)
    );
  const seen = new Set<string>();
  return paragraphs.filter((p) => {
    const key = p.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const CBDC_TEMPLATE_HEADINGS = new Set([
  'architecture and settlement model',
  'policy and adoption context',
  'payments, privacy and financial stability',
  'programme status and mandate',
  'programme facts',
  'what would have to be true',
  'retail vs. wholesale scope',
  'technology and settlement architecture',
  'implementation timeline and outlook',
  'sources and verification',
]);

function extractCustomResearchedSections(raw: string): { heading: string; paragraphs: string[] }[] {
  const { sections } = parseCbdcOverviewBlocks(raw);
  return sections.filter((section) => {
    const headingKey = section.heading.trim().toLowerCase();
    if (CBDC_TEMPLATE_HEADINGS.has(headingKey)) return false;
    const valid = section.paragraphs.filter((p) => p.length >= 40 && !isCbdcIntroJunk(p) && !isCbdcTemplateBoilerplate(p));
    return valid.length > 0;
  }).map((section) => ({
    heading: section.heading,
    paragraphs: section.paragraphs.filter((p) => p.length >= 40 && !isCbdcIntroJunk(p) && !isCbdcTemplateBoilerplate(p)),
  }));
}

function firstHttpUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const first = raw.trim().split(/\s+/)[0];
  try {
    const parsed = new URL(first);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

const MARKDOWN_LINK = /\[[^\]]+\]\(https?:\/\/[^)]+\)/;

function phraseIsInsideLink(text: string, index: number): boolean {
  const before = text.slice(0, index);
  return before.lastIndexOf('[') > before.lastIndexOf('](');
}

export function wrapCbdcSourceOnce(text: string, phrase: string, url: string): string {
  if (!phrase || phrase.length < 4 || !url) return text;
  if (text.includes(url)) return text;
  const lower = text.toLowerCase();
  const needle = phrase.toLowerCase();
  let from = 0;
  while (from < text.length) {
    const idx = lower.indexOf(needle, from);
    if (idx < 0) return text;
    if (!phraseIsInsideLink(text, idx)) {
      const found = text.slice(idx, idx + phrase.length);
      return `${text.slice(0, idx)}[${found}](${url})${text.slice(idx + phrase.length)}`;
    }
    from = idx + phrase.length;
  }
  return text;
}

function sourcePhrases(cbdc: CbdcProfile, name: string): string[] {
  const raw = [name, cbdc.digitalCurrency, cbdc.centralBank, cbdc.country];
  const out: string[] = [];
  const add = (value?: string) => {
    const s = value?.trim() || '';
    if (s.length >= 4 && !/^digital currency$/i.test(s)) out.push(s);
  };
  for (const value of raw) {
    if (!value) continue;
    const trimmed = value.trim();
    add(trimmed);
    add(trimmed.replace(/^The\s+/i, ''));
    const noParen = trimmed.replace(/\s*\([^)]*\)/g, '').trim();
    add(noParen);
    add(noParen.replace(/^The\s+/i, ''));
    add(trimmed.replace(/-/g, ' '));
    add(trimmed.replace(/\s+\d+(?:\.\d+)?$/, ''));
  }
  return [...new Set(out)];
}

function firstTitleRun(text: string): string | undefined {
  const match = text.match(
    /\b((?:The\s+)?[A-Z][A-Za-z]+(?:\s+(?:of|and|the|de|del|da|des|van)\s+[A-Z][A-Za-z]+|\s+[A-Z][A-Za-z]+){1,6})/
  );
  const phrase = match?.[1]?.trim();
  return phrase && phrase.length >= 8 ? phrase : undefined;
}

const CLAIM_RE =
  /\b(?:19\d{2}|20\d{2}|million|billion|trillion|crore|percent|wallets?|transactions?|pilot|launched|paused|cancelled|issuance|legal tender)\b/i;

function citeBareOverview(
  cbdc: CbdcProfile,
  intro: string[],
  sections: { heading: string; paragraphs: string[] }[],
  name: string
): { intro: string[]; sections: { heading: string; paragraphs: string[] }[] } {
  const url = firstHttpUrl(cbdc.announcementLink) || firstHttpUrl(cbdc.whitepaperLink);
  const unique = [...sourcePhrases(cbdc, name)].sort((a, b) => b.length - a.length);

  const wrapWithSource = (paragraph: string, requireClaim: boolean): string => {
    if (MARKDOWN_LINK.test(paragraph) || !url) return paragraph;
    if (requireClaim && !CLAIM_RE.test(paragraph)) return paragraph;
    for (const phrase of unique) {
      const next = wrapCbdcSourceOnce(paragraph, phrase, url);
      if (next !== paragraph) return next;
    }
    const titleRun = firstTitleRun(paragraph);
    if (titleRun) {
      const next = wrapCbdcSourceOnce(paragraph, titleRun, url);
      if (next !== paragraph) return next;
    }
    return paragraph;
  };

  let citedIntro = intro.map((p) => wrapWithSource(p, true));
  let citedSections = sections.map((section) => ({
    ...section,
    paragraphs: section.paragraphs.map((p) => wrapWithSource(p, true)),
  }));

  if (url && !MARKDOWN_LINK.test(composeOverview(citedIntro, citedSections))) {
    citedIntro = citedIntro.map((p, i) => (i === 0 ? wrapWithSource(p, false) : p));
  }

  return { intro: citedIntro, sections: citedSections };
}

function composeOverview(
  intro: string[],
  sections: { heading: string; paragraphs: string[] }[]
): string {
  const introBlock = intro.join('\n\n');
  const sectionBlock = sections
    .map((s) => `## ${s.heading}\n\n${s.paragraphs.join('\n\n')}`)
    .join('\n\n');
  return [introBlock, sectionBlock].filter(Boolean).join('\n\n').trim();
}

/** Researched intro only. Never pad with clone sentences to hit a word count. */
export function formatCbdcOverviewMarkdown(cbdc: CbdcProfile, _minWords = CBDC_MIN_OVERVIEW_WORDS): string {
  const raw = (cbdc.goals || '').trim();
  const name = deriveCbdcCurrencyName(cbdc);
  let intro = extractIntroOnly(raw);
  const customSections = extractCustomResearchedSections(raw);

  const finish = (paras: string[], sections: { heading: string; paragraphs: string[] }[]) => {
    const readerIntro = paras.filter((p) => !isCbdcInstructionLeakParagraph(p) && !isCbdcGeneratedPadding(p));
    const cited = citeBareOverview(cbdc, readerIntro, sections, name);
    const cleanIntro = cited.intro.filter((p) => !isCbdcInstructionLeakParagraph(p) && !isCbdcGeneratedPadding(p));
    return sanitizeOverviewMarkdown(composeOverview(cleanIntro, cited.sections));
  };

  const introWords = cbdcOverviewWordCount(intro.join(' '));
  const desc = (cbdc.description || '').trim();
  if (
    introWords < 90 &&
    desc &&
    !isCbdcIntroJunk(desc) &&
    !isCbdcStoredParagraphJunk(desc) &&
    !isCbdcTemplateBoilerplate(desc) &&
    !isCbdcGeneratedPadding(desc) &&
    cbdcOverviewWordCount(desc) >= 25
  ) {
    const cleanDesc = sanitizeCbdcProse(desc);
    if (cleanDesc && !intro.some((p) => p.toLowerCase() === cleanDesc.toLowerCase())) {
      intro = [cleanDesc, ...intro];
    }
  }

  return finish(intro, customSections);
}

function sanitizeOverviewMarkdown(markdown: string): string {
  const { introParagraphs, sections } = parseCbdcOverviewBlocks(markdown);
  const intro = introParagraphs.map(sanitizeCbdcProse).filter(Boolean);
  const cleanSections = sections.map((s) => ({
    heading: s.heading,
    paragraphs: s.paragraphs.map(sanitizeCbdcProse).filter(Boolean),
  }));
  const introBlock = intro.join('\n\n');
  const sectionBlock = cleanSections
    .map((s) => `## ${s.heading}\n\n${s.paragraphs.join('\n\n')}`)
    .join('\n\n');
  return [introBlock, sectionBlock].filter(Boolean).join('\n\n').trim();
}

export function stripTemplateSectionsFromGoals(goals: string): string {
  const { introParagraphs } = parseCbdcOverviewBlocks(goals);
  const customSections = extractCustomResearchedSections(goals);
  if (introParagraphs.length > 0 && customSections.length > 0) {
    return [
      introParagraphs.join('\n\n'),
      customSections.map((s) => `## ${s.heading}\n\n${s.paragraphs.join('\n\n')}`).join('\n\n'),
    ].filter(Boolean).join('\n\n');
  }
  if (introParagraphs.length > 0) return introParagraphs.join('\n\n');
  const parts = goals.split(/\n(?=## )/)[0] || '';
  return parts.trim();
}