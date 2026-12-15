/**
 * One-off: add grant programs validated 2026-12-15.
 * Usage: npx tsx scripts/add-missing-grants-dec15.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import type { GrantProgram } from '../src/types';

const apply = process.argv.includes('--apply');
const GRANTS_PATH = path.join(process.cwd(), 'content/grants/grants.json');
const REMOVED_PATH = path.join(process.cwd(), 'content/grants/removed-grants.json');
const LEGACY_PATH = path.join(process.cwd(), 'content/grants/legacy-slugs.json');
const THIN_PATH = path.join(process.cwd(), 'scripts/thin-grant-expansions.ts');

const now = new Date().toISOString();

type NewGrant = GrantProgram & {
  legacyAliases: string[];
  removedKeys?: string[];
};

const newGrants: NewGrant[] = [
  {
    id: 'starkseedgx',
    name: 'Starknet Seed Grants',
    provider: 'Starknet Foundation',
    category: 'Web3 Ecosystem',
    type: 'Grant',
    amount: 'Up to $25,000 in STRK',
    description:
      'Starknet Seed Grants give early-stage teams up to $25,000 in STRK for MVPs and proofs of concept that are ready to ship on Starknet, with KYC and milestone check-ins after funding.',
    url: 'https://www.starknet.io/grants/seed-grants/',
    ecosystem: 'Starknet',
    tags: ['ZK Rollup', 'Cairo', 'dApp', 'DevTooling'],
    deadline: 'Rolling / Always Open',
    featured: false,
    domain: 'starknet.io',
    sections: [
      {
        heading: 'Program overview',
        paragraphs: [
          'Seed Grants target teams that already have an MVP or proof of concept and a clear plan for what to build on Starknet in the next three months.',
          'Awards are paid in STRK, are non-dilutive, and typically stay in the $25,000 range; mature live products should apply through Growth Grants instead.',
          'Reviewers expect some Starknet community participation—hackathons, builder programs, or ecosystem touchpoints—and look for apps that can drive real usage.',
        ],
      },
      {
        heading: 'Eligibility',
        bullets: [
          'Early-stage team with an MVP or proof of concept (not required to be on mainnet yet).',
          'Concrete plan for using Starknet tooling and contributing back to the ecosystem.',
          'Willingness to complete KYC/KYB and sign a grant agreement before funds move.',
          'Live production products with an established user base are steered toward Growth Grants instead of Seed.',
        ],
      },
      {
        heading: 'How to apply',
        paragraphs: [
          'Use the application form linked from the official Seed Grants page on starknet.io.',
          'Include how grant funds will be spent over roughly three months, team background, milestones, and Starknet alignment.',
          'Expect a decision in about four weeks; accepted teams complete onboarding, then join a post-grant check-in after three months.',
        ],
      },
    ],
    descriptionSource: {
      url: 'https://www.starknet.io/grants/seed-grants/',
      fetchedAt: now,
      wordCount: 200,
      method: 'curated-official-summary',
      pageTitle: 'Starknet Seed Grants',
    },
    legacyAliases: ['starknet-seed-grants', 'starknet-seed', 'star-seed-grants'],
  },
  {
    id: 'skaleignit',
    name: 'IGNITE Accelerator (SKALE × 0x Labs × STON.fi)',
    provider: 'SKALE Network',
    category: 'Web3 Ecosystem',
    type: 'Accelerator',
    amount: 'Grants, gas-free credits & in-kind support (no equity)',
    description:
      'IGNITE is a six-week remote accelerator for pre-seed and seed Web3 teams with an MVP or testnet deployment, combining SKALE gas-free credits, programmable privacy, STON.fi grants, and 0x Labs fundraising prep—no equity or program fee.',
    url: 'https://ignite.0xlabs.tech/',
    ecosystem: 'SKALE',
    tags: ['DeFi', 'Privacy & Security', 'AI', 'Infra'],
    deadline: '4 January 2027',
    featured: false,
    domain: '0xlabs.tech',
    sections: [
      {
        heading: 'Program overview',
        paragraphs: [
          'IGNITE cohort 01 selects eight to ten teams for a sprint from 18 January through 26 February 2027, ending with an online Demo Day on 25 February.',
          'SKALE supplies gas-free transaction credits for one to three months, programmable privacy features, deployment help, and discounted security audits.',
          'STON.fi offers grant support for standout teams plus weekly mentorship and co-marketing for protocols that integrate STON.fi at launch.',
          '0x Labs runs selection, competitive positioning, and investor-ready pitch and data-room preparation alongside weekly mentor hours.',
        ],
      },
      {
        heading: 'Who should apply',
        bullets: [
          'Pre-seed or seed stage with an MVP or live testnet and at least two committed founders (one technical).',
          'Building privacy-first apps, agentic AI, DeFi, RWAs, or Web3 infrastructure with a multi-chain angle.',
          'Available for weekly remote sessions in English during the programme window.',
        ],
      },
      {
        heading: 'How to apply',
        paragraphs: [
          'Submit the application on ignite.0xlabs.tech during the open window (9 December 2026 through 4 January 2027, 23:59 CET).',
          'Interviews and selection run 4–18 January; the accelerator itself runs 18 January–26 February 2027.',
          'The programme takes no equity and charges no fee—support is grants, credits, mentoring, and ecosystem promotion.',
        ],
      },
    ],
    descriptionSource: {
      url: 'https://ignite.0xlabs.tech/',
      fetchedAt: now,
      wordCount: 210,
      method: 'curated-official-summary',
      pageTitle: 'IGNITE Accelerator',
    },
    legacyAliases: ['skale-ignite', 'ignite-accelerator', 'skale-ignite-accelerator'],
  },
  {
    id: 'nosanagrant',
    name: 'Nosana Grants',
    provider: 'Nosana',
    category: 'Web3 Ecosystem',
    type: 'Grant',
    amount: '$5,000 – $50,000',
    description:
      'Nosana Grants fund teams building AI infrastructure, agents, and tooling on decentralized GPU compute, with $5,000–$50,000 in milestone-based USDC, NOS, and Nosana compute credits—non-dilutive, with full IP ownership.',
    url: 'https://nosana.com/grants',
    ecosystem: 'Solana',
    tags: ['AI', 'DePIN', 'DevTooling', 'Infra'],
    deadline: 'Rolling / Always Open',
    featured: false,
    domain: 'nosana.com',
    sections: [
      {
        heading: 'Program overview',
        paragraphs: [
          'The program is open year-round to developers, open-source contributors, startups, and researchers whose work runs on or will run on Nosana GPUs.',
          'Funding mixes cash and in-platform compute credits, released after milestone verification rather than as a single upfront check.',
          'Recipients can get ecosystem visibility on Nosana channels; the program is grants-only—not an accelerator and does not take equity.',
        ],
      },
      {
        heading: 'What gets funded',
        bullets: [
          'AI infrastructure: inference hosting, deployment layers, scheduling, and decentralized compute tooling.',
          'Developer tooling: SDKs, CLIs, observability, and workflows that help builders ship on Nosana.',
          'AI applications and agent systems that materially use Nosana compute for training or inference.',
          'Protocol extensions, automation pipelines, and experimental DePIN × AI ideas with a clear compute story.',
        ],
      },
      {
        heading: 'How to apply',
        paragraphs: [
          'Apply from nosana.com/grants with your roadmap, team, and how you plan to use Nosana compute.',
          'The Grants Committee targets about a two-week review; accepted teams confirm milestones before onboarding.',
          'Tranches unlock after verified milestone delivery; optional post-launch marketing support may follow for approved projects.',
        ],
      },
    ],
    descriptionSource: {
      url: 'https://nosana.com/grants',
      fetchedAt: now,
      wordCount: 195,
      method: 'curated-official-summary',
      pageTitle: 'Nosana Grant Program',
    },
    legacyAliases: ['nosana-ai-grants', 'nosa-ai-g', 'nosana-grants'],
    removedKeys: ['nosa-ai-g'],
  },
  {
    id: 'dclcreatrf',
    name: 'Decentraland Creator Fund',
    provider: 'Decentraland Foundation',
    category: 'Web3 Ecosystem',
    type: 'Grant',
    amount: '$30,000 beta pool ($10,000 per cycle in USDC)',
    description:
      'The Decentraland Creator Fund splits a $30,000 beta-season pool across three cycles, paying USDC on Ethereum to scene and World owners who opt in via Creator Hub and earn rewards from real player engagement—not pre-launch project grants.',
    url: 'https://decentraland.org/creator-fund',
    ecosystem: 'Ethereum',
    tags: ['Gaming', 'Metaverse', 'NFTs'],
    deadline: 'Rolling / Always Open',
    featured: false,
    domain: 'decentraland.org',
    sections: [
      {
        heading: 'Program overview',
        paragraphs: [
          'Beta Season rewards experiences that attract and retain genuine players in official Decentraland apps; bot or fake activity can forfeit payouts.',
          'Each cycle shares a $10,000 pool based on new players, active playtime, and retention after Decentraland reviews the metrics.',
          'This is not the same as pre-launch Creator Success grants—it pays owners of live scenes and Worlds who opt in and meet program terms.',
        ],
      },
      {
        heading: 'Eligibility',
        bullets: [
          'You are 18+, own the LAND, NAME, or World where the experience runs, and sign program terms with the owning wallet.',
          'Opt in through Creator Hub and set a payout wallet (USDC ERC-20 on Ethereum mainnet).',
          'Scenes must follow Decentraland content policies—no gambling or other 18+ restricted content during a cycle.',
        ],
      },
      {
        heading: 'How to apply',
        paragraphs: [
          'Download Creator Hub, opt into the Creator Fund, and publish or update your scene or World before a cycle starts.',
          'Payouts land within about 14 days after a cycle ends; leaderboard rankings are public after review.',
          'Questions: creatorfund@decentraland.org. Season 1 after beta is planned for January–March 2027.',
        ],
      },
    ],
    descriptionSource: {
      url: 'https://decentraland.org/creator-fund',
      fetchedAt: now,
      wordCount: 188,
      method: 'curated-official-summary',
      pageTitle: 'Decentraland Creator Fund',
    },
    legacyAliases: ['decentraland-creator-fund', 'dcl-creator-fund'],
  },
  {
    id: 'rplgmcgrant',
    name: 'Rocket Pool GMC Grants & Bounties',
    provider: 'Rocket Pool DAO',
    category: 'Web3 Ecosystem',
    type: 'Grant',
    amount: 'Varies by proposal (monthly rounds)',
    description:
      'Rocket Pool’s Grant Management Committee funds community grants, bounties, and retrospective awards that help people run nodes, mint or hold rETH, or improve protocol quality of life—apply in the monthly forum threads on dao.rocketpool.net.',
    url: 'https://rocketpool.net/governance/grants-management-committee',
    ecosystem: 'Ethereum',
    tags: ['DeFi', 'Staking', 'PublicGoods', 'Infra'],
    deadline: 'Rolling / Always Open',
    featured: false,
    domain: 'rocketpool.net',
    sections: [
      {
        heading: 'Program overview',
        paragraphs: [
          'The Protocol DAO treasury is stewarded by the GMC, which runs roughly monthly grant and bounty rounds on the Rocket Pool governance forum.',
          'Grants are for applicants who will execute the proposed work; bounties define open goals anyone can claim after delivery.',
          'Funding should make it easier to become a node operator, operate a node, mint or use rETH, or improve life for the Rocket Pool community.',
        ],
      },
      {
        heading: 'How rounds work',
        paragraphs: [
          'Each round publishes separate forum threads for grant applications and bounty applications with a UTC deadline (typically about one month).',
          'Posted proposals are scored against GMC goals, feasibility, and benefit relative to cost, then voted on before awards are announced.',
          'Use the current round’s grant application thread on dao.rocketpool.net—not a fixed landing page—for timestamps to count.',
        ],
      },
      {
        heading: 'How to apply',
        paragraphs: [
          'Read the Grant Management Committee overview on rocketpool.net, then find the active “GMC Call for Grant Applications” thread on the governance forum.',
          'Follow the grant proposal template in that thread and post before the round deadline in UTC.',
          'Discuss other submissions in the round’s community discussion thread rather than replying inside the application thread.',
        ],
      },
    ],
    descriptionSource: {
      url: 'https://rocketpool.net/governance/grants-management-committee',
      fetchedAt: now,
      wordCount: 205,
      method: 'curated-official-summary',
      pageTitle: 'Grants Management Committee',
    },
    legacyAliases: ['rocket-pool-gmc', 'rocket-pool-grants', 'rocketpool-gmc'],
  },
  {
    id: 'unichaingx',
    name: 'Unichain Grants',
    provider: 'Uniswap Foundation',
    category: 'Web3 Ecosystem',
    type: 'Grant',
    amount: 'Up to $7,500',
    description:
      'Unichain Grants from the Uniswap Foundation support apps, infrastructure, and tooling on Unichain with up to $7,500 plus product and go-to-market help—aimed at live DeFi with $250K+ TVL or infrastructure partners already deployed on Unichain.',
    url: 'https://developers.uniswap.org/docs/ecosystem/builder-support/get-funded',
    ecosystem: 'Unichain',
    tags: ['DeFi', 'Layer 2', 'Infra', 'DevTooling'],
    deadline: 'Rolling / Always Open',
    featured: false,
    domain: 'uniswap.org',
    sections: [
      {
        heading: 'Program overview',
        paragraphs: [
          'Unichain is Uniswap’s DeFi-focused OP Stack L2; this track is separate from general Uniswap Foundation Open Grants.',
          'Support combines milestone-aligned funding with hands-on product and distribution help for teams already shipping on Unichain mainnet.',
          'Applicants should show traction—TVL, routed volume, or usage metrics—and a clear plan for Uniswap v4 or Unichain integrations.',
        ],
      },
      {
        heading: 'Who should apply',
        bullets: [
          'DeFi protocols live on Unichain with at least about $250,000 TVL unless you are an infrastructure partner (routers, solvers, analytics).',
          'Teams with documentation, demos, and measurable impact on Unichain activity.',
          'Projects that need product and GTM partnership more than a large upfront capital check.',
        ],
      },
      {
        heading: 'How to apply',
        paragraphs: [
          'Start from the Uniswap developer funding page and use the Unichain intake linked from uniswapfoundation.org/build.',
          'Prepare scope, milestones, integration details, and impact metrics before submitting the foundation form.',
          'Reviews are rolling; larger custom amounts may be considered when justified beyond the typical $7,500 cap.',
        ],
      },
    ],
    descriptionSource: {
      url: 'https://developers.uniswap.org/docs/ecosystem/builder-support/get-funded',
      fetchedAt: now,
      wordCount: 198,
      method: 'curated-official-summary',
      pageTitle: 'Funding | Uniswap Developers',
    },
    legacyAliases: ['unichain-grants', 'uniswap-unichain-grants'],
  },
  {
    id: 'basebldrgx',
    name: 'Base Builder Grant Program',
    provider: 'Base',
    category: 'Web3 Ecosystem',
    type: 'Grant',
    amount: 'Up to $5,000',
    description:
      'Base Builder Grants offer up to $5,000 plus GTM and product support for teams with a live, used product on Base—prediction markets, launchpads, DeFi, agents, and consumer apps—after integrating Base Builder Codes.',
    url: 'https://docs.base.org/get-started/builders',
    ecosystem: 'Base',
    tags: ['Layer 2', 'Consumer Apps', 'DeFi', 'Onchain'],
    deadline: 'Rolling / Always Open',
    featured: false,
    domain: 'base.org',
    sections: [
      {
        heading: 'Program overview',
        paragraphs: [
          'Base runs selective cohorts for builders who are exclusively shipping on Base with real usage, not idea-stage decks.',
          'Integrating Builder Codes—which tag your app’s transactions—is the first eligibility step so Base can attribute onchain activity.',
          'Accepted teams can unlock the Builder Stack pool of partner credits (cloud, inference, and dev tooling) in addition to grant support.',
        ],
      },
      {
        heading: 'Focus tracks',
        bullets: [
          'Prediction markets and token launchpads.',
          'DeFi 2.0: lending, borrowing, looping, vaults, and tokenized equities.',
          'Agents: commerce, x402 flows, and autonomous trading.',
          'New asset creation and consumer apps optimizing transaction growth.',
        ],
      },
      {
        heading: 'How to apply',
        paragraphs: [
          'Read the Builders page on docs.base.org, integrate Builder Codes, then use the Google application form linked from that page when the next cohort opens.',
          'Have a live product URL, Loom demo, contract on Base, usage metrics, and your Builder Code ready before you submit.',
          'Base announces new cohort windows on @base; apply again with updated traction if a prior season did not select you.',
        ],
      },
    ],
    descriptionSource: {
      url: 'https://docs.base.org/get-started/builders',
      fetchedAt: now,
      wordCount: 192,
      method: 'curated-official-summary',
      pageTitle: 'Builders - Base Documentation',
    },
    legacyAliases: ['base-builder-grants', 'base-builder-grant'],
    removedKeys: ['base-builder-grants'],
  },
  {
    id: 'team1grant',
    name: 'Team1 Mini Grants',
    provider: 'Team1 (Avalanche)',
    category: 'Web3 Ecosystem',
    type: 'Grant',
    amount: 'Up to $10,000',
    description:
      'Team1 Mini Grants give up to $10,000 in fast, focused funding for early Avalanche builders and community initiatives, with milestone releases and a path toward larger Accelerator Grants reviewed by the Team1 committee.',
    url: 'https://docs.avax.network/grants/team1-mini-grants/apply',
    ecosystem: 'Avalanche',
    tags: ['dApp', 'DeFi', 'Gaming', 'Infra', 'PublicGoods'],
    deadline: 'Rolling / Always Open',
    featured: false,
    domain: 'avax.network',
    sections: [
      {
        heading: 'Program overview',
        paragraphs: [
          'Mini Grants are the open front door for Avalanche builders; Accelerator Grants up to $30,000 are committee-proposed for established projects.',
          'Team1 manages these awards independently of Avalanche Foundation grants, combining cash with mentorship toward MVP and first users.',
          'Funding is milestone-based: initial support, then tranches as you hit agreed milestones through launch and early traction.',
        ],
      },
      {
        heading: 'Who should apply',
        bullets: [
          'Builders with a prototype, whitepaper or litepaper, and a clear Avalanche deployment plan.',
          'Teams ready to iterate quickly and accept feedback from Team1 mentors.',
          'Projects aiming for MVP, testnet or mainnet launch, and Demo Day visibility twice per year.',
        ],
      },
      {
        heading: 'How to apply',
        paragraphs: [
          'Sign in on the Avalanche Builder Hub Team1 Mini Grants apply page (docs.avax.network/grants/team1-mini-grants/apply).',
          'Agree to share your application with Team1, select or create a project, add teammates, and submit the grant form.',
          'High application volume does not guarantee funding; strong builders may be fast-tracked toward larger Accelerator support.',
        ],
      },
    ],
    descriptionSource: {
      url: 'https://docs.avax.network/grants/team1-mini-grants/apply',
      fetchedAt: now,
      wordCount: 201,
      method: 'curated-official-summary',
      pageTitle: 'Team1 Mini Grants',
    },
    legacyAliases: ['avax-team1-builder', 'team1-builder-grants', 'team1-mini-grants'],
    removedKeys: ['avax-team1-builder'],
  },
];

function main() {
  const grants = JSON.parse(fs.readFileSync(GRANTS_PATH, 'utf-8')) as GrantProgram[];
  const legacy = JSON.parse(fs.readFileSync(LEGACY_PATH, 'utf-8')) as Record<string, string>;
  const removed = JSON.parse(fs.readFileSync(REMOVED_PATH, 'utf-8')) as Record<string, unknown>;
  const taken = new Set(grants.map((g) => g.id));

  const toAdd: GrantProgram[] = [];
  const legacyUpdates: Record<string, string> = {};
  const removedKeys = new Set<string>();

  for (const item of newGrants) {
    const { legacyAliases, removedKeys: rm, ...grant } = item;
    if (taken.has(grant.id)) {
      console.log(`SKIP existing id /${grant.id}`);
      continue;
    }
    if (grants.some((g) => g.url.replace(/\/$/, '') === grant.url.replace(/\/$/, ''))) {
      console.log(`SKIP duplicate url for /${grant.id}: ${grant.url}`);
      continue;
    }
    toAdd.push(grant);
    for (const alias of legacyAliases) legacyUpdates[alias] = grant.id;
    for (const key of rm || []) removedKeys.add(key);
    console.log(`ADD /${grant.id}  ${grant.url}`);
  }

  if (!apply) {
    console.log(`\nDry run: would add ${toAdd.length} grants. Pass --apply to write.`);
    return;
  }

  for (const g of toAdd) grants.push(g);
  grants.sort((a, b) => a.id.localeCompare(b.id));
  fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(grants, null, 2)}\n`);

  const mergedLegacy = { ...legacy, ...legacyUpdates };
  fs.writeFileSync(
    LEGACY_PATH,
    `${JSON.stringify(Object.fromEntries(Object.entries(mergedLegacy).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`,
  );

  for (const key of removedKeys) {
    if (key in removed) delete removed[key];
  }
  fs.writeFileSync(
    REMOVED_PATH,
    `${JSON.stringify(Object.fromEntries(Object.entries(removed).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`,
  );

  console.log(`\nWrote ${toAdd.length} grants. Next: verify-grant-liveness, enrich, generate-slug-types, npm run test:grants`);
}

main();