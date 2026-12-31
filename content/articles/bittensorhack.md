---
title: Bittensor co-founder pledges to repay users after $39M hack
ogTitle: "BITTENSOR CO-FOUNDER PLEDGES TO REPAY USERS AFTER $39M HACK"
description: "Jacob Steeves said about 230,000 TAO was moved from large Bittensor accounts, 91,000 TAO has been recovered and affected users would be compensated in TAO over the coming weeks."
image: /images/news/bittensorhack.jpg
imageCaption: "Server racks and cable trays inside a data center. Photo: BalticServers.com via Wikimedia Commons (CC BY-SA 3.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:BalticServers_data_center.jpg
category: News
data-ai-hint: data center server racks
publishedDate: '2026-12-31'
lastUpdated: '2026-12-31'
---

Bittensor co-founder Jacob Steeves pledged to compensate users after an attacker moved roughly 230,000 TAO from some of the network's largest accounts on Dec. 30, an incident that halted block production. Steeves, who posts as Const, said 91,000 TAO had been recovered and would be returned, while 159,000 TAO had left the chain, [Cointelegraph reported](https://cointelegraph.com/news/bittensor-co-founder-pledges-reimburse-users-following-39m-hack). The report put the value of the transferred tokens at about $39 million, with the recovered share worth $14.3 million and the off-chain share worth $25 million.

[Unchained](https://unchainedcrypto.com/suspected-exploit-prompts-bittensor-to-halt-its-blockchain/) reported that Steeves estimated the total moved at about 230,000 TAO and said the attack targeted large accounts. The founder wrote in Bittensor's official Discord that he was "personally committed to a path which ensures all affected users be restituted in TAO denominated terms ex-gratia over the coming weeks," according to [crypto.news](https://crypto.news/bittensor-hack-sees-91000-tao-recovered-as-co-founder-pledges-compensation/). Ex gratia describes a voluntary payment made without admitting a legal obligation.

The figures in the statement do not add up exactly. Crypto.news noted that 91,000 recovered TAO plus 159,000 TAO that left the chain equals 250,000 TAO, roughly 20,000 more than Steeves' initial estimate of 230,000, and he did not explain the difference. The report said Steeves described funds that moved through cross-chain bridges as unrecoverable and did not specify where compensation would come from or when payments would begin.

Steeves said technical evidence "strongly points" to a vulnerability in RISC Zero, third-party software used to check cryptographic proofs, rather than Bittensor's core code. The [RISC Zero security advisory](https://github.com/risc0/risc0/security/advisories/GHSA-2hwm-f3w3-mqh4) published Dec. 15 rated the issue critical and said three under-constrained circuits could let a prover produce receipts verifying a false statement in versions through 3.1.0. The flaws affected every receipt type and the on-chain Groth16 verifier across the risc0-zkvm, risc0-circuit-rv32im, risc0-circuit-recursion and risc0-groth16 crates, and version 3.2.0 fixes them, according to the advisory. It said receipts produced by earlier versions do not verify under 3.2.0 and must be regenerated, and that the 3.1.0 verifier was emergency-stopped on every chain on Dec. 30 and no longer accepts receipts.

Unchained reported that a Bittensor release published Dec. 29 still listed RISC Zero version 3.1.0, two weeks after the advisory. Steeves said the vulnerability was unknown when the package entered Bittensor's nodes and that the attacker targeted the network's wallet layer, transferring funds without authorization from account holders.

Developers moved to shut down the affected path. A [merged Subtensor pull request](https://github.com/RaoFoundation/subtensor/pull/3606) dated Dec. 30 says runtime 606 disabled proof-based post-quantum account migrations while keeping signed key bindings, already-bound accounts and governance recovery unchanged. Runtime 607 then cleared six invalid proof-based bindings created at blocks 9,832,964 through 9,833,874 so those accounts regained classical signing access, the pull request states. It says runtime 607 was already deployed on mainnet, testnet and devnet.

Unchained reported that its query of a public Bittensor node showed the five drained accounts all carried the same new key when the chain halted. The network stopped producing blocks at 1:22 a.m. ET on Dec. 30, and its planned restart was delayed, Cointelegraph reported.

Blockchain trackers followed the funds across chains. Crypto.news cited Lookonchain as saying a wallet beginning with 0xBace exchanged 55,734 TAO for 5,067 ETH, worth about $7.9 million at the time, within an hour, selling wrapped TAO on Ethereum through CoW Protocol. Unchained reported that TraceFast followed about 229,000 TAO out of five accounts, and that Lookonchain calculated one Ethereum wallet's sales brought in 7,871 ETH, or about $12.36 million.

Exchanges also restricted the token. Upbit closed TAO deposits and withdrawals at 12:59 a.m. ET, 23 minutes before the last block, while Bithumb scheduled a suspension for 1:05 a.m. ET and Coinbase disabled trading and staking, Unchained reported.

TAO fell 13.7% after the attack, trading at $156.86 by 3:20 p.m. UTC, according to Cointelegraph. Crypto.news noted that Bittensor halted its blockchain in July 2024 after an earlier exploit. Steeves said the team had begun approaching security partners to expand audits of third-party software, and Bittensor plans to share further technical details during its Novelty Search discussion, crypto.news reported.
