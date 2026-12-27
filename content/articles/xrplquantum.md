---
title: Ripple and XRP Ledger Foundation Move Quantum Upgrade to Q1 2027 Vote Target
ogTitle: "RIPPLE AND XRP LEDGER FOUNDATION MOVE QUANTUM UPGRADE TO Q1 2027 VOTE TARGET"
description: "Ripple and the XRP Ledger Foundation plan to put post-quantum signature code before validators by the end of March 2027, moving the mainnet transition up from 2028."
image: /images/news/xrplquantum.jpg
imageCaption: "IBM Quantum System One quantum computer. Photo: OJB Quantum via Wikimedia Commons (CC BY 4.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:IBM_Quantum_System_One.jpg
category: News
data-ai-hint: quantum computer hardware
publishedDate: '2026-12-27'
lastUpdated: '2026-12-27'
---

Ripple and the XRP Ledger Foundation said they will propose post-quantum signature code for XRP Ledger validators to review and vote on by the end of the first quarter of 2027. The Dec. 23 [roadmap update](https://xrpl.org/blog/2026/accelerating-post-quantum-readiness-on-xrpl) moves the work ahead of an April plan that had targeted the transition for 2028.

The update says the full mainnet move to post-quantum signatures is planned to follow through 2027, after the validator vote target at the end of March. More technical details are due in January. The organizations said advances in cryptographic research prompted the faster schedule, while adding that the cryptography currently securing the ledger "remains sound."

Ripple and the foundation plan to replace the signatures used by accounts to authorize transactions and the signatures validators use to protect consensus and connections between servers. They also plan to update network infrastructure so it can handle the larger data carried by post-quantum signatures without losing performance.

## Validator vote sets the activation date

Under the ledger's [amendment process](https://xrpl.org/docs/concepts/networks-and-servers/amendments), a change needs more than 80% validator support for two weeks before it takes effect, as [crypto.news reported](https://crypto.news/xrp-ledger-post-quantum-upgrade-2027/). The roadmap gives no activation date beyond that mechanism. If support falls below the threshold, the two-week period starts again, and servers that have not upgraded stop following the ledger when the change switches on rather than continuing under old rules.

The December update leaves open which post-quantum signing method the live network will adopt. The ledger already accepts signatures from two algorithms, secp256k1 and Ed25519, and public keys identify which method was used. Ripple and the foundation said they will keep that flexibility so the network can change algorithms later if research requires it.

## Tests run on Devnet and AlphaNet

Project Eleven worked with Ripple on a prototype that pairs a conventional elliptic curve signature with a post-quantum one. The groups measured how the hybrid affected performance on DevNet. Separately, the XRP Ledger Foundation tested four post-quantum signature methods on AlphaNet, an experimental network, including ML-DSA, a digital signature standard approved by the National Institute of Standards and Technology.

According to the roadmap, AlphaNet stayed online through six key migrations, processing ledgers without a network reset. Crypto.news reported that the six exercises covered 242,640 ledgers over nine days, and that a Dec. 11 run moved 14 validator and publisher keys to a new signing method in 98 minutes.

The update also addresses accounts that may want protection before the upgrade. XRP Ledger accounts can already assign a new regular signing key, disable the original key or require signatures from several keys without changing the address or moving funds. The organizations plan to publish guidance for exchanges, custodians and wallet providers on using that feature as an optional precaution, noting it is not a substitute for post-quantum signatures.

A migration toolkit is planned to help ecosystem participants derive post-quantum keys. The roadmap says the organizations will also publish guidance for dormant accounts and accounts whose keys have been lost. "XRP holders do not need to take any action today," the update says.

The groups previously raised the question of transaction costs. Crypto.news reported that a November foundation proposal for quantum-resistant accounts outlined a way to introduce a new signing method while leaving the base transaction fee unchanged, and identified bandwidth and storage as areas needing more study because larger signatures add data to each transaction. The December roadmap does not commit to a fee level.

Ripple and the foundation said they will continue to reassess priorities and timelines as the cryptography work proceeds. The next public milestone is the January release of more detailed technical plans, followed by the proposed code and the validator vote targeted for the end of March.
