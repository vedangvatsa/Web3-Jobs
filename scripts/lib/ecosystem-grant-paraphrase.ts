import type { GrantProgram } from '../../src/types';

const MILESTONE_TRANCHE_EXACT =
  'The program provides milestone-based tranches sized according to project scope to empower talented engineering teams building scalable onchain solutions.';
const MILESTONE_TRANCHE_ALT =
  'The program provides milestone-based tranches sized according to project scope to empower engineering teams building scalable onchain solutions.';

function slot(id: string, n: number): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % n;
}

function pick<T>(id: string, variants: T[]): T {
  return variants[slot(id, variants.length)];
}

function formatTagFocus(tags: string[] | undefined): string {
  const list = (tags || []).filter(Boolean).slice(0, 4);
  if (list.length === 0) return 'core network priorities';
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(', ')}, and ${list[list.length - 1]}`;
}

function networkLabel(grant: GrantProgram): string {
  const eco = grant.ecosystem?.trim();
  if (eco && eco !== 'Other') return eco;
  return grant.provider?.trim() || grant.name;
}

function providerShort(grant: GrantProgram): string {
  return grant.provider?.trim() || grant.name;
}

export function paraphraseMilestoneTrancheLine(id: string, amount?: string): string {
  const amt = amount?.trim();
  const amtNote = amt && amt !== 'Milestone-based' ? ` Awards are described as ${amt} on the official page.` : '';
  return pick(id, [
    `Funding is released in scope-sized tranches tied to agreed milestones so teams can ship production onchain software.${amtNote}`,
    `Grant checks are paid as milestone tranches scaled to each proposal, supporting engineering work from prototype through mainnet.${amtNote}`,
    `The operator structures non-dilutive support in tranches mapped to deliverables, sized to the scope each team proposes.${amtNote}`,
    `Teams receive milestone-linked tranches rather than a single upfront lump sum, with payout gates tied to verified build progress.${amtNote}`,
    `Award sizing follows a milestone schedule: tranches unlock as reviewers sign off on scoped technical deliverables.${amtNote}`,
    `Capital is staged in tranches that track project scope, giving builders room to iterate while meeting published acceptance gates.${amtNote}`,
    `Support is milestone-based: each tranche aligns with a defined scope line item before the next installment is released.${amtNote}`,
    `Non-dilutive awards pay out on a milestone calendar matched to the roadmap the applicant and reviewers agree on.${amtNote}`,
  ]);
}

export function paraphraseEcosystemOverviewLead(grant: GrantProgram): string {
  const name = grant.name;
  const provider = providerShort(grant);
  const net = networkLabel(grant);
  return pick(grant.id, [
    `${name} is a non-dilutive funding track run by ${provider} for protocols, dev tooling, and applications on ${net}.`,
    `${provider} operates ${name} to accelerate infrastructure, libraries, and user-facing software across ${net}.`,
    `${name} targets builders shipping core stack components and dApps that extend ${net}, with grants administered by ${provider}.`,
    `Through ${name}, ${provider} backs engineering teams delivering protocols, SDKs, and applications on ${net}.`,
    `${name} offers grant capital from ${provider} for teams expanding ${net} with production-grade onchain products.`,
    `${provider} designed ${name} to fund high-impact builders whose work strengthens ${net} adoption and reliability.`,
    `${name} connects ${net} developers with staged grant funding and operator support coordinated by ${provider}.`,
    `Teams on ${net} can apply to ${name} for grants focused on protocols, tooling, and apps vetted by ${provider}.`,
  ]);
}

export function paraphraseCapitalFocusParagraph(grant: GrantProgram): string {
  const focus = formatTagFocus(grant.tags);
  const provider = providerShort(grant);
  return pick(grant.id, [
    `Capital prioritizes ${focus}, with ${provider} offering technical guidance as teams move from prototype to production.`,
    `Grants emphasize work in ${focus}, pairing funding with operator support during integration and launch on ${networkLabel(grant)}.`,
    `Funding skews toward ${focus}; accepted teams work with ${provider} on audits, deployments, and go-to-market steps.`,
    `The program weights proposals in ${focus} that show a credible path to live users on ${networkLabel(grant)}, backed by ${provider} reviewers.`,
    `Award decisions favor ${focus} initiatives where ${provider} can help with engineering reviews and ecosystem distribution.`,
    `Applicants building in ${focus} receive funding plus hands-on support from ${provider} through testnet and mainnet milestones.`,
  ]);
}

export function paraphraseBeyondCapitalParagraph(grant: GrantProgram): string {
  const name = grant.name;
  const provider = providerShort(grant);
  return pick(grant.id, [
    `Beyond funding, ${name} links recipients to ${provider} engineers, security partners, and community channels for launch support.`,
    `Recipients also get intros to ${provider}'s core dev team, audit resources, and ecosystem partners during delivery.`,
    `${provider} stays involved after approval: architecture feedback, code review, and milestone sign-off run through ${name}.`,
    `Accepted teams tap ${provider} for integration help, reviewer office hours, and coordination with ecosystem stakeholders.`,
    `Support does not end at the wire: ${name} pairs teams with ${provider} staff and partners through deployment and adoption.`,
    `Grantees receive ongoing technical checkpoints from ${provider} so mainnet launches stay aligned with network standards.`,
  ]);
}

export function paraphraseSteeringCommitteeLine(grant: GrantProgram): string {
  const name = grant.name;
  const net = networkLabel(grant);
  return pick(grant.id, [
    `Reviewers for ${name} look for proposals with measurable traction and clear utility on ${net}.`,
    `The ${name} committee funds work that ships verifiable onchain outcomes for ${net} users.`,
    `Proposals to ${name} are scored on technical feasibility, open-source plans, and fit with ${net} roadmap priorities.`,
    `${name} evaluators prioritize projects that can demonstrate adoption or infrastructure gains on ${net}.`,
    `Funding decisions for ${name} weigh execution track record and how deliverables advance ${net}.`,
  ]);
}

const BULLET_PREFIXES = [
  'Decentralized protocol engineering:',
  'Developer frameworks & SDKs:',
  'Data availability & indexing infrastructure:',
  'User-facing applications & interfaces:',
  'Architectural rigor and code quality:',
  'Clear ecosystem alignment:',
  'Team capability:',
  'Milestone feasibility:',
] as const;

const SHARED_BULLET_BODIES: Record<string, RegExp> = {
  'Decentralized protocol engineering:':
    /^Implementing secure smart contracts, state transition logic, and liquidity protocols tailored to /,
  'Developer frameworks & SDKs:':
    /^Building open-source client libraries, testing suites, local testnets, and developer documentation that streamline onboarding\./,
  'Data availability & indexing infrastructure:':
    /^Engineering high-throughput oracles, event indexers, and subgraphs for real-time protocol telemetry\./,
  'User-facing applications & interfaces:':
    /^Launching accessible frontends, decentralized identity integrations, and automated agent workflows for global users\./,
  'Architectural rigor and code quality:':
    /^Well-structured GitHub repositories featuring clean commit histories, modular contracts, and comprehensive unit tests\./,
  'Clear ecosystem alignment:':
    /^A focused value proposition that solves tangible technical bottlenecks or drives sustained transaction activity on /,
  'Team capability:':
    /^Proven track record in software engineering, cryptography, or distributed systems capable of shipping complex deliverables on schedule\./,
  'Milestone feasibility:':
    /^A well-defined work breakdown structure with concrete, verifiable acceptance criteria for each development sprint\./,
};

function paraphraseFundingBullet(id: string, bullet: string, net: string): string | null {
  const trimmed = bullet.trim();
  for (const prefix of BULLET_PREFIXES) {
    if (!trimmed.startsWith(prefix)) continue;
    const body = trimmed.slice(prefix.length).trim();
    const shared = SHARED_BULLET_BODIES[prefix];
    const isShared =
      (shared && shared.test(body)) ||
      body.includes(' tailored to ') ||
      body.includes(` on ${net}`) ||
      body.includes(` on ${net}.`);
    if (!isShared) return null;
    return pick(id, bulletVariants(prefix, net));
  }
  return null;
}

function bulletVariants(prefix: string, net: string): string[] {
  switch (prefix) {
    case 'Decentralized protocol engineering:':
      return [
        `Protocol engineering: Audited smart contracts, state logic, and liquidity modules built for ${net}.`,
        `Onchain protocols: Secure contract systems and liquidity design aimed at ${net} deployments.`,
        `Core protocol work: Smart contract suites and settlement logic targeting ${net} production use.`,
      ];
    case 'Developer frameworks & SDKs:':
      return [
        `Developer tooling: Open-source SDKs, test harnesses, local dev environments, and docs for ${net} builders.`,
        `Frameworks and clients: Libraries, CLIs, and sample apps that shorten onboarding on ${net}.`,
        `Builder kits: Testing suites, templates, and reference implementations published for ${net}.`,
      ];
    case 'Data availability & indexing infrastructure:':
      return [
        `Data layer: Oracles, indexers, subgraphs, and telemetry pipelines serving ${net} applications.`,
        `Indexing and feeds: High-throughput data services, event parsers, and oracle networks on ${net}.`,
        `Infrastructure data: Real-time indexing, oracle integrations, and analytics for ${net} protocols.`,
      ];
    case 'User-facing applications & interfaces:':
      return [
        `Applications: Wallets, frontends, identity flows, and agent tooling reachable by ${net} users.`,
        `Product surfaces: Consumer or pro interfaces, onboarding, and automation atop ${net}.`,
        `User software: Accessible apps and integrations that drive transactions on ${net}.`,
      ];
    case 'Architectural rigor and code quality:':
      return [
        `Code quality: Modular repos, test coverage, and review-ready history suitable for open-source release.`,
        `Engineering standards: Documented architectures, CI, and contract tests reviewers can verify.`,
        `Repository hygiene: Clear module boundaries, commit discipline, and automated tests in public GitHub work.`,
      ];
    case 'Clear ecosystem alignment:':
      return [
        `Ecosystem fit: A concrete problem statement tied to bottlenecks or growth on ${net}.`,
        `Network alignment: Proposals that show how deliverables unlock usage or infra gaps on ${net}.`,
        `Strategic relevance: Work that maps to published ${net} priorities rather than generic forks.`,
      ];
    case 'Team capability:':
      return [
        `Team experience: Demonstrated shipping in distributed systems, cryptography, or production web3 code.`,
        `Execution record: Engineers who have delivered complex repositories on schedule with public artifacts.`,
        `Builder track record: Prior shipped software, audits, or audits-pending work relevant to the proposal.`,
      ];
    case 'Milestone feasibility:':
      return [
        `Milestone plan: Sprint-level breakdown with verifiable acceptance criteria per tranche.`,
        `Delivery schedule: Work packages reviewers can audit independently before the next payout.`,
        `Roadmap clarity: Defined checkpoints, demo artifacts, and metrics tied to each funding gate.`,
      ];
    default:
      return [];
  }
}

const BUILDER_P1 =
  /^(.+?) is an active grant and builder initiative powered by (.+?), established to support developers, engineering teams, and researchers creating high-impact software and systems\.$/;
const BUILDER_P3 =
  /^Supported projects receive non-dilutive awards and platform support structured around milestone-based tranches sized according to project scope, paired with strategic technical reviews, integration resources, and direct access to (.+?)'s ecosystem partners\.$/;
const BUILDER_P4 =
  /^Rather than a passive grant distributor, (.+?) works closely with accepted teams across the build cycle, providing architectural advisory, code review support, and milestone governance to accelerate production delivery\.$/;
const BUILDER_DETAILS =
  /^The review committee for (.+?) allocates funding to teams advancing strategic technical priorities across (.+?)\.$/;

export function paraphraseBuilderInitiativeParagraphs(
  grant: GrantProgram,
  line: string,
): string | null {
  const id = grant.id;
  const m1 = line.match(BUILDER_P1);
  if (m1) {
    const [, name, provider] = m1;
    return pick(id, [
      `${name} is a builder grant program from ${provider} for developers, researchers, and teams shipping production software.`,
      `${provider} runs ${name} to fund engineers and researchers delivering high-impact systems in its ecosystem.`,
      `${name} backs technical teams building core software with grants and reviewer support from ${provider}.`,
    ]);
  }
  const m3 = line.match(BUILDER_P3);
  if (m3) {
    const [, provider] = m3;
    return pick(id, [
      `Awards are non-dilutive and paid in milestone tranches, with technical reviews, integration help, and partner intros from ${provider}.`,
      `Funding arrives in scope-based tranches alongside code reviews, integration resources, and access to ${provider}'s partner network.`,
      `Grantees receive staged non-dilutive support plus engineering reviews and ecosystem introductions coordinated by ${provider}.`,
    ]);
  }
  const m4 = line.match(BUILDER_P4);
  if (m4) {
    const [, provider] = m4;
    return pick(id, [
      `${provider} pairs grants with active mentorship: architecture guidance, code review, and milestone checkpoints through delivery.`,
      `Accepted teams work directly with ${provider} reviewers on design, audits, and milestone sign-off rather than grant-only disbursement.`,
      `${provider} embeds advisors in the build cycle to keep scope, security, and launch timing on track.`,
    ]);
  }
  const md = line.match(BUILDER_DETAILS);
  if (md) {
    const [, name, scope] = md;
    return pick(id, [
      `The ${name} committee funds projects that advance published technical priorities across ${scope}.`,
      `Reviewers for ${name} prioritize deliverables that strengthen ${scope} infrastructure and adoption.`,
    ]);
  }
  return null;
}

const ECOSYSTEM_P1 =
  /^(.+?) is an ecosystem grant initiative powered by (.+?), designed to accelerate the development of critical protocols, developer tooling, and decentralized applications across (.+?)\.$/;

const ECOSYSTEM_P3 =
  /^Grant capital is focused on high-priority infrastructure and use cases spanning (.+?), helping teams move rapidly from prototype to production with direct technical and distribution support from (.+?)\.$/;

const ECOSYSTEM_P4 =
  /^Beyond capital, (.+?) connects recipients with core network engineers, security auditors, and community stakeholders to ensure smooth mainnet deployment and sustained user adoption\.$/;

const ECOSYSTEM_DETAILS =
  /^The technical steering committee for (.+?) seeks proposals that deliver tangible utility and measurable onchain traction to (.+?)\.$/;

function paraphraseParagraph(grant: GrantProgram, line: string): string {
  const trimmed = line.trim();
  if (!trimmed) return line;

  if (trimmed === MILESTONE_TRANCHE_EXACT || trimmed === MILESTONE_TRANCHE_ALT) {
    return paraphraseMilestoneTrancheLine(grant.id, grant.amount);
  }

  const builder = paraphraseBuilderInitiativeParagraphs(grant, trimmed);
  if (builder) return builder;

  if (ECOSYSTEM_P1.test(trimmed)) {
    return paraphraseEcosystemOverviewLead(grant);
  }
  if (ECOSYSTEM_P3.test(trimmed)) {
    return paraphraseCapitalFocusParagraph(grant);
  }
  if (ECOSYSTEM_P4.test(trimmed)) {
    return paraphraseBeyondCapitalParagraph(grant);
  }
  if (ECOSYSTEM_DETAILS.test(trimmed)) {
    return paraphraseSteeringCommitteeLine(grant);
  }

  return line;
}

export function paraphraseGrantBoilerplate(grant: GrantProgram): { grant: GrantProgram; changed: boolean } {
  const net = networkLabel(grant);
  let changed = false;

  const sections = (grant.sections || []).map((section) => {
    const paragraphs = (section.paragraphs || []).map((p) => {
      const next = paraphraseParagraph(grant, p);
      if (next !== p) changed = true;
      return next;
    });
    const bullets = (section.bullets || []).map((b) => {
      const alt = paraphraseFundingBullet(grant.id, b, net);
      if (alt) {
        changed = true;
        return alt;
      }
      return b;
    });
    return { ...section, paragraphs, bullets };
  });

  return { grant: { ...grant, sections }, changed };
}

export function buildHowToApplyParagraphs(grant: GrantProgram): string[] {
  const host = grant.domain ? grant.domain : 'the official program site';
  const rolling = /rolling|always open|open/i.test(grant.deadline || '');
  const provider = providerShort(grant);
  const net = networkLabel(grant);
  const isBounty = /\bbounty\b/i.test(grant.name) || grant.type === 'Bounty';
  const isCredits = /credit|startup|cloud/i.test(`${grant.category} ${grant.name} ${grant.type}`);

  const lead = pick(grant.id, [
    `Start on ${grant.url}: confirm current eligibility, caps, and required documents ${provider} lists for ${grant.name}.`,
    `Read the live criteria at ${grant.url} (${host}) before you prepare materials for ${grant.name}.`,
    `Use the program URL above as the canonical source for ${grant.name} rules, benefit tiers, and intake steps.`,
  ]);

  const prepare = isBounty
    ? pick(grant.id, [
        `Review in-scope assets, severity tiers, and disclosure rules on the bounty page before you test or report.`,
        `Read the published scope, out-of-scope list, and reward table on ${grant.url}, then reproduce issues on approved environments only.`,
        `Confirm which contracts, repos, and environments qualify, and collect a minimal proof-of-concept before you file.`,
      ])
    : isCredits
      ? pick(grant.id, [
          `Gather company details, product stage, and partner referral codes ${provider} requires for startup credit applications.`,
          `Prepare incorporation proof, use-case summary, and billing account info listed on ${host} for ${grant.name}.`,
          `Check partner eligibility (accelerator, VC, or portfolio lists) and collect the documents the operator names on the live page.`,
        ])
      : pick(grant.id, [
          `Draft a short proposal with team background, scope, milestones, open-source plan, and traction metrics aligned with ${net}.`,
          `Prepare milestone definitions, delivery timeline, GitHub links, and how the build fits ${provider}'s published priorities.`,
          `Outline the problem, architecture, milestone schedule, and team track record against criteria on ${host}.`,
        ]);

  const submit = isBounty
    ? pick(grant.id, [
        `Submit findings through the operator's published disclosure portal or vendor page (for example Immunefi or HackenProof when linked).`,
        `File a report via the intake process on ${grant.url} with reproduction steps, impact analysis, and suggested remediation.`,
      ])
    : rolling
      ? pick(grant.id, [
          `Submit through the application form or contact channel on that page; ${grant.name} accepts rolling intake unless the operator posts a close date.`,
          `Send the application using the operator's published channel and watch the page for cohort-specific checklist changes.`,
          `File via the intake link on the program page; rolling cohorts may pause without updating external directories.`,
        ])
      : pick(grant.id, [
          `Submit before the posted deadline using the application channel on the program page.`,
          `File through the operator's published intake before the listed close date and keep confirmation receipts.`,
          `Use the application portal linked from ${grant.url} and respect the deadline shown there.`,
        ]);

  return [lead, prepare, submit];
}

const SHARED_BULLET_SNIPPETS = [
  'Engineering high-throughput oracles, event indexers, and subgraphs for real-time protocol telemetry.',
  'A well-defined work breakdown structure with concrete, verifiable acceptance criteria for each development sprint.',
  'Proven track record in software engineering, cryptography, or distributed systems capable of shipping complex deliverables on schedule.',
];

export function grantUsesEcosystemBoilerplate(grant: GrantProgram): boolean {
  const blob = JSON.stringify(grant.sections || []);
  if (
    blob.includes(MILESTONE_TRANCHE_EXACT) ||
    blob.includes(MILESTONE_TRANCHE_ALT) ||
    blob.includes('is an ecosystem grant initiative powered by') ||
    blob.includes('is an active grant and builder initiative powered by')
  ) {
    return true;
  }
  if (grant.category !== 'Web3 Ecosystem') return false;
  return SHARED_BULLET_SNIPPETS.some((s) => blob.includes(s));
}