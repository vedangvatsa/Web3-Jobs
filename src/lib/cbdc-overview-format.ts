import type { CbdcProfile } from '@/types';
import { isCbdcIntroJunk, sanitizeCbdcProse } from '@/lib/cbdc-prose-sanitize';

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

export const CBDC_MIN_OVERVIEW_WORDS = 250;

export function stripCbdcOverviewMarkdown(markdown: string): string {
  return markdown
    .replace(/^##\s+.+$/gm, '')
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

function retailTargetUsers(type: string): string {
  if (type.toLowerCase() === 'retail') {
    return 'Retail CBDC work often targets household wallets and merchant acceptance after pilots finish.';
  }
  return 'Wholesale CBDC work centres on banks, payment rails, and interbank settlement.';
}

function buildFactualSections(cbdc: CbdcProfile, name: string): { heading: string; paragraphs: string[] }[] {
  const out: { heading: string; paragraphs: string[] }[] = [];
  const typeLabel = cbdc.type?.trim().toLowerCase() || 'digital';
  const yearBit = cbdc.announcementYear
    ? ` A public milestone on file is ${cbdc.announcementYear}.`
    : '';

  out.push({
    heading: 'Programme status and mandate',
    paragraphs: [
      sanitizeCbdcProse(
        [
          `${name} is led by ${cbdc.centralBank} in ${cbdc.country}.`,
          `It is a ${typeLabel} CBDC project.`,
          `The tracker shows status ${cbdc.status}.${yearBit}`,
        ].join(' ')
      ),
      sanitizeCbdcProse(
        `${cbdc.country}'s central bank sets legal tender rules and wallet access. Work moves through research, pilots, and launch at different speeds in each country.`
      ),
    ],
  });

  const archBits = [
    `The listing shows a ${cbdc.dlt} ledger setup.`,
    cbdc.technologyName ? `Named stack is ${cbdc.technologyName}.` : '',
    cbdc.structure ? `Structure on file is ${cbdc.structure}.` : '',
    cbdc.governanceStructure ? `Governance on file is ${cbdc.governanceStructure}.` : '',
  ]
    .filter(Boolean)
    .join(' ');

  out.push({
    heading: 'Architecture and distribution model',
    paragraphs: [
      sanitizeCbdcProse(archBits),
      sanitizeCbdcProse(retailTargetUsers(cbdc.type)),
      sanitizeCbdcProse(
        'Ledger choice affects settlement speed, audits, and how banks tie CBDC balances to core systems.'
      ),
    ],
  });

  out.push({
    heading: 'Settlement and interoperability',
    paragraphs: [
      sanitizeCbdcProse(
        cbdc.crossBorderProject
          ? 'This listing covers cross-border or multi-central-bank work as well as domestic goals from the issuer.'
          : 'This listing focuses on domestic clearing and payments rather than a multi-country production rollout.'
      ),
      sanitizeCbdcProse(
        cbdc.crossBorderProject
          ? 'Cross-border pilots often test FX settlement, correspondent banking, and shared technical rules.'
          : 'Domestic projects still feed regional talks at groups such as the BIS Innovation Hub.'
      ),
    ],
  });

  const desc = (cbdc.description || '').trim();
  if (desc && cbdcOverviewWordCount(desc) >= 20 && !isCbdcIntroJunk(desc)) {
    out.push({
      heading: 'Policy background',
      paragraphs: [sanitizeCbdcProse(desc)],
    });
  }

  const verified = cbdc.verifiedOn || 'the listed date';
  out.push({
    heading: 'Sources and verification',
    paragraphs: [
      sanitizeCbdcProse(
        `Use the linked announcement for binding details. Fields here come from the public CBDC tracker and issuer pages. Last verified ${verified}.`
      ),
      sanitizeCbdcProse(
        'Launch timing and wallet access follow national law. The link holds participant lists and specs that can change.'
      ),
    ],
  });

  return out;
}

function contextualPaddingParagraphs(cbdc: CbdcProfile, name: string): string[] {
  const pads = [
    `Status labels are a snapshot from public data. Central banks can advance or pause work without updating every index the same week.`,
    `${cbdc.centralBank} sets monetary policy, supervision, and any future CBDC access rules for ${cbdc.country}.`,
    `Supervisors review how CBDC pilots affect bank funding, payment risk, and consumer rules before widening access.`,
    `A ${cbdc.status} label can still mean live bank trials even when retail wallets are not open yet.`,
    `${name} is central-bank money, not a private stablecoin or tokenised bank deposit.`,
    `Banks and tech partners in official releases join pilots. This page does not list every participant unless the source does.`,
  ];
  if (cbdc.whitepaperLink) {
    pads.push(
      'A linked whitepaper or technical note may cover privacy, offline pay, and transaction flows not repeated here.'
    );
  }
  if (cbdc.announcementYear) {
    pads.push(
      `The ${cbdc.announcementYear} milestone anchors the timeline here. Later speeches, pilots, or laws can narrow or widen the scope.`
    );
  }
  return pads.map(sanitizeCbdcProse);
}

function extractIntroOnly(raw: string): string[] {
  const beforeSection = raw.split(/\n(?=## )/)[0] || '';
  return beforeSection
    .split(/\n\n+/)
    .map((p) => sanitizeCbdcProse(p.trim()))
    .filter((p) => p.length >= 40 && !isCbdcIntroJunk(p));
}

/** Ensure stored copy reaches minimum word count with section headings (factual catalog fields only). */
export function formatCbdcOverviewMarkdown(cbdc: CbdcProfile, minWords = CBDC_MIN_OVERVIEW_WORDS): string {
  const raw = (cbdc.goals || '').trim();
  const name = deriveCbdcCurrencyName(cbdc);
  const intro = extractIntroOnly(raw);

  let sections = buildFactualSections(cbdc, name);

  const compose = (): string => {
    const introBlock = intro.join('\n\n');
    const sectionBlock = sections
      .map((s) => `## ${s.heading}\n\n${s.paragraphs.join('\n\n')}`)
      .join('\n\n');
    return [introBlock, sectionBlock].filter(Boolean).join('\n\n').trim();
  };

  let markdown = compose();

  const pads = contextualPaddingParagraphs(cbdc, name);
  let padIdx = 0;
  while (
    cbdcOverviewWordCount(stripCbdcOverviewMarkdown(markdown)) < minWords &&
    padIdx < pads.length &&
    sections.length > 0
  ) {
    const target = sections[padIdx % sections.length];
    const paragraph = pads[padIdx];
    if (!target.paragraphs.includes(paragraph)) {
      target.paragraphs.push(paragraph);
    }
    padIdx++;
    markdown = compose();
  }

  return sanitizeOverviewMarkdown(markdown);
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
  if (introParagraphs.length > 0) return introParagraphs.join('\n\n');
  const parts = goals.split(/\n(?=## )/)[0] || '';
  return parts.trim();
}