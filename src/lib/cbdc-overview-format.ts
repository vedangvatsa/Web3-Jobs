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

/** Hard floor — test and deploy must never ship below this. */
export const CBDC_HARD_MIN_WORDS = 200;

/** Target word count when expanding catalog overviews. */
export const CBDC_MIN_OVERVIEW_WORDS = 250;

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
    /Commercial banks may need new reconciliation processes so customer balances/i.test(t)
  );
}

function describeLedgerType(dlt: string): string {
  const key = dlt.trim().toLowerCase();
  if (key === 'traditional' || key === 'non-dlt' || key === 'conventional') {
    return 'Architecture relies on a conventional central-bank ledger stack rather than an open public blockchain, keeping core issuance and ledger reconciliation under central-bank operational control.';
  }
  if (key === 'dlt' || key.includes('distributed')) {
    return 'Distributed-ledger technology underpins the core settlement environment, allowing permissioned financial institutions to synchronise balances and test programmable settlement logic.';
  }
  return `The settlement design classifies the underlying ledger approach as ${dlt}.`;
}

function describeDistribution(type: string, name: string, centralBank: string): string {
  const key = type.trim().toLowerCase();
  if (key.includes('retail') && key.includes('wholesale')) {
    return `Because ${name} spans both retail wallets and wholesale interbank rails, ${centralBank} separates end-user wallet policies from institutional reserve settlement rules across the two tiers.`;
  }
  if (key === 'retail') {
    return `For retail usage, distribution follows a two-tier model where commercial banks and licensed payment service providers onboard households and merchants while ${centralBank} remains the sovereign issuer.`;
  }
  return `At the wholesale tier, access is restricted to supervised commercial banks, clearing houses, and institutional participants settling high-value obligations in central-bank money with ${centralBank}.`;
}

function buildFactualSections(
  cbdc: CbdcProfile,
  name: string,
  opts: { skipDescription?: boolean } = {}
): { heading: string; paragraphs: string[] }[] {
  const out: { heading: string; paragraphs: string[] }[] = [];
  const typeLabel = (cbdc.type?.trim() || 'digital').toLowerCase();
  const status = (cbdc.status?.trim() || 'in development').toLowerCase();
  const typeKey = typeLabel.toLowerCase();
  const statusKey = status.toLowerCase();

  // Section 1: Architecture and settlement model (cohesive multi-sentence paragraphs)
  const archPara1Parts: string[] = [
    `${centralBankSubject(cbdc.centralBank)} oversees ${name} as a ${typeLabel} central-bank digital currency initiative for ${cbdc.country}, currently classified in the ${status} stage.`,
    describeLedgerType(cbdc.dlt),
  ];
  if (cbdc.technologyName?.trim()) {
    archPara1Parts.push(`Technical documentation identifies ${cbdc.technologyName.trim()} within the underlying platform stack.`);
  }
  if (cbdc.structure?.trim()) {
    archPara1Parts.push(`Balances are structured under a ${cbdc.structure.trim().toLowerCase()} framework designed for predictable finality and auditability.`);
  }

  const archPara2Parts: string[] = [
    describeDistribution(cbdc.type, name, cbdc.centralBank),
  ];
  if (cbdc.governanceStructure?.trim()) {
    archPara2Parts.push(`Operational governance follows a ${cbdc.governanceStructure.trim().toLowerCase()} model between the central bank and supervised intermediaries.`);
  }
  if (cbdc.crossBorderProject) {
    archPara2Parts.push(`Alongside domestic settlement objectives, ${name} incorporates cross-border or multi-central-bank interoperability trials to reduce correspondent banking delays.`);
  } else if (cbdc.announcementYear) {
    archPara2Parts.push(`Public central-bank engagement and milestone documentation on the programme date back at least to ${cbdc.announcementYear}.`);
  }
  if (cbdc.whitepaperLink) {
    archPara2Parts.push(`Dedicated technical concept papers outline settlement workflows, intermediary responsibilities, and security controls.`);
  }

  out.push({
    heading: 'Architecture and settlement model',
    paragraphs: [
      sanitizeCbdcProse(archPara1Parts.join(' ')),
      sanitizeCbdcProse(archPara2Parts.join(' ')),
    ].filter(Boolean),
  });

  // Section 2: Policy and adoption context (if description adds meaningful detail)
  const desc = (cbdc.description || '').trim();
  if (
    !opts.skipDescription &&
    desc &&
    cbdcOverviewWordCount(desc) >= 20 &&
    !isCbdcIntroJunk(desc) &&
    !isCbdcStoredParagraphJunk(desc) &&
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
      heading: 'Policy and adoption context',
      paragraphs: merged,
    });
  }

  // Section 3: Payments, privacy and financial stability
  const stabPara1Parts: string[] = [];
  if (typeKey.includes('retail')) {
    stabPara1Parts.push(
      `In retail deployment models, consumers and merchants access ${name} through regulated mobile wallets or banking interfaces rather than holding unhosted balances directly on a public ledger.`,
      `Central banks in these pilots balance tiered privacy protections for small everyday payments against anti-money-laundering verification, transaction caps, and offline payment resilience.`,
      `Wider retail uptake depends on seamless merchant QR or point-of-sale compatibility alongside established cards, fast payment switches, and mobile money rails in ${cbdc.country}.`
    );
  } else {
    stabPara1Parts.push(
      `Participating financial institutions settle wholesale ${name} obligations directly against central-bank reserve liabilities, aligning programmable asset transfers with real-time gross settlement standards.`,
      `Trials commonly test atomic delivery-versus-payment for tokenised bonds and securities alongside payment-versus-payment foreign exchange workflows so counterparties avoid Herstatt settlement risk.`,
      `Interoperability with existing RTGS messaging and commercial-bank core ledgers remains a primary engineering requirement before live production scaling.`
    );
  }

  const stabPara2Parts: string[] = [];
  if (statusKey === 'launched' || statusKey === 'pilot') {
    stabPara2Parts.push(
      `At the ${statusKey} stage, supervised intermediaries test real operational playbooks, liquidity recycling, wallet recovery procedures, and cybersecurity incident response under central-bank supervision.`
    );
  } else if (statusKey === 'research' || statusKey === 'proof of concept') {
    stabPara2Parts.push(
      `While in the ${statusKey} phase, legal teams and payment engineers focus on statutory mandates, deposit substitution safeguards, and controlled sandbox benchmarking prior to any broader issuance decision.`
    );
  } else if (statusKey === 'paused' || statusKey === 'cancelled') {
    stabPara2Parts.push(
      `A ${statusKey} status indicates that authorities have deferred or discontinued active rollout plans, though technical findings still inform domestic instant-payment upgrades and regulatory policy.`
    );
  }

  if (cbdc.crossBorderProject) {
    stabPara2Parts.push(
      `Cross-border settlement across ${cbdc.country} requires harmonised KYC rules, shared messaging standards, and liquidity management agreements across participating central banks.`
    );
  }
  stabPara2Parts.push(
    `Legally and economically, ${name} represents a direct digital liability of ${cbdc.centralBank}, making it distinct from commercial-bank deposits, private e-money, and fiat-backed stablecoins.`
  );

  out.push({
    heading: 'Payments, privacy and financial stability',
    paragraphs: [
      sanitizeCbdcProse(stabPara1Parts.join(' ')),
      sanitizeCbdcProse(stabPara2Parts.join(' ')),
    ].filter(Boolean),
  });

  return out;
}

function centralBankSubject(bank: string): string {
  const b = (bank || 'The central bank').trim();
  if (/^(?:the|a|an)\b/i.test(b)) return b;
  if (/^(?:RBI|ECB|MAS|HKMA|SNB|RBA|BoE|BoC|BOK|PBoC|BCRA|BCRP|NBR|BNM|BOT|CBUAE|SAMA|MNB|CNB|RBNZ)$/i.test(b)) {
    return b;
  }
  return `The ${b}`;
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

const CBDC_TEMPLATE_HEADINGS = new Set([
  'architecture and settlement model',
  'policy and adoption context',
  'payments, privacy and financial stability',
  'programme status and mandate',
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

/** Ensure stored copy reaches minimum word count with section headings (factual catalog fields only). */
export function formatCbdcOverviewMarkdown(cbdc: CbdcProfile, minWords = CBDC_MIN_OVERVIEW_WORDS): string {
  const raw = (cbdc.goals || '').trim();
  const name = deriveCbdcCurrencyName(cbdc);
  let intro = extractIntroOnly(raw);
  const customSections = extractCustomResearchedSections(raw);
  if (intro.length > 0 && customSections.length > 0) {
    const customDoc = [
      intro.join('\n\n'),
      customSections.map((s) => `## ${s.heading}\n\n${s.paragraphs.join('\n\n')}`).join('\n\n'),
    ].filter(Boolean).join('\n\n');
    if (cbdcOverviewWordCount(stripCbdcOverviewMarkdown(customDoc)) >= minWords) {
      return sanitizeOverviewMarkdown(customDoc);
    }
  }

  const introWords = cbdcOverviewWordCount(intro.join(' '));
  const desc = (cbdc.description || '').trim();
  let usedDescInIntro = false;
  if (
    introWords < 90 &&
    desc &&
    !isCbdcIntroJunk(desc) &&
    !isCbdcStoredParagraphJunk(desc) &&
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
  if (
    words < minWords &&
    desc &&
    !isCbdcIntroJunk(desc) &&
    !isCbdcStoredParagraphJunk(desc) &&
    !isCbdcTemplateBoilerplate(desc)
  ) {
    const cleanDesc = sanitizeCbdcProse(desc);
    let policy = sections.find((s) => s.heading === 'Policy and adoption context');
    if (!policy) {
      policy = { heading: 'Policy and adoption context', paragraphs: [] };
      sections.push(policy);
    }
    if (!policy.paragraphs.includes(cleanDesc)) {
      policy.paragraphs.push(cleanDesc);
    }
    words = cbdcOverviewWordCount(stripCbdcOverviewMarkdown(compose()));
  }

  const extras = [
    sanitizeCbdcProse(
      `${centralBankSubject(cbdc.centralBank)} would set issuance limits, intermediary onboarding, and settlement-finality rules for ${name} against existing clearing networks in ${cbdc.country}. Supervisors typically review cyber resilience, operating hours, and anti-money-laundering controls before any wider deployment.`
    ),
    sanitizeCbdcProse(
      `If ${name} moves beyond the ${(cbdc.status || 'research').toLowerCase()} stage, participating banks and payment firms would need to reconcile ledger movements with core accounting and statutory reserve reporting. Design choices on wallet privacy, programmable settlement, and balance caps remain the main policy trade-offs for ${cbdc.country}.`
    ),
  ].filter((p) => !isCbdcTemplateBoilerplate(p));

  const introWordCount = cbdcOverviewWordCount(intro.join(' '));
  let extraIdx = 0;
  while (
    introWordCount < 120 &&
    cbdcOverviewWordCount(stripCbdcOverviewMarkdown(compose())) < minWords &&
    extraIdx < extras.length
  ) {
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