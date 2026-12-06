---
title: "Ethereum developers drop FOCIL from Hegotá upgrade as post-quantum work takes priority"
ogTitle: "ETHEREUM DROPS FOCIL FROM UPGRADE"
description: All six execution-client teams backed removing the censorship-resistance feature from the Hegotá upgrade on the Dec. 3 core developers call, with formal sign-off deferred to the consensus layer on Dec. 17.
image: /images/news/focildrop.jpg
imageCaption: "A quantum computing keynote at Devcon 18 in February 2023. Photo: Benoît Prieur (CC0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Devcon_18_100%25_quantique_(f%C3%A9vrier_2023)_-_keynote_de_Vivien_Londe_(Microsoft)_-_2.jpg
category: News
data-ai-hint: quantum computing conference keynote
publishedDate: '2026-12-06'
lastUpdated: '2026-12-06'
---

Ethereum's six execution-client teams agreed on Dec. 3 to remove FOCIL, the censorship-resistance feature that had been set to headline the consensus layer of the upcoming Hegotá upgrade, so the fork can center on post-quantum security. The decision still needs formal ratification from consensus-layer developers on Dec. 17.

FOCIL, short for Fork-Choice Enforced Inclusion Lists and formally EIP-7805, would have assigned a rotating committee of 16 validators to build lists of transactions that block builders must include, limiting how much discretion builders have over what enters a block. The committee would be chosen pseudorandomly for each block slot, drawing on its own view of the mempool, and builders that ignore the lists would risk having their blocks rejected under amended fork-choice rules. Geth, Nethermind, Besu, Erigon, ethrex and Reth all backed the removal on All Core Devs Execution call #250, [Crypto Briefing reported](https://cryptobriefing.com/ethereum-teams-back-removing-focil-hegota/), which is every execution client currently running on the network.

Thomas Thiery and Jihoon Song, the co-champions of the proposal, withdrew their support on the same call. "Today we have decided to withdraw our support for FOCIL as a headliner for Hegota," Thiery said, according to a [transcript of the call](https://eipsinsight.com/calls/acde/250). Thiery's reasoning had little to do with FOCIL's design. He pointed to advances in AI-driven mathematical research and what he described as classical attacks on the elliptic-curve cryptography that Ethereum and Bitcoin rely on, and asked developers to accelerate work toward a post-quantum environment. Ben Adams of Nethermind said the feature's complexity was too high, and an Erigon developer had written on the [Ethereum project's GitHub](https://github.com/ethereum/pm/issues/2316) before the call that "FOCIL in its current form is not ready for Hegotá."

Justin Drake, a researcher at the Ethereum Foundation, said in an [interview with Unchained](https://unchainedcrypto.com/ethereum-developers-shelve-censorship-resistance-feature-as-post-quantum-work-takes-over/) recorded on Dec. 4 that removing a feature already promoted as a fork's headliner has "never been done in the history of Ethereum governance." He predicted Hegotá will "essentially only have things that are relevant to" the post-quantum push, "and same for the fork after that" if a second fork is needed. Drake said that push is now the only priority. He has said publicly that an AI system found an improved attack on the curve used by Ethereum and Bitcoin, though no AI laboratory has confirmed the claim and the attack's runtime has not been made public. On the call he described a "classical attack, so no quantum computer required on elliptic curves."

The backdrop is a Dec. 2 joint statement from the National Security Agency, the Cybersecurity and Infrastructure Security Agency and the Office of the National Cyber Director saying recent advances in cryptographic research do not present "an immediate and widespread threat," while still urging faster upgrades. The Ethereum Foundation had already [reordered its priorities](https://unchainedcrypto.com/ethereum-foundation-puts-quantum-and-ai-threats-first-doubles-its-protocol-security-team/) in November to put quantum and AI threats first and double its protocol security team.

## What remains in the fork

Because FOCIL touches both the execution and consensus layers, its formal removal goes to the consensus-layer call scheduled for Dec. 17, where eight proposals including FOCIL are back under review and developers also aim to settle Hegotá's overall scope. The leaner post-quantum package centers on Frame Transactions, or EIP-8141, which let each account set its own approval rules so it can migrate to quantum-resistant signatures. Ansgar Dietrichs, who chairs the execution-layer calls, floated March or April as a window for a smaller upgrade, but no date was agreed, Crypto Briefing noted.

FOCIL is not off Ethereum's research agenda. Nothing in the Dec. 3 discussion suggested the idea itself had been abandoned; the teams deferred final authority to the consensus layer, which still has to sign off for the removal to become official.

Glamsterdam, the upgrade due before Hegotá, is still first in line, with developers proposing Jan. 26 for mainnet activation if its Hoodi testnet fork on Dec. 15 goes cleanly. Hegotá's own launch window remains unsettled, with developers debating a March or April launch against a June or July one, Unchained reported. Developers aim to lock in the fork's contents at the Dec. 17 consensus call.
