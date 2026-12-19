---
title: Upbit and Bithumb freeze CFX transfers as Conflux block production stalls
ogTitle: "UPBIT AND BITHUMB FREEZE CFX TRANSFERS AS CONFLUX BLOCK PRODUCTION STALLS"
description: "South Korea's two largest exchanges paused CFX deposits and withdrawals on Dec. 13 after the Conflux network went hours without a new block, while spot..."
image: /images/news/cfxhalt.jpg
imageCaption: "Server racks in a data center. Photo: Carl Lender via Wikimedia Commons (CC BY 2.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Datacenter%20Server%20Racks%20(22370909788).jpg
category: News
data-ai-hint: data center server racks
publishedDate: '2026-12-13'
lastUpdated: '2026-12-13'
---

Upbit and Bithumb, South Korea's two biggest crypto exchanges, suspended deposits and withdrawals of Conflux's CFX token in the early hours of Dec. 13 Seoul time after the network went hours without producing a new block, according to [Crypto Briefing](https://cryptobriefing.com/upbit-bithumb-suspend-cfx-conflux-block-issues/). Spot trading of CFX kept running on both platforms throughout the freeze, and neither exchange announced a time for transfers to resume.

Upbit acted first. Its suspension began at about 7:06 KST on Dec. 13, and the exchange cited block production delays on Conflux eSpace, the Ethereum-compatible side of the network, [Crypto Briefing reported](https://cryptobriefing.com/upbit-bithumb-suspend-cfx-conflux-block-issues/). Bithumb followed about 30 minutes later at roughly 7:36 KST with a notice pointing to an interruption in block production. [OnchainBeat](https://onchainbeat.com/news/2026/12/upbit-and-bithumb-suspend-conflux-cfx-deposits-as-block-production-halts/) dated the same two notices to 23:06 UTC and 23:36 UTC on Dec. 12, an hour later than the Korean clock times other outlets reported, which places them after the last block had already been stamped.

The chain had stopped well before either notice went out. [The block-tracking report](https://onchainbeat.com/news/2026/12/upbit-and-bithumb-suspend-conflux-cfx-deposits-as-block-production-halts/) queried Conflux's public endpoint and found the most recent core-chain block, epoch 162,235,114, carrying a timestamp of 21:55:23 UTC on Dec. 12, with the latest eSpace block numbered 162,235,116 and stamped 21:51:14 UTC. When it queried the same endpoint at 00:56 UTC and again at 00:59 UTC on Dec. 13, the endpoint still returned the same epoch, with 4,406 transactions waiting in the pending pool at the second check. Before the stall the core chain had advanced 100,000 epochs between 23:36:49 UTC on Dec. 8 and the stop, an average of one every 3.4 seconds, the report calculated.

[Wu Blockchain](https://www.wublockchain.xyz/news/upbit-bithumb-suspend-cfx-deposits-withdrawals-conflux-issues-22005) measured the outage through the Conflux eSpace block explorer instead and put the latest displayed block at height 162,235,326 as of about 01:10 UTC on Dec. 13, generated roughly 2 hours and 44 minutes earlier. The two records disagree on the block height, and both show a gap measured in hours rather than seconds.

Upbit's notice went out about 70 minutes after the last core-chain block was stamped, [the tracking report](https://onchainbeat.com/news/2026/12/upbit-and-bithumb-suspend-conflux-cfx-deposits-as-block-production-halts/) calculated, which means the exchange froze transfers while the chain was already silent. Both notices name the symptom, a halt in block production, and neither exchange published a cause for the outage. The chain's own operators had not offered one either when that report checked the Conflux account on X at 00:59 UTC on Dec. 13.

What users can and cannot do is now split down the middle. CFX can still change hands inside each exchange, but deposits and withdrawals are closed, which [shuts off arbitrage between Korean venues and venues elsewhere](https://cryptobriefing.com/upbit-bithumb-suspend-cfx-conflux-block-issues/). Upbit warned that CFX sent to its deposit addresses during the suspension may not be credited and could be impossible to recover, and said it would work with the project team, [OnchainBeat reported](https://onchainbeat.com/news/2026/12/upbit-and-bithumb-suspend-conflux-cfx-deposits-as-block-production-halts/). Bithumb said withdrawals requested before the cut-off but not yet completed would be processed in order after its own checks, while deposits arriving after the cut-off would be credited once transfers reopen.

Neither notice explains what stopped the chain. As of 00:59 UTC on Dec. 13 the Conflux Network account on X had not posted about the outage, and its most recent post, from Dec. 11, promoted an AMA on the project's post-quantum plans, according to [the same update](https://onchainbeat.com/news/2026/12/upbit-and-bithumb-suspend-conflux-cfx-deposits-as-block-production-halts/). Bithumb's public asset-status API listed both CFX deposits and withdrawals as switched off at 00:59 UTC, while bitcoin transfers showed as open.

The exchanges left the restart conditions vague. Both said they would announce when transfers resume, once they verify the network is stable, and Bithumb cautioned that the CFX price could move sharply while transfers are frozen, [OnchainBeat reported](https://onchainbeat.com/news/2026/12/upbit-and-bithumb-suspend-conflux-cfx-deposits-as-block-production-halts/). Prices on Korean platforms can drift away from prices elsewhere during a freeze of this kind, and a holder who trades that gap still cannot move the token out until transfers reopen, [the outlet noted](https://cryptobriefing.com/upbit-bithumb-suspend-cfx-conflux-block-issues/). No restart timetable has been published, and Conflux must resume producing blocks before either exchange reopens transfers.

