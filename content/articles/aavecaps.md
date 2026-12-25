---
title: Aave activates automated borrowing caps on Ethereum Core market
ogTitle: "AAVE ACTIVATES AUTOMATED BORROWING CAPS ON ETHEREUM CORE"
description: Aave turned on an automated borrow rate limiter for its V3 Ethereum Core market on Dec. 23, capping new borrowing headroom per asset after the October Binance-linked draw.
image: /images/news/aavecaps.jpg
imageCaption: "A wooden gavel rests on a sound block behind a physical ether coin. Photo: edwinchuen via Wikimedia Commons (CC BY 2.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Ethereum_Cryptocurrency_Laws_%26_Regulations.jpg
category: News
data-ai-hint: gavel and ethereum coin
publishedDate: '2026-12-25'
lastUpdated: '2026-12-25'
---

Aave activated an automated borrowing rate limiter on its V3 Ethereum Core market on Dec. 23 at 1:46 p.m. ET, capping how quickly new loans can be taken against each reserve after hackers linked to the Binance exploit drew about $44.6 million of wrapped ether in roughly three minutes.

The change came through Aave Improvement Proposal 563, which took effect after an onchain vote closed Dec. 22 with about 386,248 votes in favor and none against, [Unchained reported](https://unchainedcrypto.com/aave-caps-borrowing-bursts-at-15-million-per-asset-after-binance-hackers-rapid-draw/). Aave founder Stani Kulechov wrote on X that dynamic borrow caps were now live on the V3 core market, the report said. The deployment followed the same system going live on Aave V3 Arbitrum on Dec. 7, [the proposal text states](https://github.com/aave-dao/aave-proposals-v3/blob/main/src/20261209_AaveV3Ethereum_CapsRateLimiterActivation/CapsRateLimiterActivation.md).

Under the earlier system, a borrow cap set the total amount users could borrow of an asset, but a single borrower with enough collateral could take all remaining room in one transaction. [LlamaRisk's proposal](https://governance.aave.com/t/arfc-dynamic-caps-oracle-rate-limiter/26219) replaces that static headroom with a buffer equal to 10% of each reserve's outstanding debt, bounded by a floor of about $600,000 and a ceiling of about $15 million per asset at Aave oracle prices from Dec. 18.

The software writes each cap just above current debt. When borrowers use up most of the buffer, a raise agent can reset the cap to debt plus one buffer, but no more than once every 30 minutes per reserve. A cut agent lowers a cap when repayments or liquidations leave headroom more than 10% above the target. The proposal registers 17 reserves that can be borrowed today, while also listing 51 frozen or disabled reserves so an asset re-enabled later would already be rate limited. GHO, Aave's native stablecoin, is left out because its borrow cap is managed separately by the GHO Aave Steward, the proposal says.

The waiting period is meant to buy response time. A large draw has to wait for each refill, which "gives the Protocol Guardian time to respond," according to the proposal. The Protocol Guardian can disable either agent, and the Risk Council Safe, made up of Aave Labs and LlamaRisk, can adjust parameters within limits set by governance. Integrated institutional clients and other known large borrowers have a separate path: a forwarder contract lets the Risk Council raise a cap and borrow in the same transaction, by up to 12 buffers per asset and no more than once every 36 hours.

The October incident involved hackers holding funds stolen from Binance borrowing about $44.6 million of wrapped ether on Ethereum Core in about three minutes. The proposal's own table lists the Binance exploit of Oct. 29 as a $44.6 million WETH draw on Core, and says a rate limit "does not prevent, detect, or fully contain an exploit."

The first automated cuts took effect within hours of activation. By 3:10 a.m. ET on Dec. 24, the USDC borrow cap had fallen to about 2.35 billion tokens from 2.65 billion before the change, and the USDT cap to about 1.99 billion from 2.2 billion, according to the report, which cites onchain data. The combined reduction was about $511 million, measured as available borrowing room rather than outstanding debt.

An independent analysis posted in the governance thread by IpakSystems, which said it had no paid ties to Aave or LlamaRisk, estimated that a $15 million ceiling with a 30-minute refill would have let $36.8 million leave before WETH was frozen 48 minutes into the October draw. Increasing the wait to 60 minutes would have cut that estimate to $21.8 million, but would have delayed 213 WETH loans over 92 days, compared with 127 with the 30-minute setting, the post said.

LlamaRisk said later stages of the system would extend dynamic protection to supply caps, Aave V4 and cross-market modules, according to the proposal and the report. This initial payload left supply caps unchanged.

The hard maximum for each reserve is its borrow cap when the payload executed, the proposal says. Raising that ceiling requires action by the Risk Council or a new governance vote.
