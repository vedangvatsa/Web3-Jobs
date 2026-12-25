---
title: Analysis finds most Bitcoin outputs too small for a 1% fee quantum-safe spend
ogTitle: "MOST BITCOIN OUTPUTS TOO SMALL FOR 1% FEE QUANTUM-SAFE SPEND"
description: A Delving Bitcoin analysis estimates that only 11.37% to 23.92% of unspent outputs could pay for a full-size SHRINCS signature while keeping fees within 1% of the output value, though those outputs hold over 99% of bitcoin.
image: /images/news/quantumfee.jpg
imageCaption: "A physical Bitcoin challenge coin rests on a dark surface. Photo: Isokivi via Wikimedia Commons (CC BY-SA 3.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Bitcoin_%22challenge_coin%22.jpg
category: News
data-ai-hint: physical bitcoin coin
publishedDate: '2026-12-25'
lastUpdated: '2026-12-25'
---

Only 11.37% to 23.92% of Bitcoin's unspent transaction outputs could pay for a full-size quantum-resistant SHRINCS signature while keeping the transaction fee at or below 1% of the output's value, according to an analysis [posted on a Bitcoin developer forum](https://delvingbitcoin.org/t/how-much-of-the-utxo-set-could-pay-for-its-own-shrincs-spend/3977) on Dec. 23. The outputs that pass that test hold between 99.642% and 99.948% of the value in the unspent output set.

The author, who posts as Faycal and whose profile lists them as founder of HyperVelocity, framed the question around a wallet recovering from a backup with a single output to spend. The post is backed by a [public repository](https://github.com/FF-GardenFn/shrincs-plus-research/tree/main/proposal/background/spend-affordability) with the data and a Python script that reproduces the tables.

The model prices one hypothetical transaction: one input to one 43-byte P2MR output, no change, with a depth-one leaf and a 48-byte key plus its type byte. It uses daily median fee rates from Oct. 20 to Dec. 18, 2026, and counts an output as passing if the fee stays at or below 1% of its value on at least 54 of those 60 days. The 54th cheapest day had a rate of 1.94 satoshis per virtual byte.

At 5,777 bytes, the full draft stateless SHRINCS signature, the sweep weighs 1,562 virtual bytes and costs 3,031 satoshis at that rate. An output needs at least 303,100 satoshis, or about 0.003031 BTC, to pass. At 548 bytes, the shortest stateful path, the transaction weighs 254 virtual bytes, costs 493 satoshis, and requires at least 49,300 satoshis. The repository lists a 5,131-byte mixed-layers construction and a hypothetical 1,500-byte size between them.

Because the underlying dataset groups 161,904,457 outputs unspent at block 978,959 into 15 amount bands, the results are ranges rather than exact shares. The repository says the figures were recomputed by other programs written separately and none differed, but no reader outside the project has checked them, and the forum post had no replies as of Dec. 24, [Unchained reported](https://unchainedcrypto.com/most-bitcoin-outputs-are-too-small-for-a-cheap-quantum-safe-spend-analysis-finds/).

The analysis also tests how current signatures perform under the same rule. A Taproot key-path spend of the same shape, weighing 111 virtual bytes, passes for 26.83% to 39.39% of outputs. The repository attributes most of the gap to the 1% fee limit applied to small outputs, not to SHRINCS specifically. The median output holds at most 4,903 satoshis, which at a 1% fee buys at most 25 virtual bytes at the reference rate; the transaction stripped of its signature is already 94 bytes.

At 5,131 bytes, the passing share is 11.91% to 23.92% of outputs, and at 1,500 bytes it is 23.92% to 28.68%. At 1,500 bytes, reaching a quarter of all outputs depends on whether at least 1,749,637 outputs held between 95,500 and 99,999 satoshis at that block, a count the published bands cannot settle. The corresponding passing shares of value are 99.686% to 99.948% at 5,131 bytes, 99.948% to 99.985% at 1,500 bytes, and 99.948% to 99.990% at 548 bytes.

The repository states several limits on the result. These are outputs, not people, and the chain does not identify how many owners hold them. The model does not include the cost of first moving coins into a new address or any saving from combining several outputs in one transaction. It reprices at historical daily rates, and the 60-day window was cheap compared with earlier years, so a day under the limit is not a prediction that a spend confirms. The 1% fee limit and the 54-day requirement are assumptions the author says anyone can change.

The 5,777-byte and 548-byte sizes come from the SHRINCS proposal as read on Dec. 22, while 5,131 bytes is the repository's own mixed-layers design with an open security analysis and 1,500 bytes has no construction behind it. SHRINCS appears in two competing Bitcoin upgrade plans, Waystone and Hashstone, neither of which is final, [the report noted](https://unchainedcrypto.com/most-bitcoin-outputs-are-too-small-for-a-cheap-quantum-safe-spend-analysis-finds/).
