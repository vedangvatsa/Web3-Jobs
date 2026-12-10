---
title: "Google researchers model 21-second quantum attack on Bitcoin keys"
ogTitle: "GOOGLE PAPER MODELS 21-SECOND BITCOIN KEY ATTACK"
description: A Google Quantum AI and KTH paper posted Dec. 8 estimates that 13 networked quantum computers could recover a Bitcoin private key in about 21 seconds, though the required machines do not exist.
image: /images/news/quantumattack.jpg
imageCaption: "A D-Wave quantum computer photographed in 2009. Photo: Steve Jurvetson via Wikimedia Commons (CC BY 2.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Quantum_Computing_for_Google_Goggles_(4171280876).jpg
category: News
data-ai-hint: quantum computer hardware
publishedDate: '2026-12-10'
lastUpdated: '2026-12-10'
---

Researchers at Google Quantum AI and Sweden's KTH Royal Institute of Technology posted a paper to arXiv on Dec. 8 estimating that a fleet of up to 13 quantum computers linked through a quantum network could recover a Bitcoin private key in roughly 21 seconds. The authors, Tanuj Khattar, Adam Zalcman, Martin Ekerå, Ryan Babbush and Craig Gidney, describe the result as a resource estimate on paper rather than a working attack, and the machines the scenario requires are not known to exist.

The [paper](https://arxiv.org/abs/2612.13694), titled "Quantum attacks on elliptic curve cryptography within the block times of most cryptocurrencies," targets secp256k1, the elliptic curve Bitcoin uses to sign transactions. It finds that 13 machines joined by a quantum network, or 37 joined by ordinary classical links, can cut private-key recovery down to about 21 seconds on a fast-clock superconducting architecture. That cuts the post-key phase of Shor's algorithm, which begins once a public key appears, to a single windowed group operation across the fleet.

Speed matters for the class of attacks the authors call on-spend attacks, in which an attacker reads the public key exposed by a pending transaction and races the block that would confirm it. Under the model, the chance of recovering a Bitcoin key before confirmation climbs from about 61% to about 96%. [Decrypt reported](https://decrypt.co/384889/google-13-quantum-computers-crack-bitcoin-21-seconds) that the same paper puts Litecoin's odds at 87.0%, up from 14.2%, and Dogecoin's at 70.6%, up from 0.8%. For Ethereum the authors put the figure at 9.8% from a base of 0.0% and write that the result, for the first time, brings the specter of on-spend attacks to Ethereum.

A single primed quantum computer, one that has already run the part of the calculation that does not depend on the target key, needs about 292 seconds once a public key shows up, according to the paper's benchmark from earlier work. [Unchained calculated](https://unchainedcrypto.com/google-paper-estimates-networked-quantum-computers-could-recover-bitcoin-keys-in-21-seconds/) that the distributed 21-second figure is roughly 14 times faster. The authors add that the primed state may be re-used against many distinct private keys one at a time, each hit costing only the post-key phase.

The hardware does not exist. "The paper is a theoretical resource estimate that includes no new machine or experiment, and nothing changes for Bitcoin today," the Bitcoin Security Consortium [said on X](https://x.com/BTCconsortium/status/2130620752671949267) on Dec. 9. The group added that not even one machine of the modeled kind is known to exist today and that most expert estimates do not expect one before the 2030s. The 13-machine route also depends on quantum networking, which the authors call an unresolved technological challenge for superconducting designs in particular; falling back to conventional networking needs almost three times as many machines.

Developers are already writing the defenses. Nine Bitcoin developers, including Pieter Wuille and Matt Corallo, [pledged on Dec. 3](https://unchainedcrypto.com/pieter-wuille-and-eight-other-bitcoin-developers-plan-quantum-safe-signature-drafts-by-january/) to make post-quantum signatures their top priority and set the end of January 2027 as the target for draft proposals. On Dec. 7 the same group, joined by a tenth developer, published a design built around SHRINCS, a hash-based scheme, and no spending path in it relies on secp256k1 alone. Jameson Lopp, chief security officer at Casa, told Unchained that he expected a new scheme to be accepted and implemented before elliptic curves are broken in practice, but said wallets, hardware makers and payment processors would all have to support the change before users could move their coins, a stage he expected to take many years.

[Decrypt noted](https://decrypt.co/384889/google-13-quantum-computers-crack-bitcoin-21-seconds) that companies including BlackRock, Coinbase and Galaxy have already backed efforts to accelerate Bitcoin's transition toward quantum-resistant cryptography, and that developers are exploring hash-based signatures, which rest on different mathematical principles and are not vulnerable to the attack described in the paper. The consortium likewise pointed to hash-based post-quantum signatures as Bitcoin's long-term answer.

A Dec. 8 edit to the [design post](https://delvingbitcoin.org/t/design-for-a-bitcoin-cryptography-upgrade/3338) added optional hybrid signatures that pair secp256k1 with P-521, another elliptic curve, or with both SHRINCS and P-521.
