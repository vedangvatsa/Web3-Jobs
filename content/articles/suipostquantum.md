---
title: "Sui says stablecoin transfers signed with post-quantum keys cost no gas"
ogTitle: "SUI SAYS POST-QUANTUM STABLECOIN TRANSFERS COST NO GAS"
description: "Sui said supported stablecoin transfers can be sent with zero gas fees when they are signed with an ML-DSA-65 post-quantum key, extending the network's gasless payments feature to quantum-resistant signatures."
image: /images/news/suipostquantum.jpg
imageCaption: "A quantum computer at Chalmers University of Technology in 2017. Photo: Anita Fors (Chalmers) via Wikimedia Commons (CC BY-SA 4.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Quantum-computer-Chalmers_2017.jpg
category: News
data-ai-hint: quantum computer
publishedDate: '2026-12-14'
lastUpdated: '2026-12-14'
---

Sui said on Dec. 13 that supported stablecoin transfers on the network carry no gas fees when they are signed with a post-quantum key. "On Sui, supported stablecoin transfers have zero gas fees, even when signed with a post-quantum key," the network's official account [wrote on X](https://x.com/SuiNetwork/status/2132228124222083441), tying the fee waiver to the quantum-resistant signing scheme the network activated on mainnet the previous week.

The post-quantum scheme is ML-DSA-65, a lattice-based signature standard published by the US National Institute of Standards and Technology as FIPS 204. It went live on Sui Mainnet on Dec. 9 under protocol version 145 at epoch 1336, [Crypto Briefing reported](https://cryptobriefing.com/sui-zero-gas-stablecoin-post-quantum-keys/), and [TokenPost](https://www.tokenpost.com/news/technology/74305) gave the same version and epoch numbers. The rollout followed a devnet deployment in October 2026 and a testnet deployment in November 2026, according to the [Sui Foundation's Dec. 9 post](https://www.sui.io/blog/post-quantum-signatures-mainnet), which said the code has been through multiple rounds of internal audits.

Post-quantum signatures are optional. The foundation's post said developers and teams who manage their own keys can rotate their authorization keys to ML-DSA-65 through address aliases, keeping the same address, the same assets and the same recovery phrase. Accounts that do nothing keep signing with their existing classical keys. The gas fee waiver applies to supported stablecoin transfers signed with the new keys, which extends a gasless transfers feature Sui has run for stablecoins since mid-2026, [Crypto Briefing noted](https://cryptobriefing.com/sui-zero-gas-stablecoin-post-quantum-keys/).

The address alias mechanism itself launched in March 2026, the foundation's roadmap shows, and it was originally built to let accounts rotate keys without creating a new account. Sui's cryptographers at Mysten Labs have worked on quantum readiness since before the network's 2023 mainnet, and the project started applying post-quantum updates in 2025, according to the foundation's post. The same post is careful about the threat itself: the quantum computing capabilities needed to break the signatures in use today remain well beyond what has been demonstrated so far.

The larger signatures are the main cost of the change. An ML-DSA-65 signature is about 3,309 bytes and a public key about 1.9 KB, both far bigger than the classical signatures wallets use today, the foundation said, adding that Sui's 128 KB transaction limit leaves room for them. Crypto Briefing put the signature size at approximately 3,309 bytes and reported that the signatures still fit within Sui's transaction size limits.

Hardware support has started to land. The foundation said FIPS 204 compatibility has been verified against hardware security module and hardware wallet vendor SDKs, and that Ledger has shipped initial ML-DSA support that works with the current implementation in both directions. For Slush, the network's own wallet, the roadmap lists developer-mode access in December 2026 and a public release planned for January 2027, when new wallets of supported types would be created with a post-quantum address by default.

The signature work is one stage of a longer plan. Wallets today rely on signature math that a sufficiently powerful quantum computer could in theory break, and ML-DSA-65 rests on a different kind of math, lattice problems, that is designed to hold up against that threat, Crypto Briefing explained. The foundation's roadmap moves to ML-DSA-44 signatures for consensus and checkpoints in February 2027, and it lists a quantum-safe zkLogin target of the first quarter of 2027. The post placed the effort against recent government guidance, noting that the NSA has urged owners, operators and vendors of national security systems to accelerate their transition to post-quantum cryptography. The foundation also said it will share initial guidance and the new SDK with custodians, wallets and exchanges that want to recognize post-quantum signatures on Sui and SUI-based assets. Consensus signatures using ML-DSA-44 are scheduled for February 2027, the plan states.
