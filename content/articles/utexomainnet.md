---
title: Utexo issues zero-supply USDT genesis on Bitcoin mainnet
ogTitle: "UTEXO ISSUES ZERO-SUPPLY USDT GENESIS ON BITCOIN MAINNET"
description: Utexo recorded the first mainnet issuance of its bridged USDT on Bitcoin on Dec. 23, creating an RGB asset with no initial supply while minting stays closed.
image: /images/news/utexomainnet.jpg
imageCaption: "A physical Bitcoin challenge coin. Photo: Isokivi via Wikimedia Commons (CC BY-SA 3.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Bitcoin_%22challenge_coin%22.jpg
category: News
data-ai-hint: physical bitcoin challenge coin
publishedDate: '2026-12-24'
lastUpdated: '2026-12-24'
---

Utexo moved its bridged USDT from Bitcoin's Signet test network to mainnet on Dec. 23, creating an RGB asset whose genesis record carries no supply. The asset's [RGB reference](https://docs.utexo.com/usdt-on-bitcoin/rgb-reference) dates the genesis to 17:01:56 UTC on Dec. 23, 2026, and [Live Bitcoin News reported](https://www.livebitcoinnews.com/utexo-usdt-bitcoin-mainnet-issuance-rgb/) that the record created no coins.

The token is listed as `USDTBitcoin` with six decimals, according to [Utexo's mainnet overview](https://docs.utexo.com/usdt-on-bitcoin/overview). Its asset ID is `rgb:k5Xrr3uw-jJ38RVZ-dDWbmiW-4qBqh9i-uUR4V7X-R_yHB58`, and its schema is `BridgedFungibleAsset`. Utexo's documentation says minting on Bitcoin mainnet is not open yet and that its Mint platform continues to run in a staging environment on Signet, which uses a different asset.

The token is a bridged version of USDT rather than a direct Tether issuance on Bitcoin. Live Bitcoin News reported that Utexo calls it a bridged token and that Tether does not issue it on Bitcoin. Each token is backed by USDT0 locked in a bridge contract on Arbitrum One, and burning the Bitcoin asset releases that USDT0, [the documentation states](https://docs.utexo.com/usdt-on-bitcoin/overview). The overview lists the bridge contract at `0xA3B7815311c92fC4E5B322b9A42103b0D88f6815` on Arbitrum One.

Utexo co-founder Viktor Ihnatiuk joined a [Bitcoin Magazine video interview](https://bitcoinmagazine.com/videos/tethers-usdt-launches-on-the-bitcoin-network-viktor-ihnatiuk-utexo) on the day of the first issuance. He said the first mint was expected within about an hour, and that certified or authorized institutions could begin using the platform that day. He also said deposits and withdrawals on Gate and some other exchanges should follow in about two weeks.

Live Bitcoin News reported that Gate is the first named exchange and that Ihnatiuk listed UniSat, Trust Wallet, BingX and market maker GSR among firms that spent close to two months testing. The article noted that wallets must import the contract and allow the `BridgedFungibleAsset` schema, and must check the asset ID because anyone can issue another RGB asset with the same ticker. Utexo's documentation carries the same warning.

The mint and burn route runs through existing networks. [TokenPost reported](https://www.tokenpost.com/news/technology/81576) that USDT deposited on a network such as Tron is routed through Tenet Network and converted to USDT on Arbitrum, where it is locked in a contract to back issuance on Bitcoin. When a holder moves USDT from Bitcoin to another network, the Bitcoin token is burned and the locked Arbitrum balance is released, with settlement possible within minutes, according to the report. Live Bitcoin News said the Arbitrum One bridge contract named in Utexo's documentation held zero USDT0 when checked early Thursday UTC, leaving the asset onchain without circulating coins behind it.

Ihnatiuk said he expects the first demand to come from business-to-business transfers. Market makers moving millions of dollars may not want competitors to see their transactions, and he argued that USDT on Bitcoin could allow private transfers while remaining compliant, [TokenPost reported](https://www.tokenpost.com/news/technology/81576). He said retail use would likely remain limited for the first two or three months, with centralized exchanges accumulating balances before distributing the token to retail users. Utexo's RGB reference describes transfers that keep asset records with owners while posting cryptographic commitments to Bitcoin, and it says transfers can still be shared for compliance checks.

Lightning Network support is the next step for smaller and faster payments. Live Bitcoin News noted that Utexo's October notice had set public launch for Nov. 28 and placed Lightning support in the first quarter of 2027; that November date passed without mainnet minting. Ihnatiuk told Bitcoin Magazine that Lightning support would open the token to more users next year, and TokenPost reported that he said an RGB Lightning node was nearly ready and that integration work was expected at the end of the first quarter or early in the second quarter of next year. He also said the token would be available only on Bitcoin mainnet before Lightning integration, which he described as necessary to bring in a large share of retail flow.

Utexo's documentation says the asset ID, not the ticker, is the reliable identifier for wallets and integrators, and that the mainnet Mint API uses network ID `827166`, which is also used in Signet staging. The Mint API returns the asset ID so applications can tell the two environments apart, [the overview says](https://docs.utexo.com/usdt-on-bitcoin/overview). For now, the only confirmed change on mainnet is the zero-supply genesis, while minting remains closed and the first funded issuance is still pending.
