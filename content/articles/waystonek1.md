---
title: Bitcoin developers add standalone secp256k1 to Waystone and publish three draft BIPs
ogTitle: "BITCOIN DEVELOPERS ADD STANDALONE SECP256K1 TO WAYSTONE AND PUBLISH THREE DRAFT BIPS"
description: "The Waystone team added a standalone secp256k1 option to its post-quantum Bitcoin proposal on Dec. 30 and opened three draft BIPs for review, removing the main objection from supporters of the rival Hashstone plan."
image: /images/news/waystonek1.jpg
imageCaption: "A physical Bitcoin challenge coin. Photo: Isokivi via Wikimedia Commons (CC BY-SA 3.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Bitcoin_%22challenge_coin%22.jpg
category: News
data-ai-hint: physical bitcoin coin
publishedDate: '2026-12-31'
lastUpdated: '2026-12-31'
---

Bitcoin developer Matt Corallo said on Dec. 30 that the Waystone team would add the option to use standalone secp256k1 signatures to its post-quantum proposal, and that the team published draft Bitcoin Improvement Proposals describing the consensus changes. The announcement appeared in a new thread titled "Waystone Updates" on the [Bitcoin developer forum](https://delvingbitcoin.org/t/waystone-updates/4108).

"We are adding the option to use standalone secp256k1 in Waystone and publishing BIPs which describe the full set of consensus changes required for it," Corallo wrote. He said the earlier version avoided relying on standalone secp256k1 while adding more conservative cryptography, and that disagreement remained over whether current uncertainty about secp256k1 justified excluding it entirely.

"A consensus change needs broad agreement, and an output type that requires a stronger scheme in every leaf would not have it," he wrote. "We would rather build on the existing agreement to make stronger cryptography available, strongly recommending its use in every leaf."

The change merges Waystone with a competing proposal. Waystone and Hashstone, which developer James O'Beirne posted on Dec. 19, both use a new output type called Pay-to-Merkle-Root, or P2MR. Both add SHRINCS hash-based signatures and signatures using the larger secp521r1 curve, also known as P-521. Hashstone allowed standalone secp256k1 from the start, while the Dec. 17 Waystone design by Bitcoin Core developer Pieter Wuille required every key to include a stronger scheme, [Bitcoin Magazine reported](https://bitcoinmagazine.com/news/waystone-compromise-bitcoin-post-quantum-upgrade).

O'Beirne had argued that users should stay free to choose secp256k1, which produces smaller signatures, and that keeping it would help existing wallets adopt P2MR. After the Dec. 17 design dropped a "Tripwire" mechanism from a Dec. 7 proposal by Antoine Poinsot on behalf of 10 developers, O'Beirne said the Waystone team was "doing Hashstone," [according to the report](https://bitcoinmagazine.com/news/waystone-compromise-bitcoin-post-quantum-upgrade). Hunter Beast, a coauthor of the earlier P2MR proposal BIP-360, told the publication that the two proposals "have converged on basically the same proposal at a high level."

The Waystone team opened three pull requests on GitHub on Wednesday covering Wayscript, Waystone and Schnorr Signatures for secp521r1, the [announcement](https://delvingbitcoin.org/t/waystone-updates/4108) states. The Waystone BIP says it replaces BIP-360, and the authors asked the Bitcoin development mailing list for further review. The P-521 signature BIP is marked preliminary draft and warns that the specification may still change in incompatible ways, [the report noted](https://bitcoinmagazine.com/news/waystone-compromise-bitcoin-post-quantum-upgrade). The draft Waystone BIP says wallets could move to outputs relying only on SHRINCS signatures without waiting for another soft fork, while an ecosystem-wide migration to post-quantum cryptography is beyond its scope. GitHub reviewer conduition objected to how Wayscript defines combinations of signature schemes and disputed its calculation of the cost of verifying SHRINCS signatures, [the report added](https://bitcoinmagazine.com/news/waystone-compromise-bitcoin-post-quantum-upgrade).

The updated proposal still leaves activation undecided. The Waystone BIP leaves the mechanism and parameters for activating the soft fork for a later date and warns users not to send funds to P2MR outputs before activation, because Bitcoin's current rules do not require a signature to spend them, [Bitcoin Magazine wrote](https://bitcoinmagazine.com/news/waystone-compromise-bitcoin-post-quantum-upgrade). A separate draft on P-521 signatures says the larger curve is still not secure against quantum computers, leaving SHRINCS as the option designed to withstand them.

Corallo wrote that recent findings, including claims of subexponential algorithms for the elliptic curve discrete logarithm problem, justified moving to more conservative cryptography, while saying there was "no need to panic" because known algorithms do not beat the 128-bit security level for secp256k1 and have no practical impact. He ruled out freezing coins or disallowing transactions, saying such steps would undermine Bitcoin's value proposition.

Early replies to the update were supportive. Developer zkchesterton called it a cACK, and pseudonymous developer Specter1 thanked the team while urging wallet developers to keep standalone secp256k1 behind advanced settings so new users do not select it by default. Adam Back, a Blockstream co-founder, wrote that a flag and a recognizable address excluding secp256k1 would still be a useful communication tool. Corallo replied that he continued to think building new wallets secured solely by 256-bit elliptic curves would be a mistake, but that this was a separate question from whether P2MR should include a secp256k1-only option today.
