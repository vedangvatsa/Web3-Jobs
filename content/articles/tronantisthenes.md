---
title: TRON Sets Jan. 25 Deadline for Mandatory Antisthenes Node Upgrade
ogTitle: "TRON SETS JAN. 25 DEADLINE FOR MANDATORY ANTISTHENES NODE UPGRADE"
description: "TRON's developer community released GreatVoyage-v4.8.3, a mandatory node upgrade that must be installed by 23:59 Singapore time on Jan. 25, 2027, and includes tighter signature checks and a plan to wind down Bancor trading."
image: /images/news/tronantisthenes.jpg
imageCaption: "TRON founder Justin Sun in an August 2023 headshot. Photo: MelfarraTron via Wikimedia Commons (CC BY-SA 4.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Justin_Sun-1_(cropped).jpg
category: News
data-ai-hint: Justin Sun TRON founder portrait
publishedDate: '2027-01-01'
lastUpdated: '2027-01-01'
---

TRON node operators must install the network's GreatVoyage-v4.8.3 software release by 23:59 Singapore time on Jan. 25, 2027, the TRON Developer Community said in its [release announcement](https://developers.tron.network/docs/announcements). The notice calls the release, codenamed Antisthenes, a mandatory upgrade to avoid interrupted node synchronization.

The release was published on [GitHub](https://github.com/tronprotocol/java-tron/releases/tag/GreatVoyage-v4.8.3) on Dec. 21, and the community later announced the Jan. 25 cutoff. [crypto.news](https://crypto.news/tron-mandatory-node-upgrade-january-25-2027) reported that the software became available on Dec. 21 after earlier testing on the network's Nile testnet, and that TRON DAO posted the deadline on X on Dec. 31.

The announcement lists four main sets of changes: enhanced transaction and signature validation; optimized TVM resource accounting and voting power management; improved peer-to-peer network communication and block synchronization; and improved request validation and error handling across HTTP, gRPC and JSON-RPC interfaces, along with new node management APIs.

The community said the new governance proposals introduced in the release require approval through on-chain voting before they can take effect. "Upgrading your node does not automatically activate the corresponding rules," it wrote. The report said four new network parameters require the relevant block version to reach an 80% activation threshold, followed by approval of governance proposals.

## Upgrade steps

TRON's [upgrade guide](https://tronprotocol.github.io/documentation-en/releases/upgrade-instruction/) tells operators to download the latest software package, stop their existing nodes and back up executable files, configuration settings and blockchain databases before installing the new version. After restarting, operators are told to monitor synchronization progress, inspect system logs and verify that their nodes continue processing blocks at the current mainnet height.

Separate instructions apply to block-producing Super Representatives that run primary and backup nodes. They must upgrade their backup machines first and confirm successful block production before replacing the software on their original primary nodes, [the report](https://crypto.news/tron-mandatory-node-upgrade-january-25-2027) said.

The release notes describe TIP-935 as a change that hardens ECDSA signature validation. Crypto.news reported that the network uses ECDSA signatures to authenticate transactions, and that once the relevant governance parameter is active, transaction signatures in blocks must be between 65 and 68 bytes.

Another change is TIP-937, which sets a two-stage process for shutting down the Bancor trading mechanism built into the TRON protocol. Crypto.news reported that the proposal documented 186 trading pairs, the newest created in April 2024, and that a review of 20 months of transactions found no Bancor-related activity among the creators of 107 pools that still held assets. At the time of the proposal, those pools held 940,286 TRX under the control of their creators, according to that report.

The first stage disables new trading pair creation, liquidity additions and trading operations while preserving the ability of pool creators to withdraw their funds. A second governance proposal would later disable withdrawals and permanently close the remaining Bancor operations. Funds left in the pools will not be transferred automatically when the final stage takes effect, while historical trading pair information will remain accessible through read-only network interfaces. Decentralized exchanges operating through independent smart contracts on TRON are not affected by the closure, the report said.

## Network and interface changes

The GitHub release notes list TIP-944 as an optimization of TVM voting power management and TIP-945 as an optimization of TVM resource processing. The release also integrates libp2p into java-tron and changes how nodes discover and authenticate one another, download blockchain data and recover interrupted connections. Crypto.news reported that malformed requests and incorrectly formatted parameters will return errors more consistently, and that two new administrative interfaces for managing peer connections are disabled by default.

The release notes also state that SM2 and SM3 support was removed, and that JAR files in the release are signed with two GPG keys. The announcement says the release is ready for deployment and directs operators to complete the upgrade before the Singapore-time deadline.
