/** Factual employer context for narrative padding (not role headline / stats). */
export type OrgSectorRule = { match: RegExp; lines: string[] };

export const KOL_ORG_SECTOR_RULES: OrgSectorRule[] = [
  {
    match: /andreessen|a16z/i,
    lines: [
      'Andreessen Horowitz invests across crypto, AI, and consumer software through multi-stage venture funds.',
      'Partners there spend time sourcing deals, supporting portfolio founders, and publishing research on emerging technology themes.',
      'The firm’s crypto practice backs infrastructure, DeFi, and on-chain consumer applications worldwide.',
    ],
  },
  {
    match: /dragonfly/i,
    lines: [
      'Dragonfly is a global crypto-native investment firm backing founders in Asia, North America, and Europe.',
      'The firm’s teams engage on protocol design, exchange infrastructure, and cross-border regulatory questions.',
      'Dragonfly portfolios span exchanges, DeFi, and developer tooling companies.',
    ],
  },
  {
    match: /polygon|polygontechnology/i,
    lines: [
      'Polygon develops Ethereum scaling networks, zk tooling, and developer infrastructure for Web3 applications.',
      'Engineering and business teams there focus on proofs, chain deployments, and enterprise adoption partnerships.',
      'Polygon’s ecosystem spans wallets, games, and payments products built on its networks.',
    ],
  },
  {
    match: /^alchemy$|alchemy capital|alchemy ventures/i,
    lines: [
      'Alchemy provides node infrastructure, APIs, and developer tools used to launch and scale blockchain applications.',
      'Product and engineering groups there ship reliability improvements, analytics, and onboarding features for Web3 builders.',
    ],
  },
  {
    match: /jupiter(?!\s+group|\s+intelligence)/i,
    lines: [
      'Jupiter operates a leading swap aggregator and trading interface on Solana, routing liquidity across on-chain markets.',
      'Teams there work on routing algorithms, limit orders, and interfaces for retail and professional traders.',
    ],
  },
  {
    match: /messari/i,
    lines: [
      'Messari publishes crypto market research, data tools, and transparency metrics for investors and operators.',
      'Analysts and product teams there track sector trends, token disclosures, and fundraising activity.',
    ],
  },
  {
    match: /\bokx\b|okex/i,
    lines: [
      'OKX operates global cryptocurrency exchanges, wallet services, and institutional trading products.',
      'Teams there build matching engines, custody workflows, and compliance tooling for international markets.',
    ],
  },
  {
    match: /electric capital/i,
    lines: [
      'Electric Capital backs early-stage crypto founders and publishes open developer ecosystem reports.',
      'Investors there support open-source contributors, protocols, and infrastructure startups.',
    ],
  },
  {
    match: /\b1kx\b/i,
    lines: [
      '1kx is a venture firm focused on crypto networks, governance design, and token-powered products.',
      'The partnership works closely with founders on mechanism design and community growth.',
    ],
  },
  {
    match: /blockchain\.com/i,
    lines: [
      'Blockchain.com offers wallets, exchange services, and institutional custody for digital assets.',
      'Product teams there ship security features, trading interfaces, and onboarding flows for retail users.',
    ],
  },
  {
    match: /\bcompound\b/i,
    lines: [
      'Compound pioneered on-chain money markets where users supply and borrow crypto assets with algorithmic interest rates.',
      'Engineering and governance contributors maintain lending markets and risk parameters on Ethereum.',
    ],
  },
  {
    match: /celestia/i,
    lines: [
      'Celestia builds modular blockchain infrastructure focused on data availability and scalable rollups.',
      'Researchers and engineers there work on consensus, light clients, and ecosystem integrations.',
    ],
  },
  {
    match: /delphi digital/i,
    lines: [
      'Delphi Digital publishes crypto research and advises projects on token design and protocol economics.',
      'Analysts there model network usage, valuation frameworks, and sector shifts for institutional readers.',
    ],
  },
  {
    match: /consensys/i,
    lines: [
      'ConsenSys develops Ethereum software including MetaMask, Infura, and tooling for enterprises and developers.',
      'Teams there ship wallet security, RPC infrastructure, and smart contract products on Ethereum.',
    ],
  },
  {
    match: /kraken/i,
    lines: [
      'Kraken operates regulated cryptocurrency exchanges, staking services, and institutional prime offerings.',
      'Engineering and compliance teams there focus on secure custody, market integrity, and global licensing.',
    ],
  },
  {
    match: /framework ventures/i,
    lines: [
      'Framework Ventures backs DeFi, gaming, and infrastructure founders across Ethereum and other networks.',
      'The firm partners with teams on token economics, governance, and go-to-market strategy.',
    ],
  },
  {
    match: /optimism|op labs/i,
    lines: [
      'Optimism develops Layer-2 scaling for Ethereum using optimistic rollups and the OP Stack.',
      'Contributors there work on sequencer design, governance, and grants for ecosystem applications.',
    ],
  },
  {
    match: /coinbase/i,
    lines: [
      'Coinbase operates consumer and institutional crypto exchange, custody, and developer platform products.',
      'Teams there build trading, staking, and compliance systems used by millions of verified users.',
    ],
  },
  {
    match: /pantera/i,
    lines: [
      'Pantera Capital is a digital asset investment firm backing blockchain companies from early seed to growth equity.',
      'Investors there focus on payments, DeFi, and infrastructure across multiple market cycles.',
    ],
  },
  {
    match: /iosg ventures/i,
    lines: [
      'IOSG Ventures invests in blockchain infrastructure, DeFi, and Web3 applications globally.',
      'The firm supports founders with network introductions and research-driven diligence.',
    ],
  },
  {
    match: /anchorage digital|anchorage\.io/i,
    lines: [
      'Anchorage Digital provides regulated custody, staking, and trading infrastructure for institutional crypto clients.',
      'Engineering and security teams there build key management, compliance workflows, and settlement systems.',
    ],
  },
  {
    match: /microsoft/i,
    lines: [
      'Microsoft builds cloud platforms, developer tools, and enterprise software used by global technology teams.',
      'Product groups there ship security, AI, and infrastructure services adopted by large organizations.',
    ],
  },
  {
    match: /\baave\b/i,
    lines: [
      'Aave operates decentralized lending markets where users supply and borrow crypto assets on multiple chains.',
      'Contributors there maintain risk parameters, liquidity incentives, and governance for protocol upgrades.',
    ],
  },
];

export function orgSectorKnownLines(employer: string): string[] {
  const raw = employer.trim();
  if (!raw) return [];
  if (raw.length > 48 || /\sas\s+(?:an?\s+)?/i.test(raw)) return [];
  for (const rule of KOL_ORG_SECTOR_RULES) {
    if (rule.match.test(raw)) return rule.lines;
  }
  return [];
}

export function orgSectorLinesForEmployer(employer: string): string[] {
  const raw = employer.trim();
  if (!raw) return [];
  const known = orgSectorKnownLines(raw);
  if (known.length) return known;
  if (/municipality of anchorage/i.test(raw)) return [];
  if (raw.length > 48 || /\sas\s+(?:an?\s+)?/i.test(raw)) return [];
  return [
    `${raw} builds technology products and services tied to software, data, and digital market infrastructure.`,
    `Professional work connected to ${raw} has involved cross-functional delivery with engineering, commercial, and operations partners.`,
  ];
}