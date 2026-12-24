---
title: Ethereum Developers Schedule PQ Orbit as Izar Headline Feature
ogTitle: "ETHEREUM DEVELOPERS SCHEDULE PQ ORBIT AS IZAR HEADLINE FEATURE"
description: "Ethereum core developers agreed on Dec. 22 to make PQ Orbit, a draft post-quantum signature plan that limits finality votes to large validators, the lead feature of the Izar upgrade."
image: /images/news/izar.jpg
imageCaption: "Server racks inside the BalticServers data center. Photo: BalticServers.com via Wikimedia Commons (CC BY-SA 3.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:BalticServers_data_center.jpg
category: News
data-ai-hint: data center server racks
publishedDate: '2026-12-24'
lastUpdated: '2026-12-24'
---

Ethereum core developers agreed during their Dec. 22 All Core Devs Consensus call to adopt PQ Orbit as the lead feature of the Izar upgrade and to submit it for inclusion immediately, according to the [meeting summary](https://ethereum-magicians.org/t/all-core-devs-consensus-acdc-194-december-2026/30736). The decision makes [EIP-8558](https://eips.ethereum.org/EIPS/eip-8558), a draft proposal for carrying post-quantum XMSS validator signatures directly in blocks, the headline consensus change for the upgrade due after Hegota.

The proposal replaces Ethereum's current BLS validator signatures with leanXMSS, a hash-based scheme intended to withstand quantum computers, [Cointelegraph reported](https://cointelegraph.com/news/ethereum-devs-pq-orbit-post-quantum-consensus-upgrade). Because those signatures are much larger and cannot yet be combined into one proof, the design limits how many validators attest in each epoch.

## The core and orbit split

Under EIP-8558, a core of up to 6,144 validators chosen by effective balance would vote every epoch, and an orbit of up to 2,048 validators drawn at random from the rest would rotate each epoch. Only core votes would count toward justification, finalization and fork choice, while all active, unslashed validators would remain eligible to propose blocks. The EIP lists those seat counts as provisional and says the split, the per-block signature limit and the mechanism for raising the maximum effective balance remain under discussion.

The specification currently in Ethereum's consensus repository uses 7,168 core seats and 1,024 orbit seats, while the published EIP lists 6,144 and 2,048, [Unchained reported](https://unchainedcrypto.com/ethereum-devs-schedule-post-quantum-plan-limiting-votes-to-about-8000-validators-at-a-time/). Both versions total 8,192 seats, and a pending edit would align the EIP with the specification.

The draft gives the rationale for fewer voters as block-space arithmetic. An XMSS signature is 1,894 bytes, and the EIP notes that it cannot be aggregated natively, so hundreds of thousands of validators cannot each place a signature on chain in every epoch. EIP-8558 is intended as an interim design until proof aggregation software called leanVM is ready, at which point every validator could attest every epoch again, the proposal says.

## Smaller stakers and finality

Developers raised concerns on the call that the rotating schedule would raise reward variance for smaller operators. On the call, Lido's Dima Gusakov said a missed vote would cost small operators more because they vote less often, and asked developers to commit that the design is temporary, [according to Unchained's account](https://unchainedcrypto.com/ethereum-devs-schedule-post-quantum-plan-limiting-votes-to-about-8000-validators-at-a-time/). Ben Edgington, who chaired the session, said they could record that wish but not bind future developers, and added of the decision that "it doesn't mean that it's necessarily in its final form."

Ethlabs, the group that developed PQ Orbit, said validators would earn the same rewards on average as they do today, [Cointelegraph reported](https://cointelegraph.com/news/ethereum-devs-pq-orbit-post-quantum-consensus-upgrade). The EIP scales the flag rewards and penalties of orbit validators by the ratio of candidates outside the core to orbit seats, so an orbit validator's single attestation carries roughly the expected reward of an equivalent number of core attestations.

Lower participation also reduces the stake behind finality. At the current 2,048 ETH cap per validator, 7,168 core seats could hold at most 14.7 million ETH, about 33% of the 44.4 million ETH staked, by [Unchained's calculation](https://unchainedcrypto.com/ethereum-devs-schedule-post-quantum-plan-limiting-votes-to-about-8000-validators-at-a-time/). Reversing a finalized block today would cost about 14.3 million ETH, Ethlabs estimated on Dec. 10; that figure falls to about 8.8 million ETH in the lowest of its three scenarios, which assumes a higher stake cap and that most large operators merge validators.

The draft EIP sets a provisional maximum effective balance of 8,192 ETH, four times the current limit, a change described in a separate draft proposal. The meeting summary records that higher values were considered to increase committee reorganization risk and that 8,192 ETH was treated as the safer limit.

## Timeline and transition

Izar has no mainnet date. Ethlabs was targeting the first quarter of 2027, a schedule several call participants considered unrealistic. One participant listed in the transcript as Greg K said he saw no way the upgrade arrives before April 20, calling that date the best case and the beginning of May more realistic, [Unchained reported](https://unchainedcrypto.com/ethereum-devs-schedule-post-quantum-plan-limiting-votes-to-about-8000-validators-at-a-time/). [Cointelegraph's coverage](https://cointelegraph.com/news/ethereum-devs-pq-orbit-post-quantum-consensus-upgrade) likewise noted that a developer questioned a first-quarter rollout and suggested late April or early May instead.

The [meeting summary](https://ethereum-magicians.org/t/all-core-devs-consensus-acdc-194-december-2026/30736) also records a decision to use a two-part upgrade: a background fork roughly 1,000 epochs, or about four days, before Izar would stop processing post-quantum registration requests, followed by the main Izar fork. The group agreed to avoid mandatory peer-to-peer stack changes for the initial release, keeping GossipSub as the baseline while testing optional improvements.

On the same call, developers set the fee for registering post-quantum validation material to zero to simplify the contract and reduce its attack surface, according to the [meeting summary](https://ethereum-magicians.org/t/all-core-devs-consensus-acdc-194-december-2026/30736). The summary lists DevNet testing to measure PQ Orbit's effect on block propagation and a concrete rollout timeline proposal as next steps for Ethlabs.
