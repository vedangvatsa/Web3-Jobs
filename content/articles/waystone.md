---
title: Bitcoin developers publish Waystone proposal dropping Tripwire
ogTitle: "BITCOIN DEVELOPERS PUBLISH WAYSTONE PROPOSAL DROPPING TRIPWIRE"
description: "Pieter Wuille and co-authors published Waystone, a revised Bitcoin cryptography proposal that removes the Tripwire rule and excludes standalone secp256k1 signatures."
image: /images/news/waystone.jpg
imageCaption: "A physical Bitcoin challenge coin. Photo: Isokivi via Wikimedia Commons (CC BY-SA 3.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Bitcoin_%22challenge_coin%22.jpg
category: News
data-ai-hint: physical bitcoin coin
publishedDate: '2026-12-21'
lastUpdated: '2026-12-21'
---

Bitcoin Core developer Pieter Wuille published a revised cryptography proposal called Waystone on a Bitcoin developer forum on Dec. 17, removing a mechanism known as the Tripwire that had drawn objections from other developers. The update replaces a Dec. 7 design from Antoine Poinsot and nine other developers.

"The most important change is the removal of Tripwire and expected disabling," Wuille wrote in the [forum post](https://delvingbitcoin.org/t/waystone-bitcoin-cryptography-upgrade-proposal/3789). "We received a lot of push-back on this approach, and a migration like this cannot go anywhere without consensus and adoption, so we are dropping that aspect." [Unchained reported](https://unchainedcrypto.com/bitcoin-cryptography-upgrade-sheds-tripwire-in-waystone-rewrite/) that the earlier rule would have cut off coins locked with the P-521 elliptic curve if that curve were ever broken, unless they also carried a key for SHRINCS, a hash-based signature scheme.

With the rule removed, backup SHRINCS branches "will no longer be required, though they will still be possible," [the proposal](https://delvingbitcoin.org/t/waystone-bitcoin-cryptography-upgrade-proposal/3789) states. Wuille said the change "prioritizes the ease of adoption of secp521r1 (optionally combined with secp256k1), at the expense of complicating a potential future migration to even stronger cryptography." The authors wrote that recent developments calling the security of smaller elliptic curves into question justified that choice.

Waystone would add a new output type called Pay-to-Merkle-Root, based on BIP-360, with addresses beginning "bc1z." Coins could be locked with P-521 Schnorr signatures, SHRINCS signatures or a hybrid of the two. Any of those could also be paired with a secp256k1 key and signature. The proposal leaves out standalone secp256k1, ECDSA and lattice-based schemes such as ML-DSA.

P-521 signatures would be 131 bytes, while SHRINCS signatures would range from 548 bytes to 5,777 bytes, [Decrypt reported](https://decrypt.co/385362/bitcoin-developers-drop-tripwire-in-revised-quantum-era-upgrade-plan-dubbed-waystone). The authors wrote that a proposal meant to introduce stronger cryptography "would fail at its goal if broad adoption of it would still not reduce reliance on 256-bit ECC." Under the design, an address starting with "bc1z" would signal funds are "safe against a weakened secp256k1."

The proposal says P-521 is the largest standardized prime-field elliptic curve and that recent discoveries about the origins of its parameters made it unlikely they were chosen with intentional weaknesses. The authors also rejected a Taproot construction because Segwit limits witness programs to 40 bytes and the design does not offer standalone secp256k1 signatures. Using longer witness programs would require a hard fork or a new Segwit-like soft fork, [the proposal](https://delvingbitcoin.org/t/waystone-bitcoin-cryptography-upgrade-proposal/3789) states. It also explains why the authors did not choose ML-DSA or another standardized post-quantum system: the recent breakthrough in lattice-based cryptography and the relative youth of non-hash-based systems raised concern that parameters picked today might not hold up.

BIP-360 is merged as a draft, while the pull request adding SHRINCS as BIP-363 remains open and unmerged, [Bitcoin Magazine reported](https://bitcoinmagazine.com/news/utxo-management-says-dropping-the-tripwire). Nine developers pledged on Dec. 3 to deliver quantum-resistant signature drafts by the end of January 2027, a target the proposal describes as a goal rather than a promise. No activation timeline has been set.

Forum replies were largely supportive, with several developers objecting to the exclusion of standalone secp256k1. Ben Carman wrote that he fully supported the proposal. Co-author Antoine Poinsot said on X that he still believed expected disabling would be preferable but that rough consensus on moving off secp256k1 should come first, [Unchained reported](https://unchainedcrypto.com/bitcoin-cryptography-upgrade-sheds-tripwire-in-waystone-rewrite/). Dario Nakamoto called steering users away from standalone secp256k1 "wallet policy, not consensus," and developer Marko Vukolic suggested a separate "bc1k" address type for that use.

UTXO Management, an investment firm affiliated with Bitcoin Magazine's parent company BTC Inc., published an [analysis](https://bitcoinmagazine.com/news/utxo-management-says-dropping-the-tripwire) on Dec. 18 calling the revision "the best quantum news we've had this month." The firm said dropping the Tripwire made the plan easier to support and that it opposes freezing coins except as a last resort. Bitcoin Magazine disclosed that UTXO Management is affiliated with Nakamoto Inc., which owns BTC Inc.

Wuille wrote that the name describes a stone by a road that marks the route and how far a traveler has come. "We are taking one step on Bitcoin's path to stronger cryptography, but it is likely not the last," he wrote in the [proposal thread](https://delvingbitcoin.org/t/waystone-bitcoin-cryptography-upgrade-proposal/3789).
