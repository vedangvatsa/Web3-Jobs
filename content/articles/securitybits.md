---
title: Vitalik Buterin pitches 160-bit security as Ethereum's long-term target
ogTitle: "VITALIK BUTERIN PITCHES 160-BIT SECURITY AS ETHEREUM'S LONG-TERM TARGET"
description: Buterin argued Ethereum should settle on 160 bits of security instead of 128, citing AI-driven cryptanalysis and a coming upgrade to hash-based signature parameters.
image: /images/news/securitybits.jpg
imageCaption: "Vitalik Buterin speaking at TechCrunch London in 2015. Photo: John Phillips via Wikimedia Commons (CC BY 2.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Vitalik%20Buterin%20TechCrunch%20London%202015.jpg
category: News
data-ai-hint: developer speaking conference
publishedDate: '2026-12-16'
lastUpdated: '2026-12-16'
---

Ethereum co-founder Vitalik Buterin has proposed raising the network's long-term security target from 128 bits to 160 bits, arguing that artificial intelligence makes it risky to assume today's cryptographic margins will hold. "128 bits is not guaranteed to be future-proof, especially with the risk of AI-driven cryptanalysis advances going further than we think," Buterin wrote on X on Dec. 14. "Going above 128 bits has a cost; once we rip that bandaid off, we might as well get a lot out of it. Hence, 160 bits."

The post followed a [longer argument he published the same day on the Ethereum Magicians forum](https://ethereum-magicians.org/t/why-160-bits-should-be-ethereums-long-term-security-level/30775), titled "Why 160 bits should be Ethereum's long-term security level." The timing was not accidental. The latest proposed parameters for leanSPHINCS and leanXMSS, the hash-based, quantum-resistant signature schemes under development for Ethereum, had just raised their security level from the 144 bits proposed a week earlier to 160 bits. [Cointelegraph reported](https://cointelegraph.com/news/rip-that-bandaid-off-vitalik-buterin-pitches-160-bit-ethereum-security) the forum post and the accompanying X message on Dec. 15.

Buterin framed the parameter change as a decision the rest of the protocol will have to live with. "If we take this path, we are effectively committing to eventually - not soon, but eventually - upgrade all of Ethereum's security to 160 bits," he wrote in the forum thread. Leaving signatures at a higher level while the rest of Ethereum stays at 128 bits would create what he called an inconsistent security posture, where one component gets "futuristic nanotube armor" and another stays with "mere reinforced steel."

The arithmetic is unforgiving in one direction and expensive in the other. Every additional bit of security doubles the theoretical work needed to break a system, so the move from 128 to 160 bits would make a brute-force attack roughly 4.3 billion times harder, according to Cointelegraph's account of the proposal. The cost shows up as size. Buterin estimated that data sizes and compute costs would rise by 25% to 50% in some cases, with many cryptographic hashes growing from 32 bytes to 40 bytes. In the forum post he put the general costs at a 1.25x increase for components that scale linearly with the security level and 1.5625x for the parts that scale quadratically, which are signatures and STARK proofs. STARK proofs, currently around 70 kB, would rise to somewhere between 87 and 110 kB, still below the 128 kB developers had planned around for years.

Buterin called the extra data "very absorbable," arguing that AI-driven optimizations over the previous two months had already delivered size reductions of that magnitude in many cases, [Decrypt noted](https://decrypt.co/385131/vitalik-buterin-says-ethereum-should-move-to-160-bit-security-as-ai-threat-looms) in its coverage of the exchange.

Going higher than 160 bits is off the table for now. Buterin wrote that 192-bit security would require changing Ethereum's 20-byte address format, a problem research has not solved to his satisfaction despite years of effort. Even holding at 160 bits with 20-byte addresses means accepting reduced collision resistance for addresses, a tradeoff he said the ecosystem should tentatively pursue while leaving the door open to a 40-byte address rollout later.

The forum post laid out a schedule. In the next week or two, leanVM moves from a 128-bit field to a 192-bit field. In about six months, EIP-8288 brings leanPCS online and inherits that field. Beyond that, "the next time we do a major revamp of any feature of Ethereum on CL, EL or DL, we should revamp it with the 160 bit security level directly in mind," the post reads.

The proposal lands as Ethereum's development community treats AI as a live threat to cryptography rather than a distant one. The Ethereum Foundation doubled its protocol security team in November and said AI had become a "more urgent risk" than quantum computing, and earlier this month the foundation said it was in "war mode" until the network is post-quantum on mainnet, Decrypt reported. Buterin's 160-bit target would make that transition permanent: a security level the network would not need to revisit the next time the threat model shifts.
