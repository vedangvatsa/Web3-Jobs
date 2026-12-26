---
title: Lido begins exiting all Launchnodes validators after infrastructure compromise
ogTitle: "LIDO BEGINS EXITING ALL LAUNCHNODES VALIDATORS AFTER INFRASTRUCTURE COMPROMISE"
description: "Launchnodes and Lido's Curated Module Committee started exiting every Launchnodes validator on the protocol after an infrastructure compromise, with most stake set to move to other operators."
image: /images/news/launchnodes.jpg
imageCaption: "Server racks in a data center. Photo: Victorgrigas via Wikimedia Commons (CC BY-SA 3.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Wikimedia_Foundation_Servers-8055_13.jpg
category: News
data-ai-hint: data center server racks
publishedDate: '2026-12-26'
lastUpdated: '2026-12-26'
---

Launchnodes and members of Lido's Curated Module Committee have begun an orderly exit of every Ethereum validator the node operator runs for the liquid staking protocol after an investigation into an infrastructure compromise, according to a [Lido governance forum notice](https://research.lido.fi/t/security-disclosure-launchnodes-precautionary-exits/12340) published on Dec. 25. The notice described the exit as a precautionary step taken to protect client assets. It said there was no indication that validator keys were accessed or that the risk of slashing had increased, and that stETH holders were not required to take any action.

An onchain analysis posted [later in the same thread](https://research.lido.fi/t/security-disclosure-launchnodes-precautionary-exits/12340/2) by a forum user identified as blockpinned estimated that 1,164 Launchnodes validators stopped attesting between 01:14 and 01:20 UTC on Dec. 23 and were still missing attestations at a check at 16:16 UTC on Dec. 25. The post put the stake at 185,305 ETH across operator 30 in Curated Module V1 and operator 27 in Curated Module V2, and said 56 validators under operator 28 kept attesting. Lido has not confirmed the validator count or the ETH total.

The validators are offline as part of Launchnodes' containment efforts, a contributor writing as KimonSh said in a [follow-up post](https://research.lido.fi/t/security-disclosure-launchnodes-precautionary-exits/12340/3) on Dec. 26. The reply said more information would come in a post-mortem once the incident is fully resolved after the stake migration is complete. The initial notice did not describe the nature or extent of the breach, and [Cointelegraph reported](https://cointelegraph.com/news/lido-operator-launchnodes-exit-ethereum-validators-security-breach) that the protocol has not disclosed what was compromised.

Most of the Ether held by the exiting validators will move to other node operators in Curated Module V2 through consolidations. Lido estimated that the process would take about 20 days because of an extended consolidation queue, with the remaining portion expected to return to the protocol gradually as the relevant validators complete the withdrawal sweep cycle. Ethereum caps how much stake can move through consolidations at a time, and the process relies on a feature introduced in the network's Pectra upgrade, [crypto.news noted](https://crypto.news/launchnodes-validator-exits-lido-security-breach/).

Blockpinned estimated at least 48 ETH in penalties and missed attestation rewards by the 16:16 UTC check, growing by roughly 19 ETH a day while the validators stay offline. The calculation used validator keys from the Curated Module contracts at block 26,708,552, attestation results from Ethereum's consensus layer rewards endpoint, and balances compared with the penalty for missing every epoch. The post said the estimate did not include missed block proposals.

The final cost is still open. KimonSh said the value of missed rewards and penalties would be calculated once the incident is finalized, and that stETH's annual percentage rate is expected to run about 9 basis points below a pre-offline reference of 2.30% while the validators remain offline, compared with a currently observed 2.26%. That decrease may be offset by higher execution layer rewards depending on network activity, the post said. KimonSh added that the node operator will be asked to reimburse stakers once the final figure is known, following past precedents.

Launchnodes has covered losses from prior incidents. Cointelegraph reported that the company reimbursed Lido for lost staking rewards after a data center outage in February that affected 5,572 validators. Crypto.news wrote that Ethereum slashed 20 Launchnodes-operated validators in October 2023, that the company paid 25.663 ETH before Lido's next daily balance update, and that the final bill including missed rewards came to 28.463 ETH, slightly below an initial estimate of 28.677 ETH. Launchnodes later sent the remaining 2.8 ETH to Lido's rewards vault, the report said.

Depositors into Lido's core pool receive stETH, a token whose balance tracks a share of the whole pool rather than one operator's validators. Lido updates those balances when it receives a fresh accounting report, a process called a rebase. The keys at issue in the Launchnodes investigation are validator signing keys, which let an operator propose and attest to blocks, and control of a signing key alone does not let its holder redirect a withdrawal to another wallet, [crypto.news added](https://crypto.news/launchnodes-validator-exits-lido-security-breach/).

The notice said a post-mortem would be published after the stake migration is complete.
