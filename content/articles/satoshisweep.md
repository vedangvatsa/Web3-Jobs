---
title: Owners move 1,350 BTC from 2009 mining rewards into new addresses
ogTitle: "1,350 BTC FROM 2009 REWARDS MOVES"
description: Owners swept 1,350 bitcoin out of 27 untouched Satoshi-era mining rewards in early December, and Arkham assessed that one 50 BTC spend on Dec. 5 did not come from Satoshi Nakamoto.
image: /images/news/satoshisweep.jpg
imageCaption: "An Avalon bitcoin miner. Photo: ngzhang via Wikimedia Commons (CC BY-SA 3.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Avalon3_single.jpg
category: News
data-ai-hint: bitcoin mining hardware
publishedDate: '2026-12-06'
lastUpdated: '2026-12-06'
---

Owners swept 1,350 bitcoin out of 27 block rewards that had sat untouched since they were mined nearly 17 years ago, according to an [Unchained count of on-chain transactions](https://unchainedcrypto.com/owners-of-satoshi-era-bitcoin-rewards-move-69-million-out-of-old-public-key-format/) as of 2:26 p.m. ET on Dec. 3. The rewards, 50 BTC apiece, came from blocks 29,989 through 33,935, mined between Dec. 16, 2009 and Jan. 10, 2010, and were worth about $69 million at bitcoin's CoinGecko price of $51,372 at 3:03 p.m. ET.

The sweeps came in two bursts. Sixteen went through overnight from 11:27 p.m. ET on Wednesday to 4:03 a.m. ET on Thursday, and a second wave of 11 more began at 10:56 a.m., with the latest at 1:28 p.m., Unchained reported. Every sweep paid into a separate new address, and none of those destinations had sent coins onward at Unchained's last check, so there was no on-chain sign of an exchange deposit. Unchained noted that more may follow.

## Why the address type matters

All 27 rewards were held in pay-to-public-key (P2PK) outputs, an early script type that records the public key itself on the blockchain. Most newer address types publish only a hash of the key until the coins are spent. A quantum computer of sufficient scale could in principle calculate the matching private key from a visible public key, which is why these old outputs draw attention as governments and researchers push for quantum-proof cryptography. All 27 destinations in the sweeps were pay-to-witness-script-hash addresses, one of the hash-based types. The transfers landed as bitcoin fell sharply after the National Security Agency and major technology companies urged a move to quantum-proof encryption, [Unchained noted](https://unchainedcrypto.com/owners-of-satoshi-era-bitcoin-rewards-move-69-million-out-of-old-public-key-format/).

Bitwise European head of research Andre Dragosch [wrote on X](https://unchainedcrypto.com/owners-of-satoshi-era-bitcoin-rewards-move-69-million-out-of-old-public-key-format/) that early P2PK outputs "expose the public key, which is more theoretically vulnerable to future quantum attacks than modern address types." In the same post he said the transfers were "not originating from the Patoshi wallets" that researchers link to Bitcoin creator Satoshi Nakamoto. On-chain analyst Mignolet wrote that "what has been confirmed is a transfer of funds between wallets, not a sale."

## One 50 BTC spend, not Satoshi

A separate transaction confirmed on Dec. 5 spent a 50 BTC reward from block 30,178, mined on Dec. 18, 2009, in block 978,871 at 10:53:51 GMT, [CryptoSlate reported](https://cryptoslate.com/not-satoshi-bitcoin-wallet-moves-50-btc-mined-in-2009/). The spend combined the reward with four smaller inputs worth 546 to 548 satoshis apiece, paid a 1,219-satoshi fee, and left 50.00000969 BTC in a single SegWit script-hash output.

Blockchain tracker Lookonchain said Arkham Intelligence had earlier labeled the wallet as Satoshi Nakamoto. Arkham replied that while it saw characteristics consistent with the Patoshi pattern, its analysis of how the coins moved pointed to a different entity. "We believe these movements are therefore likely attributable to that entity, not Satoshi Nakamoto," Arkham said. The company added that 124 of 130 other 50 BTC rewards from 2009 and 2010 that moved since Dec. 3 showed the same transaction behavior, and that its Dec. 4 analysis of 68 early rewards labeled none of the addresses as Satoshi Nakamoto. Arkham also rejected reports that its labels had been compromised, [according to CryptoSlate](https://cryptoslate.com/not-satoshi-bitcoin-wallet-moves-50-btc-mined-in-2009/). The new output from the Dec. 5 spend was still unspent as of 13:11 GMT that day.

The key controller's identity remains unverified. The original reward was locked directly to a public key, and spending the four smaller inputs revealed the same public key recorded in the 2009 coinbase, which is the on-chain link between the early reward and the address Arkham discussed. Those four inputs came from a single legacy address beginning with 16pLdM, and a separate check showed the coinbase output of Bitcoin's block 1 was still unspent, according to [the same analysis](https://cryptoslate.com/not-satoshi-bitcoin-wallet-moves-50-btc-mined-in-2009/).
