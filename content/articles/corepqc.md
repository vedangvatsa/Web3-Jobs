---
title: Nine Bitcoin developers set end-of-January target for post-quantum signature proposals
ogTitle: "BITCOIN DEVELOTERS TARGET JANUARY FOR POST-QUANTUM PROPOSALS"
description: Nine Bitcoin developers, including Matt Corallo and Pieter Wuille, called post-quantum signatures their top priority in a Dec. 3 statement and said they plan to draft the proposals by the end of January 2027.
image: /images/news/corepqc.jpg
imageCaption: "An IBM quantum computer on display at the ITU World Telecom Standardization Assembly in Delhi in 2024. Photo: Dev Jadiya via Wikimedia Commons (CC BY-SA 4.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:IBM_Quantum_Computer_Demo_at_ITUWTSA_2024%2C_Delhi_1.jpg
category: News
data-ai-hint: quantum computer demonstration
publishedDate: '2026-12-06'
lastUpdated: '2026-12-06'
---

Nine prominent Bitcoin developers signed a joint statement on Thursday making the availability of post-quantum signatures in Bitcoin their top priority, and they plan to draft a set of proposals by the end of January 2027, [Bitcoin Magazine reported](https://bitcoinmagazine.com/news/bitcoin-developers-post-quantum-signatures).

The statement was posted on X by Matt Corallo at 4:15 p.m. ET and published minutes later on a public Bitcoin developer forum by Pieter Wuille, a co-author of the Schnorr and Taproot upgrades. Corallo's post drew more than 315,000 views within two hours. The signers are Antoine Poinsot, Cory Fields, Greg Sanders, Jonas Nick, Corallo, Michael Ford, Murch, Wuille and Tim Ruffing, and they wrote that they "sign as individuals and do not speak for any organizations or projects." The group includes Block engineer Corallo and Blockstream researcher Nick, [among other established members of the Bitcoin development community](https://cryptobriefing.com/bitcoin-core-devs-accelerate-post-quantum-upgrade-plans/).

"We are making the availability of post-quantum signatures in Bitcoin our top priority," the developers wrote. The proposals would introduce a quantum-resistant signature scheme, add support for it in Bitcoin Script and create at least one new transaction output type, allowing Bitcoin transactions to rely less on elliptic curve cryptography, Corallo said in the statement, according to [Crypto Briefing](https://cryptobriefing.com/bitcoin-core-devs-accelerate-post-quantum-upgrade-plans/).

The group tied the faster timeline directly to developments earlier in the week. "Recent events, including the discoveries referred to by the US government on December 2nd, raise the priority of this work and accelerate its timeline," they wrote. The statement landed a day after the Office of the National Cyber Director, the NSA and CISA urged a faster move to post-quantum cryptography, citing AI-driven discoveries that affect some cryptography in use today, as Bitcoin Magazine detailed.

The developers were careful not to add to market fears. "We are not aware of any concrete attacks, and have no non-public information, but feel the time to act is now," they wrote. Bitcoin signatures today use elliptic curve cryptography over the secp256k1 curve. Existing quantum proposals remain drafts, including BIP-360, which proposes a new output type called Pay-to-Merkle-Root, and BIP-361, which lays out a phased sunset of legacy signatures.

Murch, who also shared the statement on a Bitcoin forum, said in a reply that the group is "looking at integrating a hash-based signature scheme." Hash functions already underpin much of Bitcoin's security, which is why many developers see them as the conservative choice. Murch added that the developers do not know more details about the government's findings, but that the Dec. 2 events "appear to be implying that there may be a newly discovered reduction in security of some elliptic curves or ECC in general." He said he was not aware of any post-quantum concerns for seed phrases, since key derivation from a mnemonic uses hashes.

Corallo advised wallet and custody providers to examine support for tapscript signing paths and the integration of SLH-DSA, Crypto Briefing reported. Its account said work on post-quantum signatures had been underway for some time, with draft Bitcoin Improvement Proposals and upgrade paths already discussed, and that the findings referenced by the U.S. government on Dec. 2 prompted the group to treat the effort as more urgent.

Adoption will not be the signers' decision alone. "These proposed changes will be reviewed in public and their adoption will depend on Bitcoin's users like any other proposal," they wrote. The statement came the same day Coinbase chief executive Brian Armstrong declared a "Code Red" to speed up the exchange's post-quantum protections, while saying there was no immediate threat, Bitcoin Magazine noted.

Reaction was quick. Cardano founder Charles Hoskinson posted, "Now let them explain how to protect Satoshi's coins." Bitwise chief executive Hunter Horsley called the statement "excellent" and said Corallo is a longstanding and widely respected bitcoin developer, and ShapeShift founder Erik Voorhees wrote, "Don't bet against antifragile decentralized systems." Developers behind Ethereum, Solana, BNB Chain, Avalanche, Starknet and Zcash have advanced post-quantum plans in recent days, and Algorand's native Falcon-1024 post-quantum accounts have been live on mainnet since August 2026 ([report](https://cryptobriefing.com/bitcoin-core-devs-accelerate-post-quantum-upgrade-plans/)).
