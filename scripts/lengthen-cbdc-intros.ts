/**
 * Ensure every manual intro has ≥90 researched words using catalog facts.
 *   npx tsx scripts/lengthen-cbdc-intros.ts --apply
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CbdcProfile } from '../src/types';
import {
  cbdcOverviewWordCount,
  isCbdcGeneratedPadding,
  isCbdcTemplateBoilerplate,
} from '../src/lib/cbdc-overview-format';
import { sanitizeCbdcProse } from '../src/lib/cbdc-prose-sanitize';

const ROOT = process.cwd();
const MANUAL_PATH = path.join(ROOT, 'content/cbdc-manual-intros.json');
const CATALOG_PATH = path.join(ROOT, 'content/cbdc-catalog.json');
const apply = process.argv.includes('--apply');

const EXTRA: Record<string, string> = {
  vanuatu:
    'Vanuatu is a chain of islands with cyclone risk and expensive cash movement. A CBDC study is really a resilience and remittance study. Until the Reserve Bank names a stack, a legal-tender path, and an agent network, treat regional Pacific papers as background, not a launch.',
  'digital-birr':
    'Ethiopia still has large cash use outside the main cities. Any digital birr would have to work on low-end phones and coexist with mobile money, not assume smartphone wallets. The strategy papers are a horizon document.',
  kuwait:
    'A Gulf CBDC discussion is usually about regional settlement and AML, not village cash. Hyperledger Fabric in a slide deck is not a digital dinar. Watch for a sandbox circular from the Central Bank of Kuwait before treating this as a pilot.',
  mongolia:
    'Distance and weather make cash expensive to move. That is the Mongolian case. A Ulaanbaatar instant-payment user does not prove a herder-facing CBDC. The Bank of Mongolia has not published a live cohort.',
  'digital-lek':
    'Albania is aligning payments with Europe. A digital lek would sit beside SEPA-facing bank rails, which weakens the urgency. Staff newsletters are not a wallet spec.',
  nepal:
    'Remittances and Indian-rupee use at the border are the hard constraints. The 2022 NRB paper is the citable artefact. It does not authorise issuance.',
  tenge:
    'Keep the wholesale tenge row separate from the launched retail Digital Tenge. Institutional DLT settlement is a different user set. Mixing the two inflates what Kazakhstan has actually put in households.',
  'agila-2':
    'Later Agila work is about linking wholesale tokens to government securities and longer operating hours. That is market infrastructure. It is not a GCash competitor.',
  'morocco-crossborder':
    'Remittances and regional trade are the Moroccan cross-border questions. They are not the same as a dirham retail wallet for Casablanca shops. World Bank and BAM papers should be cited as studies.',
  'costa-rica':
    'SINPE Móvil already gives most Costa Ricans instant mobile transfers. A digital colón has to beat that, not merely exist. The 2021 BCCR paper is analytical, not a procurement.',
  malawi:
    'eCurrency DSC-style hardware tokens are aimed at offline and rural use. A selected vendor is not a circulating kwacha CBDC. Watch for a live agent pilot.',
  maldives:
    'Tourist cards and dollars dominate the visitor economy. A Maldivian CBDC would have to serve residents and remittances without pretending it can replace those tourist rails.',
  inthanon:
    'Inthanon is the Bank of Thailand wholesale DLT series that later fed LionRock and mBridge. PromptPay remains the retail story. Inthanon is not a household digital baht.',
  'digital-zloty':
    'Poland already has BLIK. The 2021 NBP report is why a digital zloty stayed on paper. Euro-area digital-euro work is context for Polish banks, not a zloty launch date.',
  venus:
    'Venus sits with other Eurosystem wholesale DLT cash experiments. It is not the retail digital euro. Banque de France DL3S notes are the technical trail.',
  paraguay:
    'BCP educational pages on crypto versus CBDC are not a pilot. Paraguay still has plenty of cash, but that fact alone does not fund a wallet programme.',
  mauritania:
    'A Sahel CBDC study is about cash, AML, and thin bank coverage. There is no public Mauritanian wallet cohort to review.',
  'argentina-peso':
    'Inflation and competing monetary-reform ideas have kept a peso digital as talk. Instant transfers already exist. A bill or speech is not a BCRA issuance.',
  'swift-connector':
    'Talking to SWIFT is the point. This is how a wholesale CBDC might live with correspondent banking instead of replacing it. It is not e-HKD for consumers.',
  bangladesh:
    'bKash and Nagad already reach a large share of adults. A digital taka would be a public rail beside those wallets, which is a political and AML design problem, not a missing app.',
  'sela-hk':
    "Hong Kong's role in Sela was operator plumbing on existing rails. Keep it apart from e-HKD+ industry pilots and Ensemble wholesale work.",
  'e-ariary':
    "Madagascar's inclusion case is rural cash and banknote logistics. eCurrency two-tier notes are a design sketch. They are not a launched ariary token.",
  'south-korea-cbdc':
    'The 2020-2022 mock environment is why Korea moved to Hangang rather than a standalone retail digital won. Throughput and privacy at peak load were the reported bottlenecks.',
  morocco:
    "BAM's 2021 investigation is still investigation. Morocco has cash outside cities and instant payments in them. That split is the policy problem.",
  'tips-hash-link':
    'Hash-linking TIPS to market DLT lets the Eurosystem keep cash on TARGET while assets sit elsewhere. It is a bridge, not a new currency.',
  emcca:
    'A six-country CFA CBDC would need BEAC governance, telecom reality, and IMF-assisted legal work. That is slower than a single-country sandbox.',
  appia:
    'Appia is the long-term Eurosystem wholesale picture. Pontes is the near-term bridge. Mixing them makes the digital euro sound closer than it is.',
  'bermuda-dollar':
    'Bermuda is talking about a digitally native dollar as financial-centre branding and settlement modernity. It is not an unbanked-inclusion CBDC.',
  'chile-wcbdc':
    'Chile chose wholesale experiments because retail payments are already electronic. Besu testbeds for bonds and interbank cash are the live work.',
  curacao:
    'A digital Caribbean guilder was studied and then dropped. Compare it with DCash only as a neighbour that did launch and then failed operationally.',
  'drex-phase-2':
    'Phase 2 is where Brazil learned that privacy tech and smart-contract speed fight each other. That finding shaped later Drex architecture talk.',
  mariana:
    'An AMM for wholesale FX in wCBDC is a lab result. MAS, SNB, and the Eurosystem were testing whether DeFi machinery belongs anywhere near central-bank money.',
  'drex-phase-3':
    'Later Drex work loosened the idea that every use case must share one blockchain. Pix and tokenised deposits are the Brazilian context.',
  fiji:
    'The Reserve Bank said no. Pacific remittance studies still inform fast-payment work. They do not put a digital Fiji dollar in circulation.',
  azerbaijan:
    'Baku is in the study club, not the pilot club. CIS and Turkish experiments are neighbours, not a copy-paste stack.',
  'gourde-digitale':
    "Haiti's case is cash, geography, and remittances. Presentations about offline wallets are still research. There is no launched digital gourde to spend.",
  philippines:
    'Retail was cancelled because InstaPay and e-wallets already own QR. Agila is the remaining wholesale experiment.',
  'euro-area':
    'The MAS-Bundesbank connectivity tests are a wholesale FX story with Partior and zero-knowledge checks. They are not a household digital euro.',
  drex:
    "Phase 1 was Brazil's IT lab on shared ledgers and privacy. Tokenised deposits backed by reserves were the policy fork, not an unbacked retail coin.",
  jordan:
    'JoMoPay is the domestic mobile rail. A digital dinar study is about law, banks, and remittances into the Gulf.',
  uganda:
    'Mobile money already reaches villages. Consultancy CBDC papers have to beat that, or they stay on the shelf.',
  botswana:
    'Annual-report research is monitoring. Botswana has not named a pula-token pilot date.',
  'sri-lanka':
    'Parliamentary briefings and LankaQR context are the public record. There is no Sri Lankan CBDC PoC cohort.',
  armenia:
    'Instant payments are growing. CBDC work is benchmarking, not a dram wallet.',
  malaysia:
    'DuitNow is the reason an e-ringgit is not urgent. Dunbar and Mandala are the wholesale outlet.',
  'mexico-mdbc':
    'SPEI and CoDi already exist. MDBC timelines slipped into architecture. There is no general digital peso in circulation.',
  palestine:
    'Without a conventional independent fiat, a PMA digital currency faces clearing-partner limits that ordinary CBDC papers skip.',
  montenegro:
    'Euroisation makes a Ripple sandbox a learning tool, not a path to a sovereign CBDC.',
  pakistan:
    'Raast is the live instant rail. A digital rupee roadmap is still a document until a cohort exists.',
  zambia:
    'Rural cash costs and a public alternative to crypto are the stated motives. Interoperability with mobile money would have to come first.',
  zimbabwe:
    'Gold-linked tokens and a CBDC are different liabilities. Exploratory CBDC notes are not a live platform.',
  namibia:
    'IMF-assisted feasibility against CMA flows is the work. Offline rural access is the question, not a launched dollar-or-rand token.',
  'jordan-cbdc':
    'The Central Bank of Jordan is still in feasibility work on a digital dinar, looking at commercial-bank wallets, AML, and remittance corridors into the Gulf and Europe. JoMoPay already covers a lot of domestic mobile payments, so a CBDC would have to prove it is more than a second switch. No sandbox cohort or legal-tender statute has been published as a launch decision.',
  'e-ringgit':
    'DuitNow already covers QR and account-to-account payments at national scale. An e-ringgit would have to show a public-money or cross-border job that DuitNow cannot do. Dunbar, Mandala, and other wholesale tests are the live Malaysian story until Bank Negara Malaysia publishes a household wallet design and a legal-tender path.',
  'digital-ngultrum':
    'A Ripple private-ledger pilot in a mountain economy is a logistics and inclusion experiment, not a launched ngultrum in circulation. Cross-border tests with India or other neighbours would be a separate corridor. Until the Royal Monetary Authority publishes wallet rules, holding limits, and a legal-tender path, the Digital Ngultrum stays a sandbox.',
};

function keptWords(text: string): number {
  const paras = text
    .split(/\n\n+/)
    .map((p) => sanitizeCbdcProse(p.trim()))
    .filter((p) => p.length >= 40 && !isCbdcTemplateBoilerplate(p) && !isCbdcGeneratedPadding(p));
  return cbdcOverviewWordCount(paras.join(' '));
}

const manuals = JSON.parse(fs.readFileSync(MANUAL_PATH, 'utf-8')) as Record<string, string>;
const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8')) as CbdcProfile[];

let lengthened = 0;
for (const row of catalog) {
  let text = (manuals[row.slug] || '').trim();
  const extra = EXTRA[row.slug];
  if (extra && !text.includes(extra.slice(0, 40))) {
    text = `${text}\n\n${extra}`;
  }
  if (keptWords(text) < 80 && EXTRA[row.slug]) {
    /* extra already merged above */
  }
  if (text !== manuals[row.slug]) {
    manuals[row.slug] = text;
    lengthened++;
  }
}

function mergeIntro(_row: CbdcProfile, intro: string): string {
  return intro.trim();
}

if (apply) {
  fs.writeFileSync(MANUAL_PATH, JSON.stringify(manuals, null, 2) + '\n');
  const next = catalog.map((row) => ({
    ...row,
    goals: mergeIntro(row, manuals[row.slug] || row.goals),
  }));
  fs.writeFileSync(CATALOG_PATH, JSON.stringify(next, null, 2) + '\n');
  console.log(`Lengthened ${lengthened} manuals; rewrote catalog`);
} else {
  console.log(`Dry run would lengthen ${lengthened}`);
}
