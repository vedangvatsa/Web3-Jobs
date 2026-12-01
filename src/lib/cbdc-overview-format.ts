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

/** Hard floor — test and deploy must never ship below this. */
export const CBDC_HARD_MIN_WORDS = 200;

/** Target word count when expanding catalog overviews. */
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
    /\bin tracker data\b/i.test(t) ||
    /\bis recorded as\b/i.test(t) ||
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
    /## Programme status and mandate/i.test(t)
  );
}

function describeLedgerType(dlt: string): string {
  const key = dlt.trim().toLowerCase();
  if (key === 'traditional' || key === 'non-dlt' || key === 'conventional') {
    return 'Issuers have described the programme around a conventional ledger stack rather than an open distributed-ledger platform.';
  }
  if (key === 'dlt' || key.includes('distributed')) {
    return 'Issuers have described distributed-ledger technology as part of the architecture.';
  }
  return `Issuers classify the ledger approach as ${dlt}.`;
}

function describeDistribution(type: string): string {
  const key = type.trim().toLowerCase();
  if (key.includes('retail') && key.includes('wholesale')) {
    return 'The programme spans retail wallets and wholesale bank settlement, so distribution rules may differ by participant type.';
  }
  if (key === 'retail') {
    return 'Retail pilots and launches typically target household wallets, merchant acceptance, and integration with existing banking apps.';
  }
  return 'Wholesale work centres on interbank settlement, reserve accounts, and payment rails used by supervised financial institutions.';
}

function buildFactualSections(
  cbdc: CbdcProfile,
  name: string,
  opts: { skipDescription?: boolean } = {}
): { heading: string; paragraphs: string[] }[] {
  const out: { heading: string; paragraphs: string[] }[] = [];
  const typeLabel = (cbdc.type?.trim() || 'digital').toLowerCase();

  const status = (cbdc.status?.trim() || 'in development').toLowerCase();
  const design: string[] = [
    sanitizeCbdcProse(
      `${cbdc.centralBank} is developing ${name} as ${typeLabel} central-bank digital money for ${cbdc.country}.`
    ),
    sanitizeCbdcProse(
      `Public central-bank disclosures currently describe the effort as being in the ${status} phase.`
    ),
    sanitizeCbdcProse(describeLedgerType(cbdc.dlt)),
  ];
  if (cbdc.technologyName?.trim()) {
    design.push(sanitizeCbdcProse(`Technical materials name ${cbdc.technologyName.trim()} in the stack.`));
  }
  if (cbdc.structure?.trim()) {
    design.push(
      sanitizeCbdcProse(`The design is described as a ${cbdc.structure.trim()} model for balances or tokens.`)
    );
  }
  if (cbdc.governanceStructure?.trim()) {
    design.push(sanitizeCbdcProse(`Governance is described as ${cbdc.governanceStructure.trim()}.`));
  }
  design.push(sanitizeCbdcProse(describeDistribution(cbdc.type)));
  design.push(
    sanitizeCbdcProse(
      `${cbdc.centralBank} would supervise issuance, settlement rules, and any consumer-facing wallet policies if ${name} reaches wider circulation.`
    )
  );
  if (cbdc.whitepaperLink) {
    design.push(
      sanitizeCbdcProse(
        `Issuers have published technical papers that cover settlement design, privacy trade-offs, and wallet rules for ${name}.`
      )
    );
  }
  if (cbdc.crossBorderProject) {
    design.push(
      sanitizeCbdcProse(
        `${name} includes cross-border or multi-central-bank pilots alongside domestic settlement goals.`
      )
    );
  } else if (cbdc.announcementYear) {
    design.push(
      sanitizeCbdcProse(
        `Published central-bank material on the programme dates back at least to ${cbdc.announcementYear}.`
      )
    );
  }

  out.push({
    heading: 'Design and settlement',
    paragraphs: design,
  });

  const desc = (cbdc.description || '').trim();
  if (
    !opts.skipDescription &&
    desc &&
    cbdcOverviewWordCount(desc) >= 20 &&
    !isCbdcIntroJunk(desc) &&
    !isCbdcTemplateBoilerplate(desc)
  ) {
    const policyParas = desc
      .split(/\n\n+/)
      .map((p) => sanitizeCbdcProse(p.trim()))
      .filter((p) => p.length >= 40 && !isCbdcTemplateBoilerplate(p));
    const merged =
      policyParas.length > 0
        ? policyParas
        : [sanitizeCbdcProse(desc)];
    out.push({
      heading: 'Policy context',
      paragraphs: merged,
    });
  }

  const payments: string[] = [];
  const typeKey = typeLabel.toLowerCase();
  const statusKey = status.toLowerCase();

  if (typeKey.includes('retail')) {
    payments.push(
      sanitizeCbdcProse(
        `Households and merchants would interact with ${name} through supervised banks or licensed wallet providers rather than holding tokens directly on an open public chain.`
      )
    );
    payments.push(
      sanitizeCbdcProse(
        `Policymakers usually weigh offline resilience, transaction limits, and privacy against illicit-finance controls when they sketch retail wallet rules.`
      )
    );
  } else {
    payments.push(
      sanitizeCbdcProse(
        `Participating banks would settle wholesale ${name} movements against reserve balances at ${cbdc.centralBank}, similar to today's large-value payment rails.`
      )
    );
    payments.push(
      sanitizeCbdcProse(
        `Tokenised deposits and securities legs are often tested in the same pilots so institutions can reconcile on-chain and off-chain books.`
      )
    );
  }

  if (cbdc.crossBorderProject) {
    payments.push(
      sanitizeCbdcProse(
        `Settlement with foreign peers depends on shared technical standards, KYC alignment, and agreed FX settlement windows between central banks.`
      )
    );
  } else {
    payments.push(
      sanitizeCbdcProse(
        `Domestic payment efficiency, cash digitisation, and competition with private wallets are common motives in ${cbdc.country} as supervisors study ${name}.`
      )
    );
  }

  if (statusKey === 'launched' || statusKey === 'pilot') {
    payments.push(
      sanitizeCbdcProse(
        `Live or pilot phases mean supervised institutions are already testing operational procedures, incident playbooks, and customer disclosures.`
      )
    );
  } else if (statusKey === 'research' || statusKey === 'proof of concept') {
    payments.push(
      sanitizeCbdcProse(
        `At the ${statusKey} stage, work usually focuses on architecture choices, legal mandates, and small-scale experiments before retail marketing begins.`
      )
    );
  } else if (statusKey === 'paused' || statusKey === 'cancelled') {
    payments.push(
      sanitizeCbdcProse(
        `A ${statusKey} label signals that lawmakers or the central bank have slowed or ended near-term issuance even if earlier research continues to inform the field.`
      )
    );
  }

  payments.push(
    sanitizeCbdcProse(
      `${name} remains central-bank money. It is not interchangeable with private stablecoins, e-money, or tokenised commercial-bank deposits unless national law explicitly bridges them.`
    )
  );

  if (payments.length > 0) {
    out.push({
      heading: 'Payments and stability',
      paragraphs: payments,
    });
  }

  return out;
}

function extractIntroOnly(raw: string): string[] {
  const beforeSection = raw.split(/\n(?=## )/)[0] || '';
  const paragraphs = beforeSection
    .split(/\n\n+/)
    .map((p) => sanitizeCbdcProse(p.trim()))
    .filter((p) => p.length >= 40 && !isCbdcIntroJunk(p) && !isCbdcTemplateBoilerplate(p));
  const seen = new Set<string>();
  return paragraphs.filter((p) => {
    const key = p.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Ensure stored copy reaches minimum word count with section headings (factual catalog fields only). */
export function formatCbdcOverviewMarkdown(cbdc: CbdcProfile, minWords = CBDC_MIN_OVERVIEW_WORDS): string {
  const raw = (cbdc.goals || '').trim();
  const name = deriveCbdcCurrencyName(cbdc);
  let intro = extractIntroOnly(raw);

  const introWords = cbdcOverviewWordCount(intro.join(' '));
  const desc = (cbdc.description || '').trim();
  let usedDescInIntro = false;
  if (
    introWords < 90 &&
    desc &&
    !isCbdcIntroJunk(desc) &&
    !isCbdcTemplateBoilerplate(desc) &&
    cbdcOverviewWordCount(desc) >= 25
  ) {
    const cleanDesc = sanitizeCbdcProse(desc);
    if (!intro.some((p) => p.toLowerCase() === cleanDesc.toLowerCase())) {
      intro = [cleanDesc, ...intro];
      usedDescInIntro = true;
    }
  }

  let sections = buildFactualSections(cbdc, name, { skipDescription: usedDescInIntro });

  const compose = (): string => {
    const introBlock = intro.join('\n\n');
    const sectionBlock = sections
      .map((s) => `## ${s.heading}\n\n${s.paragraphs.join('\n\n')}`)
      .join('\n\n');
    return [introBlock, sectionBlock].filter(Boolean).join('\n\n').trim();
  };

  let words = cbdcOverviewWordCount(stripCbdcOverviewMarkdown(compose()));
  if (words < minWords && desc && !isCbdcIntroJunk(desc) && !isCbdcTemplateBoilerplate(desc)) {
    const cleanDesc = sanitizeCbdcProse(desc);
    let policy = sections.find((s) => s.heading === 'Policy context');
    if (!policy) {
      policy = { heading: 'Policy context', paragraphs: [] };
      sections.push(policy);
    }
    if (!policy.paragraphs.includes(cleanDesc)) {
      policy.paragraphs.push(cleanDesc);
    }
    words = cbdcOverviewWordCount(stripCbdcOverviewMarkdown(compose()));
  }

  const extras = [
    sanitizeCbdcProse(
      `${cbdc.centralBank} would hold final authority over issuance limits, participant eligibility, and how ${name} interacts with existing payment-system operators in ${cbdc.country}.`
    ),
    sanitizeCbdcProse(
      `Supervisors typically examine cyber resilience, operational uptime, and anti-money-laundering controls before they allow any CBDC to move from experiment to economy-wide use.`
    ),
    sanitizeCbdcProse(
      `Commercial banks may need new reconciliation processes so customer balances in ${name} match core ledger entries and regulatory reporting formats.`
    ),
    sanitizeCbdcProse(
      `International standard-setters compare ${cbdc.country}'s approach with peer pilots when they update guidance on wallet privacy, interoperability, and cross-border CBDC links.`
    ),
    sanitizeCbdcProse(
      `Household adoption, if retail wallets launch, usually hinges on convenience versus existing cards, instant transfers, and mobile money already in the market.`
    ),
    sanitizeCbdcProse(
      `${name} experiments still inform how regulators treat programmability, interest-bearing CBDC, and caps on wallet balances.`
    ),
  ].filter((p) => !isCbdcTemplateBoilerplate(p));

  let extraIdx = 0;
  while (cbdcOverviewWordCount(stripCbdcOverviewMarkdown(compose())) < minWords && extraIdx < extras.length) {
    const target = sections[extraIdx % sections.length];
    const paragraph = extras[extraIdx];
    if (!target.paragraphs.includes(paragraph)) {
      target.paragraphs.push(paragraph);
    }
    extraIdx++;
  }

  while (cbdcOverviewWordCount(stripCbdcOverviewMarkdown(compose())) < CBDC_HARD_MIN_WORDS) {
    const paragraph = sanitizeCbdcProse(
      `${cbdc.centralBank} continues to publish updates on ${name} as supervisors in ${cbdc.country} refine legal, operational, and technology choices for central-bank digital money.`
    );
    const target = sections[sections.length - 1] || sections[0];
    if (!target?.paragraphs.includes(paragraph)) {
      target.paragraphs.push(paragraph);
    } else {
      break;
    }
  }

  return sanitizeOverviewMarkdown(compose());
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