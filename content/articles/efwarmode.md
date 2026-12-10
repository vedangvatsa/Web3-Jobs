---
title: Ethereum Foundation puts every team on quantum defense
ogTitle: "ETHEREUM FOUNDATION DECLARES WAR MODE ON QUANTUM THREAT"
description: The foundation called post-quantum and post-AI security its top priority for all staff and said it favors a first-quarter 2027 mainnet release of the Hegotá upgrade.
image: /images/news/efwarmode.jpg
imageCaption: "Vitalik Buterin speaking at TechCrunch London in 2015. Photo: John Phillips via Wikimedia Commons (CC BY 2.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Vitalik_Buterin_TechCrunch_London_2015.jpg
category: News
data-ai-hint: conference speaker on stage
publishedDate: '2026-12-10'
lastUpdated: '2026-12-10'
---

The Ethereum Foundation said on Dec. 8 that defending the network against quantum computers and AI-driven cryptanalysis is now the top priority for every employee, "even at the expense of progress on other roadmaps and internal initiatives." The organization wrote in a [blog post](https://blog.ethereum.org/2026/12/08/pqai-2) that "until Ethereum is post-quantum on Mainnet, the EF is in war mode."

The foundation said it favors releasing Hegotá, the upgrade scheduled to follow Glamsterdam, on mainnet in the first quarter of 2027. That release would deliver what the post called full in-protocol security against quantum and AI attacks on the execution layer, which handles transactions and smart contracts. Consensus-layer protection is not covered by the date. The foundation said paths to securing the consensus layer in the same quarter are "currently being explored," with a full proposal expected on All Core Devs in the near future.

The target pulls the schedule forward. Ethereum's upgrade roadmap, updated in October, had pointed to the second quarter of 2027 for Hegotá, [Decrypt reported](https://decrypt.co/384923/ethereum-foundation-war-mode-quantum-threat-2027-upgrade). In September the foundation's protocol team set a December 2029 deadline for making Ethereum's execution, consensus and data layers quantum-resistant, according to [Cointelegraph](https://cointelegraph.com/news/ethereum-foundation-declares-post-quantum-war-mode), and by Dec. 2 the foundation was advocating full post-quantum security before the end of 2027.

Hegotá would introduce Frame Transactions, defined in [EIP-8141](https://eips.ethereum.org/EIPS/eip-8141), letting accounts set their own transaction verification rules instead of relying on one fixed signature system. That gives wallet developers room to adopt quantum-resistant signatures, Decrypt noted, but users would still need to migrate their accounts; installing the upgrade would not automatically make existing wallets safe.

The urgency comes from a threat picture that has shifted faster than the roadmap. No quantum computer capable of breaking the elliptic-curve cryptography protecting user keys exists today, but moving an entire financial ecosystem to a new cryptographic standard takes far longer than building the machine, Decrypt observed. The foundation also worries about attacks that need no quantum hardware at all: it wrote in November that advances in artificial intelligence could uncover weaknesses in the mathematical assumptions underpinning current security. US government agencies warned on Dec. 2 that AI researchers had uncovered weaknesses in some of the cryptography used across the internet, Cointelegraph reported, and Ethereum launched its largest post-quantum testnet the following day to check whether the network can process quantum-resistant validator signatures without slowing block finalization.

A nearer milestone is days away. Parameters for leanSPHINCS and leanXMSS, two hash-based signature schemes, "will have had their parameters frozen" within days, the post said, so wallets and applications can start building broader post-quantum support. Several development networks are already running. hegota-devnet-0 implements the upgrade's security features, Daisugi prototyped quantum-safe user transactions on top of EIP-8141, and pq-devnet-1 tested replacing validators' BLS signatures with hash-based XMSS signatures.

Users do not have to wait for the upgrade to reduce exposure. The post pointed to "bunker mode," a term coin by foundation researcher Justin Drake that uses a fresh address with every spend so public keys stay hidden, and said teams are building post-quantum smart accounts through ERC-4337. [Unchained reported](https://unchainedcrypto.com/ethereum-foundation-puts-all-hands-on-quantum-and-ai-security-eyes-q1-2027-upgrade/) that Drake previewed the shift days before the post, saying in an earlier conversation that the effort had been "the number one priority" and that "now PQAI is the only priority."

The foundation does not set fork dates on its own; core developers decide them on the All Core Devs calls, Unchained noted. Ethereum's core developers were [scheduled to discuss Hegotá](https://github.com/ethereum/pm/issues/2322) on Thursday, and the first-quarter mainnet release remains a target rather than a confirmed date. The blog post named no specific attack behind the urgency. Unchained reported that Drake said last week that AI had surfaced a better way to break the elliptic curve shared by Ethereum and Bitcoin, and that no AI lab has confirmed the finding.
