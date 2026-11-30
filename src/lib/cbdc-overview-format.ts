import type { CbdcProfile } from '@/types';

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

/** Split stored overview into intro paragraphs and optional `##` sections. */
export function parseCbdcOverviewBlocks(markdown: string): {
  introParagraphs: string[];
  sections: { heading: string; paragraphs: string[] }[];
} {
  const introParagraphs: string[] = [];
  const sections: { heading: string; paragraphs: string[] }[] = [];

  let current: { heading: string; paragraphs: string[] } | null = null;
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
        .map((p) => p.trim())
        .filter(Boolean);
      sections.push({ heading, paragraphs });
      current = sections[sections.length - 1];
      void current;
    } else {
      trimmed
        .split(/\n\n+/)
        .map((p) => p.trim())
        .filter(Boolean)
        .forEach((p) => introParagraphs.push(p));
    }
  }

  return { introParagraphs, sections };
}

function retailTargetUsers(type: string): string {
  if (type.toLowerCase() === 'retail') {
    return 'Retail designs typically envision wallet access for households and merchants once national authorities complete pilot phases.';
  }
  return 'Wholesale designs prioritize regulated financial institutions, market infrastructure, and interbank settlement use cases.';
}

function buildFactualSections(cbdc: CbdcProfile, name: string): { heading: string; paragraphs: string[] }[] {
  const out: { heading: string; paragraphs: string[] }[] = [];

  out.push({
    heading: 'Programme status and mandate',
    paragraphs: [
      [
        `${name} is developed under the oversight of ${cbdc.centralBank} in ${cbdc.country}.`,
        `The initiative is tracked as a ${cbdc.type.toLowerCase()} central bank digital currency (CBDC) programme.`,
        `Catalog data lists the current stage as "${cbdc.status}".`,
        cbdc.announcementYear ? `A public announcement or milestone is recorded for ${cbdc.announcementYear}.` : '',
      ]
        .filter(Boolean)
        .join(' '),
      [
        `National rollout decisions, legal tender status, and wallet access rules are determined by ${cbdc.country}'s monetary authority rather than private issuers.`,
        `Stages such as research, proof of concept, pilot, and launch reflect how far this programme has progressed in public disclosures.`,
      ].join(' '),
    ],
  });

  out.push({
    heading: 'Architecture and distribution model',
    paragraphs: [
      [
        `The profile records a ${cbdc.dlt} ledger architecture for this project.`,
        cbdc.technologyName ? `Reported technology: ${cbdc.technologyName}.` : '',
        cbdc.structure ? `Ledger structure: ${cbdc.structure}.` : '',
        cbdc.governanceStructure ? `Governance model: ${cbdc.governanceStructure}.` : '',
      ]
        .filter(Boolean)
        .join(' '),
      retailTargetUsers(cbdc.type),
      `Ledger choices affect settlement finality, auditability, and how commercial banks integrate CBDC balances with existing core banking systems.`,
    ],
  });

  out.push({
    heading: 'Settlement and interoperability',
    paragraphs: [
      cbdc.crossBorderProject
        ? 'This entry is flagged as linked to cross-border or multi-central-bank experimentation, in addition to any domestic settlement objectives described by the issuing authority.'
        : 'The listing emphasises domestic clearing, settlement, and payment infrastructure rather than a dedicated multi-country production rollout at this stage.',
      cbdc.crossBorderProject
        ? 'Cross-border CBDC work often focuses on correspondent banking efficiency, FX settlement risk, and harmonised technical standards between participant central banks.'
        : 'Domestic programmes may still inform regional standards through forums such as the BIS Innovation Hub even when production use is limited to one jurisdiction.',
    ],
  });

  const desc = (cbdc.description || '').trim();
  if (desc && cbdcOverviewWordCount(desc) >= 20) {
    out.push({
      heading: 'Policy background',
      paragraphs: [desc],
    });
  }

  const verified = cbdc.verifiedOn || 'the catalog verification date';
  out.push({
    heading: 'Sources and verification',
    paragraphs: [
      `Primary documentation should be read from the official announcement or publication linked on this page. Profile fields are cross-checked against public CBDC tracker and central-bank sources where available. Metadata for this row was last verified on ${verified}.`,
      `Legal tender status, launch dates, and user availability remain subject to national law and issuer communications. Use the linked source for quotas, pilot participant lists, and technical specifications that may change after this summary was assembled.`,
    ],
  });

  return out;
}

function contextualPaddingParagraphs(cbdc: CbdcProfile, name: string): string[] {
  const pads = [
    `Readers should treat status labels as snapshots from public tracker data; central banks may advance or pause work without updating every third-party index immediately.`,
    `${cbdc.centralBank} publishes binding guidance on monetary policy, supervision, and any future retail or wholesale CBDC access rules for ${cbdc.country}.`,
    `Supervisors typically review how CBDC pilots interact with commercial bank funding, payment system risk, and consumer protection before expanding participation.`,
    `Programmes labelled "${cbdc.status}" may still involve live trials with regulated institutions even when household wallet access is not yet offered.`,
    `${name} should be distinguished from privately issued stablecoins or tokenised deposits; only the central bank can issue sovereign digital central bank money.`,
    `Technology vendors and financial institutions named in official releases participate in pilots; the catalog does not list every participant unless stated in linked sources.`,
  ];
  if (cbdc.whitepaperLink) {
    pads.push(
      `A linked whitepaper or technical report may describe transaction flows, privacy models, and offline payment options that are not repeated in full on this directory page.`
    );
  }
  if (cbdc.announcementYear) {
    pads.push(
      `Announcements from ${cbdc.announcementYear} anchor the timeline shown here; later speeches, pilots, or legislation may supersede earlier scope statements.`
    );
  }
  return pads;
}

/** Ensure stored copy reaches minimum word count with `##` sections (factual catalog fields only). */
export function formatCbdcOverviewMarkdown(cbdc: CbdcProfile, minWords = CBDC_MIN_OVERVIEW_WORDS): string {
  const raw = (cbdc.goals || '').trim();
  const parsed = parseCbdcOverviewBlocks(raw);
  const name = deriveCbdcCurrencyName(cbdc);

  const intro =
    parsed.introParagraphs.length > 0
      ? parsed.introParagraphs
      : raw && !raw.startsWith('##')
        ? raw.split(/\n\n+/).map((p) => p.trim()).filter(Boolean)
        : [];

  const factualSections = buildFactualSections(cbdc, name);
  let sections =
    parsed.sections.length > 0 ? [...parsed.sections] : factualSections;

  const factualByHeading = new Map(factualSections.map((s) => [s.heading.toLowerCase(), s]));
  for (const section of sections) {
    const extra = factualByHeading.get(section.heading.toLowerCase());
    if (!extra) continue;
    for (const p of extra.paragraphs) {
      if (!section.paragraphs.includes(p)) section.paragraphs.push(p);
    }
  }
  const existingHeadings = new Set(sections.map((s) => s.heading.toLowerCase()));
  for (const section of factualSections) {
    if (!existingHeadings.has(section.heading.toLowerCase())) {
      sections.push(section);
      existingHeadings.add(section.heading.toLowerCase());
    }
  }

  const compose = (): string => {
    const introBlock = intro.join('\n\n');
    const sectionBlock = sections
      .map((s) => `## ${s.heading}\n\n${s.paragraphs.join('\n\n')}`)
      .join('\n\n');
    return [introBlock, sectionBlock].filter(Boolean).join('\n\n').trim();
  };

  let markdown = compose();
  if (cbdcOverviewWordCount(stripCbdcOverviewMarkdown(markdown)) >= minWords) {
    return markdown;
  }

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

  return markdown;
}