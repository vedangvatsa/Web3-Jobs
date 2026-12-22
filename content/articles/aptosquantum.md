---
title: Aptos approves post-quantum signatures with 100% support
ogTitle: "APTOS APPROVES POST-QUANTUM SIGNATURES WITH 100% SUPPORT"
description: "Aptos tokenholders approved AIP-137 with 309.9 million APT in favor, enabling optional SLH-DSA-SHA2-128s signatures for mainnet accounts without changing wallet addresses."
image: /images/news/aptosquantum.jpg
imageCaption: "A dilution refrigerator at the Chalmers quantum computer lab. Photo: Anita Fors (Chalmers) via Wikimedia Commons (CC BY-SA 4.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Quantum-computer-Chalmers_2017.jpg
category: News
data-ai-hint: quantum computer laboratory equipment
publishedDate: '2026-12-22'
lastUpdated: '2026-12-22'
---

Aptos tokenholders approved AIP-137 with 100% support, adding an optional post-quantum signature scheme to mainnet accounts. The [governance proposal](https://governance.aptosfoundation.org/proposal/208) recorded 309,913,791.82 APT cast in favor and zero against, clearing the 300 million APT participation threshold. The foundation lists the vote as executed on Dec. 21 at 15:22:44 UTC, closing a voting period that opened on Dec. 18.

The proposal enables feature flag `slh_dsa_sha2_128s_signature` (107), which activates [AIP-137](https://github.com/aptos-foundation/AIPs/blob/main/aips/aip-137-post-quantum-aptos-accounts-via-slh-dsa-sha2-128s.md): post-quantum Aptos accounts authenticated via SLH-DSA-SHA2-128s signatures. The AIP was opened by Aptos researcher Alin Tomescu in December 2025 and now carries accepted status.

The scheme is SLH-DSA-SHA2-128s, a hash-based signature method standardized by NIST in FIPS 205. Both its classical and quantum security rest on the SHA2-256 hash function, which the AIP describes as an already-trusted primitive across the Aptos ecosystem. Existing accounts keep their wallet addresses and can continue using current signature schemes after the feature flag is switched on.

Account holders will not be forced to migrate. The proposal builds the scheme as an opt-in option, and the AIP argues the conservative design trades efficiency for security. Because verification depends only on hash functions, the authors present it as resistant to both quantum attacks and classical breaks of newer lattice-based alternatives.

## Size and speed trade-offs

The new signatures are far larger than Aptos' current Ed25519 signatures. Signatures measure 7,856 bytes, public keys 32 bytes and secret keys 48 bytes, compared with 64-byte signatures and 32-byte public keys for Ed25519, making each SLH-DSA signature about 82 times larger. Verification is roughly five times slower than Ed25519 on x86_64 hardware, according to benchmarks cited in the AIP.

Those numbers carry network costs if adoption grows. The proposal warns that wider use would raise peer-to-peer and validator traffic, increase historical state growth and risk congestion. It points to higher gas pricing for the scheme and future, more compact post-quantum signatures as mitigations. Aptos already prices transactions partly by size, so the larger signatures feed directly into fees.

Hardware wallets are another bottleneck. The AIP cites a mailing-list benchmark in which a Trezor Model T needed about 75 seconds to produce one SLH-DSA-SHA2-128s signature, and notes that low-power wallets may struggle to run the signing algorithm. Software wallet support is further along: the TypeScript SDK implementation lets wallets derive SLH-DSA keys from existing mnemonics using a SLIP-0010 extension.

Integration work touched several parts of the stack. The AIP lists merged pull requests for the `aptos-crypto` implementation and transaction authenticator, plus the TypeScript SDK. It still marked indexer support, command-line tooling and developer documentation as open items when the specification was written. Full nodes and validators would also need upgrades to deserialize and verify the new signatures.

## Industry context

Aptos is one of several networks moving on post-quantum cryptography. [Cointelegraph](https://cointelegraph.com/news/aptos-approves-post-quantum-signatures-100-support) reported that the network first proposed optional quantum-resistant signatures in December 2025 and that Aptos Labs named founding engineer Alexander "Sasha" Spiegelman as chief technology officer on Dec. 10 to lead its post-quantum transition. The same article noted that Bittensor began using quantum-resistant signatures for block production and finality last week, and that Zcash activated Network Upgrade 8 with hash-based transparent addresses.

The broader debate over signature sizes is not unique to Aptos. Cointelegraph reported that the International Organization of Securities Commissions said in November that larger quantum-resistant signatures could slow blockchain transactions and raise fees, citing an early Solana test where throughput fell by about 90% with the scheme.

For Aptos, the feature flag is now live per the executed governance record, but adoption remains voluntary. The AIP says gas pricing and future signature schemes can be adjusted if the heavier signatures become popular enough to affect performance.
