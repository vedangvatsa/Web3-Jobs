---
title: StarkWare proposes a quantum-safe Starknet L1 vault to replace Ethereum settlement
ogTitle: "STARKWARE PROPOSES QUANTUM-SAFE STARKNET L1 VAULT"
description: StarkWare pitched a transfers-only base chain secured by hash functions that would hold STRK and take over settlement from Ethereum, with a holder vote and a first-quarter 2027 mainnet target.
image: /images/news/starknetvault.jpg
imageCaption: "A quantum computer at Chalmers University of Technology in Gothenburg, Sweden, in 2017. Photo: Anita Fors (Chalmers) via Wikimedia Commons (CC BY-SA 4.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Quantum-computer-Chalmers%202017.jpg
category: News
data-ai-hint: quantum computer laboratory
publishedDate: '2026-12-06'
lastUpdated: '2026-12-06'
---

StarkWare proposed on Dec. 3 a new base blockchain beneath Starknet that would hold the network's STRK token and settle its transactions in place of Ethereum, according to a press release the company shared with [Unchained](https://unchainedcrypto.com/starkware-proposes-a-post-quantum-vault-chain-under-starknet-targets-mainnet-in-early-2027/). The plan arrives as a vision paper from chief executive Eli Ben-Sasson titled "Starknet L1: Safe Ground for Money," and it rests the chain's security only on hash functions rather than the elliptic-curve signatures used across most of crypto today.

The company calls the network Starknet L1 and compares it to a "vault." It would handle transfers only, with no smart contracts, starting with STRK and possibly other assets later, while the existing Starknet network and its applications keep running as a layer above it. [Onchainbeat](https://onchainbeat.com/news/2026/12/starkware-plans-quantum-safe-starknet-l1-to-hold-strk/) reported that the company announced the work in an X post on Dec. 3 and that the paper sets a mainnet target of the first quarter of 2027.

Ben-Sasson framed the design as a response to a changing threat. "For centuries, you could fit a lock to money and forget about it," he said in the release. "That era is over. Now you need a vault whose locks can be changed safely when one breaks, without anyone holding the keys."

The release says the base chain would have no network-wide pause button and that StarkWare itself would have no way to freeze or seize a holder's coins. Holders could set a delay on withdrawals and, alone or through a guardian, cancel a bad transaction before that window closes. New signature schemes could be added through upgrades, but old ones could not be taken away, the company said.

The schedule runs through code, a paper and a vote. StarkWare said it would publish initial open-source code the following week, then technical posts and a white paper, after which STRK holders would vote on the final design. A public testnet would come before mainnet, and the company is aiming for the first quarter of 2027. The release describes every date as a target. Moving today's Starknet onto the new chain would follow the vote and depends on its outcome. StarkWare and the Starknet Foundation have said they will sit out the vote with their own tokens, while noting that Ben-Sasson, the company and the foundation all hold STRK.

The paper lists four design rules, Onchainbeat reported: the base layer holds and moves assets while apps run above it, users choose how long a transaction waits before it becomes final, the network supports several signature schemes so holders can switch if one is threatened, and security teams could send alerts that users decide whether to receive. The report said the pitch addresses the fact that Starknet records its final settlement on Ethereum today, so the cryptography behind that settlement changes only when Ethereum changes it, and that a separate base layer would let Starknet act on its own schedule while giving holders time to move funds while their current signatures are still safe.

The proposal extends a process that started in October, when Ben-Sasson raised the idea of Starknet becoming a layer 1 of its own. A non-binding poll of STRK stakers and delegators closed Oct. 22 with 93.52% of voting power in favor of researching the move, a result StarkWare detailed in [a post on its own blog](https://starkware.co/blog/whats-next-following-the-starknet-l1-vote/) and both reports cite. StarkWare and the Starknet Foundation began joint work at that point without approving a transition.

StarkWare tied the timing to [Dec. 2 guidance from the NSA](https://unchainedcrypto.com/bitcoin-plunges-10-as-nsa-big-tech-urge-quantum-proof-encryption/) telling owners and operators of national security systems to speed up their move to post-quantum cryptography. Onchainbeat noted that a hard cap on STRK supply appears in the vision paper without a figure, and that new issuance would decline over time toward it.

Key details remain unpublished. StarkWare has not said how the chain would reach consensus, how assets would move between the two layers, or how the token economics would work, and the release leaves the size of the hard cap unnamed. [Google researchers estimated in March](https://research.google/blog/safeguarding-cryptocurrency-by-disclosing-quantum-vulnerabilities-responsibly/) that fewer than 500,000 physical qubits could break 256-bit elliptic-curve cryptography, and no such machine has been built. Until the code is public, the design is the company's own account of a chain that does not yet exist.
