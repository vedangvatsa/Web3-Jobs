---
title: Pots Money IBS exploit drains $5.71M in USDT on BNB Chain
ogTitle: "POTS MONEY IBS EXPLOIT DRAINS $5.71M IN USDT ON BNB CHAIN"
description: A privileged governance account minted 1 billion IBS tokens and swapped them into the token's PancakeSwap pool on Nov. 29, pulling out about $5.71 million in USDT, onchain records show.
image: /images/news/potsmoney.jpg
imageCaption: "Binance-branded t-shirt and bag. Photo: Bretwa via Wikimedia Commons (CC BY-SA 4.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Binance_t-shirt_and_bag_-_2022-07-09.jpg
category: News
data-ai-hint: binance merchandise
publishedDate: '2026-12-01'
lastUpdated: '2026-12-01'
---

The IBS token of BNB Chain project Pots Money lost nearly all of its liquidity on Nov. 29 when a privileged governance account minted 1 billion new tokens and sold them into the project's USDT pool in two transactions about a minute apart. [Cointelegraph](https://cointelegraph.com/news/pots-money-ibs-exploit-drains-571m-in-usdt-on-bnb-chain) put the haul at about $5.71 million in Tether's USDT, and said the token afterwards fell 100%.

Onchain records [reviewed by OnchainBeat](https://onchainbeat.com/news/2026/11/pots-money-ibs-pool-drained-of-5-72m-by-its-own-mint-wallet/) show the first transaction at 04:47 UTC, which minted 1 billion IBS and sold them straight into the PancakeSwap IBS/USDT pool. The pool held about 5.72 million USDT one block earlier and about 7,561 USDT right after. A second transaction 62 seconds later minted 100 billion IBS and took a further 14,213 USDT, leaving roughly 471 USDT in the pool by 05:28 UTC.

Blockchain security firm Blockaid flagged the drain in a post on X at 04:59 UTC, saying "a privileged governance account minted 1 billion IBS tokens into the IBS/USDT pool and swapped them for USDT, emptying the pool." Blockaid called the attack ongoing at that point. The wallet behind the drain was not a fresh address: the same wallet had run the project's routine mints 471 times over the previous 17 hours, each time creating between 0.6 and 30 IBS and selling them for USDT. The drain used the same function with far larger amounts.

The stolen funds did not sit still. Within 20 seconds of the first sale, the same wallet moved the USDT out of the controller contract to a second wallet, which passed it to another wallet 11 seconds later. The smaller sum from the second transaction took the same path. Starting at 12:28 UTC, the wallet holding the bulk sent 1.4 million USDT to two other wallets over the next 34 minutes, and those wallets split the money into smaller sums and passed it on to several addresses, among them a heavily used wallet with no public label on BscScan, according to OnchainBeat's update. About 4.33 million USDT was still in the original wallet at 14:04 UTC.

The route was not new. In the 17 hours before the drain, the contract had paid USDT to that second wallet nine times, about 2,011 USDT in all, and the second wallet had passed it on to the same final address, OnchainBeat's records show. At 05:28 UTC that final wallet held about 5.73 million USDT and had sent none of it on. Across both drain transactions the attacker minted roughly 101 billion IBS.

PeckShieldAlert said the stolen funds remained in an identified wallet, [Cointelegraph reported](https://cointelegraph.com/news/pots-money-ibs-exploit-drains-571m-in-usdt-on-bnb-chain). TokenPost, cited in the same report, said two rounds of minting and selling drained USDT from the pool, a mechanism that let the account turn newly created IBS into USDT the pool already held.

Pots Money had not commented on its X account by 05:30 UTC, where its last two posts dated from Nov. 26, and the project had not identified affected liquidity providers or disclosed a recovery plan by press time. Pots Money describes IBS as its algorithmic, collateral-backed activity token with a $1 floor, a claim that now rests on a market with about 471 USDT behind it. The project's website presents it as a DeFi prediction market platform powered by IBS and lists a highest staking yield of 1,749.666%.

The records do not show whether the wallet's key had been compromised, who controls the wallets that received the 1.4 million USDT, or whether the project can recover the funds or compensate IBS holders. OnchainBeat noted that the drain did not need a flaw in the pool: one wallet allowed to mint IBS and sell it was enough to take nearly all the USDT, leaving the token's price resting on the permissions of a single key. Two days earlier, the Atoshi bridge was drained through its own admin upgrade key in a similar way.

The incident lands in a heavy quarter for BNB Chain and the wider market. Cointelegraph [reported last month](https://cointelegraph.com/news/pots-money-ibs-exploit-drains-571m-in-usdt-on-bnb-chain), citing security company Hacken, that hacks reached $1.18 billion across 107 recorded incidents in the third quarter, with 77% of the total, about $906 million, attributed to compromised suppliers or developer tools, publicly disclosed fixes that had not been deployed, or other components outside security reviews. The median loss across those 107 incidents was $670,000.
