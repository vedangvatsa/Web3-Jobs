---
title: Ethereum Foundation sets retirement path for legacy 0x00 validators
ogTitle: "ETHEREUM FOUNDATION SETS RETIREMENT PATH FOR LEGACY 0X00 VALIDATORS"
description: "The Ethereum Foundation said the Heze upgrade will reject new deposits for 0x00 validators and the later Izar fork is expected to exit the remaining 8,509, locking about 317,300 ETH."
image: /images/news/validators0x00.jpg
imageCaption: "The Equinix AM3 and AM4 data centers in Amsterdam. Photo: Choinowski via Wikimedia Commons (CC BY-SA 4.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Datacenter_Equinix_AM3_%26_AM4_Amsterdam.jpg
category: News
data-ai-hint: data center buildings amsterdam
publishedDate: '2027-01-01'
lastUpdated: '2027-01-01'
---

The Ethereum Foundation said in a [blog post](https://blog.ethereum.org/2026/12/31/disallow-new-0x00-validators) on Dec. 31 that the network will stop creating validators with legacy 0x00 withdrawal credentials at the Heze upgrade, expected in 2027. Deposits that would create a new 0x00 validator will be skipped and the ETH will not be recoverable. Existing 0x00 validators keep working at Heze but are expected to be exited at the following fork, Izar, with their balances locked.

Core developers scheduled the change, EIP-8365, for Heze on All Core Devs Consensus call #193 on Dec. 10, according to the post by Barnabas Busa. No mainnet activation dates have been set for either upgrade.

## What changes at Heze

The rule is a small change to how the consensus layer processes pending deposits. A deposit for a new public key with 0x00 credentials is skipped and no validator is created, and the ETH stays in the deposit contract permanently. Deposits already waiting in the pending queue are not exempt, because the rule applies when a deposit is processed rather than when it was submitted. Top-ups to existing validators, including 0x00 validators, continue to work, and deposits that create 0x01 or 0x02 validators are unaffected.

The deposit contract itself does not change and will still accept a 0x00 deposit transaction. The deposit is only dropped later on the consensus layer. There are no execution layer changes. The post says alternatives that would refund or hold these deposits were discussed, and developers decided to keep the EIP as written.

## Why the format is being removed

0x00 is the original withdrawal credential format from Ethereum's proof-of-stake chain at launch in 2020. A validator's balance is controlled by a BLS withdrawal key and there is no execution address, so it cannot receive withdrawals until it is converted. Since the Shapella upgrade in April 2023, an operator can make a one-time conversion to 0x01 by signing a BLS to execution change with the withdrawal key.

The foundation counted 8,509 active 0x00 validators as of Dec. 10, holding about 317,300 ETH. That population once stood near 600,000. Its decline has stalled, with only a few dozen conversions included per month. Several hundred of the remaining validators have not attested in more than six months, which the post says suggests their keys are lost. Only 58 new 0x00 validators were created in 2026.

Ethereum is preparing to move from BLS signatures to post-quantum signature schemes. Converting out of 0x00 requires a BLS signature, and once BLS signatures can be forged that proof no longer means anything, so the 0x00 format has to go before the switch, [CoinMarketCap reported](https://coinmarketcap.com/academy/article/ethereum-retire-0x00-validators-lost-eth).

## What happens at Izar

Izar is expected to remove the 0x00 to 0x01 conversion and to begin the move to post-quantum keys, which are registered from a validator's withdrawal address. A 0x00 validator has no withdrawal address and cannot register a post-quantum key, so the foundation expects Izar to exit all remaining 0x00 validators. Their ETH would stay on the consensus chain where nobody can spend it. The post states that the ETH is not burned and that a later upgrade could add a recovery method, but none is proposed and there is no guaranteed timeline.

A separate, unscheduled proposal, EIP-8433, would exit remaining 0x00 validators after a grace period while keeping the credential conversion available, [The Defiant reported](https://cryptonews.net/news/ethereum/33972462/).

The same report said Ben Edgington, who moderates the consensus-layer calls, told readers on Thursday that core developers had not formally decided how Izar will treat 0x00 validators and that the foundation post overstated what was settled. The post itself describes the Izar outcomes as expected or likely. Under the work-in-progress Izar specification, validators still on 0x00 could not register for the new signatures or continue validating, and the draft removes the option to set a withdrawal address.

## How operators migrate

Validators that still hold their BLS withdrawal key or its mnemonic can convert to 0x01. Operators who run validators for clients may need the client to sign because the withdrawal key is usually held by the client. The execution address set during the change cannot be altered afterward, so the foundation says it must be one the operator controls. A validator can then optionally move from 0x01 to 0x02 compounding credentials through EIP-7251.

The Staking Launchpad already rejects deposit data with 0x00 credentials, but the post warns that other tools may still produce them when a withdrawal address is left blank. It tells operators to check that the withdrawal_credentials field starts with 01 or 02 before sending a deposit, to regenerate old deposit data, and to audit any pre-signed deposits held in storage.
