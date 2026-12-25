---
title: Butter Network tells users to revoke Router V3 approvals after exploit drains over $3 million
ogTitle: "BUTTER NETWORK TELLS USERS TO REVOKE ROUTER V3 APPROVALS AFTER EXPLOIT DRAINS OVER $3 MILLION"
description: "Butter Network urged users to revoke approvals for its Router V3 contract after security firms traced an exploit to lingering permissions and estimated losses above $3 million."
image: /images/news/butter.jpg
imageCaption: "A leather wallet and a bitcoin coin on a pavement. Security firms traced the Butter Network exploit to token approvals that stayed open after swaps. Photo: Bybit.com via Wikimedia Commons (CC BY 2.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Lost_Crypto_Wallet_Concept_Image.jpg
category: News
data-ai-hint: leather wallet with bitcoin coin
publishedDate: '2026-12-25'
lastUpdated: '2026-12-25'
---

Butter Network told users on December 24 to revoke approvals granted to its Router V3 contract after an attacker used those permissions to pull tokens from wallets across several blockchains. The cross-chain swap service said in a post on X that anyone who had approved the contract should "revoke it right now on every chain," [Unchained reported](https://unchainedcrypto.com/butter-network-tells-users-to-revoke-router-approvals-after-exploit-put-at-over-3-million/).

The address, 0xEE030ec6F4307411607E55aCD08e628Ae6655B86, is the same on Ethereum, BNB Chain, Base, Arbitrum, Optimism and other networks, according to the report. Butter's documentation lists a different address for Tron, the chain where Blockaid later counted about $372,000 in losses from wallets that had approved the router there. The company's warning went out at 6:35 a.m. ET.

Security firm Blockaid flagged the exploit earlier that day. It estimated about $2.8 million had been taken from roughly 179 wallets on Ethereum, BNB Smart Chain, Arbitrum and Base, [Cointelegraph reported](https://cointelegraph.com/news/butter-network-urges-users-to-revoke-token-approvals-as-exploit-losses-top-3-million). A later update put another $372,000 in losses on Tron, mostly in Tether's USDT.

Estimates varied. Blockaid's first figure came at 5:37 a.m. ET, and security monitor Defimon posted its estimate 14 minutes later, putting losses above $3 million across Ethereum, BNB Chain, Arbitrum, Base and Polygon, per Unchained. Blockchain records reviewed by the outlet counted about $3.05 million taken by the main attacker across six chains, including Optimism, from 2,507 wallets. The figures partly overlap and cannot be added together.

Butter's warning did not include a loss figure or an explanation of the cause. The company also did not say whether the router had been paused or whether users would be repaid, the report said.

Defimon attributed the exploit to the router failing to cap a value supplied by the attacker. Butter has not confirmed that account.

Approvals let a contract move a wallet's tokens, and they can remain open long after a swap is completed. The attacker used existing approvals to move funds, according to Blockaid. Butter lets users trade a token on one blockchain for a token on another, and using the service requires granting its contracts permission to spend tokens held in their wallets. Revoking an approval removes that permission for future transactions. The warning covered an older contract that carries out users' swaps, and because the address is the same on several networks, users were told to check every chain where they had granted access.

Cointelegraph said it contacted Blockaid for an updated loss estimate and further details about the exploit.

Onchain activity showed the router's creator wallet moving to limit the damage before Butter's public warning. The wallet began cutting off contracts the router could call at 6:17 a.m. ET, then added further limits on six chains between 8:24 and 8:35 a.m., Unchained reported. Tokens were still being pulled on Polygon at 9:03 a.m. After the wallet changed another setting at 9:16 a.m., the outlet found no pulls on any of the six chains through 9:32 a.m.

Binance Wallet said it had blocked the affected contract and had found no losses among its keyless wallet users. The company warned that blocking the contract only prevents new approvals and that users still need to cancel permissions they granted earlier, Cointelegraph reported.

The incident follows a record year for crypto theft. CertiK recorded 850 security incidents between January 1 and December 14, with $9.62 billion in gross losses, up nearly 150% from 2025, according to the Cointelegraph report. Cointelegraph noted that the losses show users can remain exposed even after they stop using a platform.

It also echoes an earlier cross-chain failure. In July 2024, an attacker took more than $10 million through a contract run by LI.FI, another cross-chain service, from wallets that had given it unlimited approvals, the report added. Unlimited approvals let a contract spend a token balance without a per-transaction cap.
