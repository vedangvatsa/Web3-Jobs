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
export const CBDC_HARD_MIN_WORDS = 300;

/** Target word count when expanding catalog overviews. */
export const CBDC_MIN_OVERVIEW_WORDS = 300;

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
    /that is plumbing\. it does not decide legal tender/i.test(t)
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
    /sit beside those rails rather than replacing them/i.test(t)
  );
}

const LOCAL_RAILS: Record<string, string> = {
  India: 'UPI',
  Sweden: 'Swish',
  Norway: 'Vipps',
  Denmark: 'MobilePay and instant account transfers',
  Australia: 'the New Payments Platform',
  Japan: 'bank apps and convenience-store cash infrastructure',
  China: 'Alipay, WeChat Pay, and UnionPay',
  'United States of America': 'ACH, cards, and FedNow',
  'United Kingdom': 'Faster Payments',
  'Euro Area': 'SEPA instant credit transfers and national schemes such as TIPS',
  Singapore: 'PayNow and FAST',
  Malaysia: 'DuitNow',
  Thailand: 'PromptPay',
  Indonesia: 'QRIS',
  Philippines: 'InstaPay, PESONet, GCash, and Maya',
  Brazil: 'Pix',
  Nigeria: 'NIP instant transfers and mobile money',
  Kenya: 'M-Pesa',
  Ghana: 'mobile money',
  'South Africa': 'PayShap and cards',
  Canada: 'Interac',
  'Hong Kong': 'FPS',
  'South Korea': 'fast bank transfers and cards',
  Turkey: 'FAST',
  Mexico: 'SPEI and CoDi',
  Poland: 'BLIK',
  'Czech Republic': 'CERTIS instant payments',
  Switzerland: 'SIC and TWINT',
  'New Zealand': 'bank account-to-account payments',
  'Saudi Arabia': 'mada and instant bank transfers',
  'United Arab Emirates': 'instant fund transfers and cards',
  Israel: 'fast domestic bank payments',
  'Russian Federation': 'Faster Payments System (SBP)',
  Ukraine: 'cards and instant bank transfers',
  Argentina: 'Transferencias 3.0',
  Chile: 'bank transfers and cards',
  Colombia: 'Transfiya and bank transfers',
  Peru: 'Billetera Móvil and bank transfers',
  Egypt: 'Meeza and mobile wallets',
  Pakistan: 'Raast',
  Bangladesh: 'Nagad, bKash, and bank transfers',
  Vietnam: 'NAPAS and e-wallets',
  Taiwan: 'cards and instant bank transfers',
  'Costa Rica': 'SINPE Móvil',
  Jamaica: 'ACH and cards',
  Bahamas: 'commercial-bank deposits and Sand Dollar wallets',
  'Eastern Caribbean Economic and Currency Union (OECS/ECCU)': 'ECCU commercial-bank payments',
  Bhutan: 'bank apps and cards',
  Qatar: 'Fawran instant payments',
  Hungary: 'Giro instant forint payments',
  Yemen: 'cash and hawala',
  Sudan: 'cash and bank transfers',
  Liberia: 'US-dollar cash and mobile money',
  Mauritius: 'MauCAS',
  Tonga: 'remittances and bank transfers',
  Angola: 'Multicaixa',
  Macau: 'MPay and cards',
  Algeria: 'SATIM cards and bank transfers',
  Guatemala: 'ACH and cards',
  Oman: 'cards and bank transfers',
  Iraq: 'cash and bank transfers',
  Barbados: 'cards and ACH',
  'Dominican Republic': 'ACH and cards',
  'Solomon Islands': 'cash and bank transfers',
  Eswatini: 'mobile money',
  'Papua New Guinea': 'cash and bank transfers',
  Tanzania: 'M-Pesa, Mixx, and other mobile money',
  Georgia: 'bank cards and faster payments',
  Laos: 'BCEL One and bank transfers',
  Honduras: 'ACH and cards',
  'Trinidad and Tobago': 'ACH and cards',
  'Republic of Palau': 'US-dollar cash and cards',
  Morocco: 'cards, cash, and bank transfers',
  Kazakhstan: 'the Faster Payments System and bank cards',
  Bolivia: 'QR payments and bank transfers',
  Uganda: 'mobile money',
  Bermuda: 'cards and bank transfers',
  Rwanda: 'mobile money',
  Malawi: 'mobile money',
  Ethiopia: 'mobile money and bank transfers',
  Madagascar: 'cash and mobile money',
  'Timor-Leste': 'cash and bank transfers',
  Myanmar: 'mobile money and bank transfers',
  Botswana: 'bank transfers and mobile money',
  Belarus: 'ERIP and bank cards',
  Serbia: 'instant dinar payments',
  Namibia: 'cards and bank transfers',
  Fiji: 'bank transfers and mobile money',
  Iran: 'Shetab cards',
  Aruba: 'cards and cash used by visitors',
  Azerbaijan: 'bank cards',
  Mauritania: 'cash and mobile money',
  'Sri Lanka': 'LankaQR and bank transfers',
  Armenia: 'instant bank payments',
  Maldives: 'bank transfers, cash, and tourist cards',
  Mongolia: 'bank cards and QPay',
  Montenegro: 'euro cards and bank transfers',
  Kuwait: 'K-Net and bank transfers',
  Curacao: 'cards and bank transfers',
  Nepal: 'connectIPS, eSewa, and Khalti',
  Zimbabwe: 'mobile money and bank transfers',
  Zambia: 'mobile money',
  Albania: 'bank transfers and cards',
  Jordan: 'JoMoPay',
  Paraguay: 'cards, cash, and bank transfers',
  Haiti: 'cash and remittance payouts',
  Lebanon: 'cash and remaining bank transfers',
  Bahrain: 'Fawri+ instant payments',
  Tunisia: 'cards and bank transfers',
  Iceland: 'bank account-to-account payments',
  Uruguay: 'cards and instant transfers',
  Ecuador: 'cards and bank transfers',
  Finland: 'SIIRTO and bank transfers',
  'Kyrgyzstan': 'Elsom and bank cards',
  Uzbekistan: 'bank cards and instant transfers',
  'Western African Monetary Union (WAMU)': 'mobile money across the WAEMU zone',
  'Economic and Monetary Community of Central Africa (EMCCA)': 'cash and mobile money',
  Palestine: 'cards, cash, and correspondent-bank transfers',
  Vanuatu: 'cash, bank transfers, and remittances',
};

function localMarketContextParagraphs(cbdc: CbdcProfile, name: string): string[] {
  const country = cbdc.country;
  const rail = LOCAL_RAILS[country];
  const payments = rail || 'cash, cards, bank transfers, and existing mobile money';
  const status = (cbdc.status || 'research').toLowerCase();
  const type = (cbdc.type || '').toLowerCase();
  const year = cbdc.announcementYear;
  const bank = cbdc.centralBank;
  const wholesale = type.includes('wholesale') && !type.includes('retail');
  const lead: string[] = [];

  lead.push(`${bank} is the public authority behind ${name} in ${country}.`);
  lead.push(`Everyday electronic value already moves on ${payments}.`);

  if (status === 'launched') {
    lead.push(
      `${name} is live. Issuance is not the same as displacing ${payments}. Wallet use, merchant acceptance, and holding limits are the tests that remain.`
    );
  } else if (status === 'cancelled' || status === 'paused') {
    lead.push(
      `${bank} stepped back from issuing ${name}. That usually means ${payments} already covered the payment job the token was meant to do.`
    );
    lead.push(
      `Older notes${year ? ` from ${year} onward` : ''} can still inform wholesale or instant-payment work. They are not a product backlog.`
    );
  } else if (wholesale) {
    lead.push(
      `${name} is ${status} wholesale work. Banks and financial-market infrastructures are the users, not shops.`
    );
    lead.push(
      `The design only matters if it shortens RTGS, delivery-versus-payment, or correspondent legs in ${country}.`
    );
  } else {
    lead.push(
      `${bank} still lists ${name} as ${status} work. A public token would have to change cash use, deposits, or access to central-bank money.`
    );
  }

  if (year && status !== 'cancelled' && status !== 'paused') {
    lead.push(`Official disclosures since ${year} remain the baseline for how ${name} is described.`);
  }
  if (cbdc.crossBorderProject) {
    lead.push(
      `Cross-border trials sit alongside domestic work. They test corridor settlement; they do not by themselves mean a household wallet is live.`
    );
  } else if (country.includes(',')) {
    lead.push(
      `Several jurisdictions are named in the public record, so ${name} is tracked as a joint programme rather than a single-country retail launch.`
    );
  }

  lead.push(
    `${name} would be ${type || 'digital'} central-bank money if issued, not a private crypto token. Parliament, the ${bank}, and supervised banks still decide legal tender status, holding limits, wallet access, and how intermediaries participate.`
  );
  if (!wholesale && status !== 'cancelled' && status !== 'paused') {
    lead.push(
      `Day-to-day use would depend on merchant acceptance, bank distribution rules, and any caps on holdings, not on a single announcement.`
    );
  }

  return lead
    .map((p) => sanitizeCbdcProse(p))
    .filter((p) => p.length >= 40 && !isCbdcIntroJunk(p));
}

function stakeholderRailParagraph(cbdc: CbdcProfile, name: string): string {
  const bank = cbdc.centralBank;
  const country = cbdc.country;
  return sanitizeCbdcProse(
    `${bank} would supervise issuance if ${name} advances beyond research. Commercial banks would still intermediate customer accounts unless the model uses direct central-bank wallets. Card networks and licensed payment firms already handle most household transfers in ${country}, so a CBDC would sit beside those rails rather than replacing them overnight.`
  );
}

function officialUpdateParagraph(cbdc: CbdcProfile, name: string): string {
  const bank = cbdc.centralBank.replace(/^The\s+/i, '');
  const year = cbdc.announcementYear?.trim();
  const status = (cbdc.status || 'research').toLowerCase();
  const yearBit = year
    ? `Announcements since ${year} frame the current ${status} status. `
    : '';
  return sanitizeCbdcProse(
    `Official releases from ${bank} and any linked primary documents remain the best guide to timeline changes. ${yearBit}${name} details can shift after pilot phases, legislation drafts, or cross-border tests.`
  );
}

function profileFactsParagraph(cbdc: CbdcProfile, name: string): string {
  const status = (cbdc.status || 'research').trim();
  const type = (cbdc.type || 'digital currency').trim();
  const bits: string[] = [
    `The programme is in ${status.toLowerCase()} status as a ${type.toLowerCase()} CBDC initiative.`,
  ];
  const tech = [cbdc.technologyName, cbdc.dlt]
    .map((v) => v?.trim())
    .find((v) => v && v.length > 2 && !/^n\/?a$/i.test(v) && !/^unknown$/i.test(v));
  if (tech) {
    bits.push(`Published summaries name ${tech} among the technical options under review for ${name}.`);
  }
  const structure = cbdc.structure?.trim();
  if (structure && structure.length > 3 && !/^n\/?a$/i.test(structure)) {
    bits.push(`Settlement structure is described as ${structure}.`);
  }
  const governance = cbdc.governanceStructure?.trim();
  if (governance && governance.length > 3 && !/^n\/?a$/i.test(governance)) {
    bits.push(`Governance is described as ${governance}.`);
  }
  if (cbdc.crossBorderProject) {
    bits.push(`Cross-border testing is flagged in the public record for this programme.`);
  }
  const prose = sanitizeCbdcProse(bits.join(' '));
  return prose.length >= 40 && !isCbdcIntroJunk(prose) ? prose : '';
}

const PADDING_BUILDERS: ((cbdc: CbdcProfile, name: string) => string[])[] = [
  (cbdc, name) => localMarketContextParagraphs(cbdc, name),
  (cbdc, name) => {
    const facts = profileFactsParagraph(cbdc, name);
    return facts ? [facts] : [];
  },
  (cbdc, name) => {
    const p = stakeholderRailParagraph(cbdc, name);
    return p.length >= 40 ? [p] : [];
  },
  (cbdc, name) => {
    const p = officialUpdateParagraph(cbdc, name);
    return p.length >= 40 ? [p] : [];
  },
];

function paddingParagraphAt(cbdc: CbdcProfile, name: string, index: number): string {
  let cursor = 0;
  for (const build of PADDING_BUILDERS) {
    const paras = build(cbdc, name);
    for (const p of paras) {
      if (cursor === index) return p;
      cursor++;
    }
  }
  return '';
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

/** Researched intro first. Generated clone sections are not added when the intro already meets the floor. */
export function formatCbdcOverviewMarkdown(cbdc: CbdcProfile, minWords = CBDC_MIN_OVERVIEW_WORDS): string {
  const raw = (cbdc.goals || '').trim();
  const name = deriveCbdcCurrencyName(cbdc);
  let intro = extractIntroOnly(raw);
  const customSections = extractCustomResearchedSections(raw);

  const wordCountOf = (paras: string[], sections: { heading: string; paragraphs: string[] }[]) =>
    cbdcOverviewWordCount(stripCbdcOverviewMarkdown(composeOverview(paras, sections)));

  const finish = (paras: string[], sections: { heading: string; paragraphs: string[] }[]) => {
    const readerIntro = paras.filter((p) => !isCbdcInstructionLeakParagraph(p));
    const cited = citeBareOverview(cbdc, readerIntro, sections, name);
    const cleanIntro = cited.intro.filter((p) => !isCbdcInstructionLeakParagraph(p));
    return sanitizeOverviewMarkdown(composeOverview(cleanIntro, cited.sections));
  };

  if (intro.length > 0 && wordCountOf(intro, customSections) >= minWords) {
    return finish(intro, customSections);
  }

  const introWords = cbdcOverviewWordCount(intro.join(' '));
  const desc = (cbdc.description || '').trim();
  if (
    introWords < 90 &&
    desc &&
    !isCbdcIntroJunk(desc) &&
    !isCbdcStoredParagraphJunk(desc) &&
    !isCbdcTemplateBoilerplate(desc) &&
    cbdcOverviewWordCount(desc) >= 25
  ) {
    const cleanDesc = sanitizeCbdcProse(desc);
    if (cleanDesc && !intro.some((p) => p.toLowerCase() === cleanDesc.toLowerCase())) {
      intro = [cleanDesc, ...intro];
    }
  }

  if (wordCountOf(intro, customSections) < minWords) {
    const seenPads = new Set<string>();
    let padIndex = 0;
    let safety = 0;
    while (wordCountOf(intro, customSections) < minWords && safety < 12) {
      const pad = paddingParagraphAt(cbdc, name, padIndex);
      padIndex++;
      safety++;
      if (!pad) break;
      const key = pad.toLowerCase();
      if (seenPads.has(key) || intro.some((p) => p.toLowerCase() === key)) continue;
      seenPads.add(key);
      intro = [...intro, pad];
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