---
title: Aragon adds post-quantum approval layer to existing multisigs
ogTitle: "ARAGON ADDS POST-QUANTUM APPROVAL LAYER TO EXISTING MULTISIGS"
description: Aragon launched a post-quantum multisig setup that requires approval from both an existing ECDSA multisig and a new post-quantum approver, with Zama as the first user.
image: /images/news/aragon.jpg
category: News
data-ai-hint: Quantum computer hardware in a laboratory
publishedDate: '2026-12-23'
lastUpdated: '2026-12-23'
imageCaption: "Dilution refrigerator hardware used in quantum computing research at Chalmers University of Technology. Photo: Anita Fors (Chalmers) via Wikimedia Commons (CC BY-SA 4.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Quantum-computer-Chalmers_2017.jpg
---

Aragon launched a post-quantum multisig setup on December 22 that lets teams add a post-quantum approval layer to existing multisig wallets without replacing their current keys or rewriting the Aragon Multisig contracts.

The product is live on Ethereum and every chain where Aragon is deployed, including Base, Arbitrum, Monad, Polygon and Optimism, according to the [announcement](https://blog.aragon.org/post-quantum-multisig). Privacy protocol Zama is the first project to implement it.

Under the setup, a team keeps its existing ECDSA multisig and adds a separate post-quantum approver. On the default fast path, both the existing multisig and the post-quantum approver must approve a transaction before it executes. Aragon said post-quantum approval alone can never authorize execution.

The company also offers an optional slow path that lets transactions approved by the existing ECDSA multisig execute after a fixed, cancellable delay without post-quantum approval. Aragon said that path is meant to keep operations running if the post-quantum approver becomes unavailable or compromised.

The post-quantum approver can be a single signer, a multi-party group, a copy of the existing multisig membership and thresholds, or a third party. Aragon's Staged Proposal Processor coordinates approvals and execution, and signature verification, approval and execution all happen onchain.

The architecture is designed to accept different post-quantum signature schemes, including leanSPHINCS, the scheme currently selected for Ethereum's protocol-level transition. Aragon said the approach was reviewed by Ethlabs and other ecosystem experts to align with Ethereum's PQAI27 effort.

Zama CEO Rand Hindi said the privacy protocol already had post-quantum security on its roadmap and wanted redundancy while standards evolve. "Requiring approval from both our existing multisig and a post-quantum one gives us redundancy now, and the flexibility to adapt as standards evolve," Hindi said in the [release](https://chainwire.org/2026/12/22/aragons-post-quantum-multisig-solution-secures-onchain-assets-now/).

Aragon CEO Anthony Leutenegger said most public discussion of post-quantum security still centers on roadmaps. "Teams securing critical onchain systems can take action today," Leutenegger said in the announcement.

The company said its multisig infrastructure secures more than $1 billion in onchain assets for protocols including Zama, Katana and Taiko, and that its systems have supported more than 300 projects since 2017. Those figures cover Aragon's existing infrastructure rather than the new post-quantum layer alone.

TokenPost [reported](https://www.tokenpost.com/news/technology/80537) that the solution covers six named networks and preserves existing ECDSA keys. The launch comes as Ethereum researchers and developers work through a broader post-quantum transition, while Aragon positions the add-on as an interim measure during that process.

Aragon said the setup requires no changes to the Aragon Multisig or its underlying infrastructure. The post-quantum signature scheme is added as a separate security layer, and each signer's smart account verifies its own signature onchain before submitting an approval to the multisig.

The multisig records approvals from signer accounts rather than verifying signatures itself, so Aragon says it can accept new signature schemes without changing the contract. By contrast, multisigs that collect signatures offchain must verify them in the multisig contract, which ties their verification logic to the schemes they support. Aragon said it uses the Aragon OSx core, modular plugins and permission system to let teams change security mechanisms without replacing the underlying system.

The product is available through Aragon's Professional Signer Services. The company's preparation process includes identifying critical and long-lived keys, mapping the contracts, permissions and assets those keys control, assessing custody and signing infrastructure, and designing key rotation, migration and recovery procedures. Aragon said ongoing engagements can include independent signing infrastructure, transaction review and co-signing, and operational continuity.

Aragon said adding a new signature scheme does not give it independent authority over execution because post-quantum approvals are incorporated into the existing approval framework.

Aragon said teams can rotate or retire signature schemes as standards harden, and that the setup is meant to cover the period before Ethereum completes its protocol-level transition.
