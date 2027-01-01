---
title: SlowMist Flags $143,700 FlashMall Vault Exploit on BNB Smart Chain
ogTitle: "SLOWMIST FLAGS $143,700 FLASHMALL VAULT EXPLOIT ON BNB SMART CHAIN"
description: SlowMist said an order-queue flaw let an attacker inflate internal balances and drain FlashMall's MUSD/MAI trading vault on BNB Smart Chain for about $143,700.
image: /images/news/flashmall.jpg
category: News
data-ai-hint: server racks in a data center
publishedDate: '2027-01-01'
lastUpdated: '2027-01-01'
imageCaption: "Server racks at CERN. Photo: Florian Hirzinger via Wikimedia Commons (CC BY-SA 3.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:CERN_Server_03.jpg
---

FlashMall lost about $143,700 from its MUSD/MAI trading vault on BNB Smart Chain in a Dec. 30 exploit that SlowMist attributed to a flaw in the contract's order queue. Blockchain records placed the transaction at about 18:11 UTC, [crypto.news reported](https://crypto.news/flashmall-exploit-trading-vault-143700-loss/). SlowMist published the finding in a Dec. 31 security alert, [PANews reported](https://panews.io/articles/01a2cae8-835b-71f8-98e2-0c7fe118406e).

The vault lost 110,441 MDAO USD (MUSD) and 6,529 Matrix DAO (MAI) tokens, after accounting for assets that moved into the contract during the same transaction. The affected contract is a proxy at 0x54B0...1B34, and SlowMist identified the wallet 0x1a56...ff18 as the suspected attacker's address, [ChainCatcher noted](https://www.chaincatcher.com/en/article/2316516).

SlowMist said the Trade implementation contract at 0x0009...7504 processes orders through a first-in, first-out queue in the sequence they enter. The contract also used the blockchain's zero address to mark an empty queue while still accepting that address as a valid recipient for orders. That conflict created discrepancies between the orders the contract processed and the amounts it recorded as completed, [the alert said](https://crypto.news/flashmall-exploit-trading-vault-143700-loss/).

The contract credited balances from the aggregate value of orders at a given price even when only part of those orders had been processed, and its refund mechanism allowed funds tied to canceled pending orders to be credited again. "The attacker then grew its internal balances to the vault's full MUSD/MAI balances and withdrew them," SlowMist said in the alert, as quoted by [crypto.news](https://crypto.news/flashmall-exploit-trading-vault-143700-loss/).

The monitoring note described the attacker submitting very small orders to the zero address and specific addresses while placing a large order at the same price, [according to PANews](https://panews.io/articles/01a2cae8-835b-71f8-98e2-0c7fe118406e). The contract deducted assets and recorded the full amount at that price level even though it had processed only part of the orders, the newsflash said. Canceling the large order produced a second refund and double-counted the internal balance, [ChainCatcher's summary](https://www.chaincatcher.com/en/article/2316516) of the alert stated. PANews linked to the original post on SlowMist's X account, where the security firm put the loss at about $143.7K.

Recorded withdrawals were swapped into Binance-pegged USDT through ExchangePool, FlashMall's pointMint mechanism, and PancakeSwap V3. Close to 143,780 USDT reached the flagged wallet, which BscScan displayed with a dollar valuation of $143,700. The address moved the same token quantity through a separate swap less than a minute later, [the report stated](https://crypto.news/flashmall-exploit-trading-vault-143700-loss/).

After the attack, BscScan showed zero MUSD and zero MAI in the vault as of Thursday morning Eastern time, leaving neither token on hand to pay withdrawals from that contract. The depletion concerns the specific trading contract SlowMist identified, and the security firm had not reported additional losses involving other FlashMall contracts. [The account](https://crypto.news/flashmall-exploit-trading-vault-143700-loss/) did not say how many users held assets in the vault, and FlashMall had not publicly announced reimbursement terms or a plan to restore liquidity.

The loss came during a stretch of DeFi accounting failures. The November ACryptoS incident let attackers receive vault shares worth more than the deposits behind them, [according to the report](https://crypto.news/flashmall-exploit-trading-vault-143700-loss/). Researchers estimated the Dec. 24 o2 exchange exploit at $497,000 across 14 of the platform's 17 markets on Fuel Network, with inconsistent trade settlement allowing an unauthorized party to receive assets without the corresponding purchase amount being deducted. Panoptic's Dec. 29 postmortem tied its Dec. 18 breach to three accounting errors that went undetected during four security assessments, producing estimated losses of $438,000 across three blockchain networks. Developers later closed outstanding positions across 29 liquidity pools to let users withdraw remaining customer assets, [crypto.news reported](https://crypto.news/flashmall-exploit-trading-vault-143700-loss/).

In November, SlowMist estimated losses of $665,000 across 77 ACryptoS vaults operating on BNB Chain, Arbitrum, Polygon, Base, and Optimism. The yield aggregator stopped accepting deposits and told users to withdraw remaining funds, [the same report](https://crypto.news/flashmall-exploit-trading-vault-143700-loss/) said.

FlashMall had not published a notice about withdrawals or reimbursement on its public homepage as of the Dec. 31 report, and the vault's reported MUSD and MAI balances remained at zero. The alert did not identify a recovery plan or a deadline for affected users to claim assets.
