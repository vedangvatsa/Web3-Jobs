---
title: Ethereum Foundation says BN254 curve is insecure, tells Tornado Cash users to withdraw
ogTitle: "EF FLAGS BN254 AS INSECURE, URGES TORNADO CASH WITHDRAWALS"
description: Ethereum Foundation researchers Justin Drake and Antonio Sanso wrote on Dec. 6 that the BN254 curve should be treated as insecure against classical attackers and advised Tornado Cash users to withdraw calmly over the coming weeks.
image: /images/news/efbn254.jpg
imageCaption: "Vitalik Buterin speaking at TechCrunch Disrupt London 2015. Photo: John Phillips via Wikimedia Commons (CC BY 2.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Vitalik_Buterin_TechCrunch_London_2015.jpg
category: News
data-ai-hint: conference speaker ethereum
publishedDate: '2026-12-07'
lastUpdated: '2026-12-07'
---

Ethereum Foundation researchers Justin Drake and Antonio Sanso published a security warning on Dec. 6 saying the BN254 elliptic curve, which underpins Tornado Cash and other zero-knowledge systems, must now be treated as insecure. "BN254 should now be treated as insecure, including against classical, non-quantum attackers," the pair wrote in the [foundation post](https://blog.ethereum.org/2026/12/06/bn254-security-warning), widening the risk beyond the quantum-computing fears that have roiled crypto markets all week.

The warning stops short of any threat to Ethereum's base layer. "Ethereum L1 is not at risk. ETH and tokens held in ordinary wallets are not affected and need no action," the post states. The exposure sits with applications that verify proofs on BN254, above all the Tornado Cash mixer, where a break in the curve's math could let an attacker forge withdrawals. No theft has been reported.

The researchers told Tornado Cash users to move their funds "over the coming weeks" and to avoid panic. Withdrawal is one transaction per deposit, they wrote, and users should send funds to a wallet they control, use a fresh address for each withdrawal, and never share the note that serves as the key to a deposit. They also warned to expect fake sites and fake recovery services that ask for that note.

[Decrypt reported](https://decrypt.co/384656/tornado-cash-users-told-to-calmly-withdraw-as-ethereum-foundation-flags-bn254-flaw) that the post did not say how the weakness was found. Decrypt also noted that other privacy tools including Railgun and Privacy Pools depend on BN254 and that rollups, bridges and apps using BN254 proofs should re-examine their defenses, while most Ethereum applications remain unaffected.

The stakes for the mixer are large. [BeInCrypto estimated](https://beincrypto.com/why-ethereum-foundation-tornado-cash-withdraw/) that about $490 million sits in Tornado Cash pools that users are being told to exit. No one can pause or change those pools, so withdrawal is the only fix available to depositors. On the risk itself, the report quoted Justin Drake as saying, "Assume it is cooked, i.e. practical attacks are within reach of well-resourced adversaries." RAILGUN and Privacy Pools use the same curve and hold roughly $97 million between them, per DefiLlama, and RAILGUN can still be upgraded through a token-holder vote while Tornado Cash cannot. A failure of the curve's math could let an attacker fake withdrawals and drain the pools, the report said, and neither Drake nor the foundation named a specific attacker or an attack cost.

Linea, an Ethereum layer 2 network, [said on X](https://x.com/LineaBuild/status/2129588252923277581) that a forged BN254 proof alone cannot finalize its state. The Ethereum Foundation's own account had [posted the warning](https://x.com/ethereumfndn/status/2129579712187949567) earlier on Dec. 6 with the same guidance to withdraw calmly. BN254 is an elliptic curve that zero-knowledge protocols use to verify proofs, and the foundation's notice applies to its use across Ethereum and other networks, not only to the mixer.

Users were told to enter their deposit note only into a Tornado Cash interface they trust, since fake recovery services were expected to proliferate in the weeks after the warning. Decrypt also recorded that Ethereum co-founder Vitalik Buterin had flagged privacy tools as a weak point days earlier, tweeting on Dec. 3 that "Privacy is one thing that will take longer to make quantum-safe" and suggesting that users keep less money in quantum-vulnerable pairing-based privacy protocols until proofs cost less gas to verify.

The timing puts the notice four days after the US National Security Agency [urged national security system operators on Dec. 2](https://beincrypto.com/why-ethereum-foundation-tornado-cash-withdraw/) to speed up their switch to post-quantum cryptography, citing discoveries that AI companies had shared with the government. A joint statement with the White House [said](https://beincrypto.com/why-ethereum-foundation-tornado-cash-withdraw/) those advances posed no immediate, widespread threat, while Anthropic and OpenAI had [said a day earlier](https://decrypt.co/384656/tornado-cash-users-told-to-calmly-withdraw-as-ethereum-foundation-flags-bn254-flaw) that weaknesses their models found in internet cryptography did not present an immediate threat and did not name the affected systems. BeInCrypto reported that Aerugo, an Ethereum Foundation team member, said on Dec. 6 that the organization now ranks work toward quantum- and AI-resistant cryptography above its other roadmaps. Aerugo wrote that recent disclosures mean the Ethereum community must further accelerate its transition, regardless of the precise nature of the threats.
