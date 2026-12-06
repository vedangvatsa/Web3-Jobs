---
title: Cloudflare Moves Full Post-Quantum Deadline Up to 2027
ogTitle: "CLOUDFLARE MOVES FULL POST-QUANTUM DEADLINE UP TO 2027"
description: Cloudflare said on Dec. 3 it will move every product and internal system to post-quantum cryptography by the end of 2027, two years earlier than its 2029 target, citing AI-accelerated research and a joint US agency statement.
image: /images/news/cloudflarepq.jpg
imageCaption: "The entrance area of a Cloudflare office. Photo: HaeB via Wikimedia Commons (CC BY-SA 4.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Cloudflare_office_entrance_area.jpg
category: News
data-ai-hint: cloudflare office entrance
publishedDate: '2026-12-06'
lastUpdated: '2026-12-06'
---

Cloudflare on Dec. 3 said it will finish moving its products and internal infrastructure to post-quantum cryptography by the end of 2027, two years earlier than the 2029 target the company set earlier this year. In a [blog post](https://blog.cloudflare.com/project-quantum-leap) titled "Project Quantum Leap," authors JP Aumasson, Mari Galicer, Sharon Goldberg and John Graham-Cumming wrote that every system that depends on RSA or elliptic-curve cryptography will switch to post-quantum algorithms on the new schedule.

The company tied the acceleration to AI-accelerated research and to a joint statement issued Dec. 2 by the Office of the National Cyber Director, the National Security Agency and the Cybersecurity and Infrastructure Security Agency, which the [blog post quotes](https://blog.cloudflare.com/project-quantum-leap). "When we started upgrading to post-quantum cryptography in 2016, the reason was quantum computers. AI-accelerated research has given us a second reason, and a reason to move faster," the post says. The agencies wrote that new discoveries "impact the security of some cryptography currently in use," while assessing that recent advances "do not present an immediate and widespread threat to that cryptography."

Cloudflare's earlier plan, [published in April](https://blog.cloudflare.com/post-quantum-roadmap/), had set 2029 for a complete switch across its product suite. [PostQuantum.com](https://postquantum.com/security-pqc/cloudflare-post-quantum-acceleration/) reported that the December plan pulls the end date forward while keeping the same technical building blocks: ML-DSA for signatures, Merkle Tree Certificates for the web PKI, and post-quantum key agreement.

## The new milestones

The company listed four dated milestones. By the end of 2026, key system components including Cloudflare's internal certificate authority must support post-quantum cryptography, which the post says unblocks migration for the rest of the company. By the end of the first quarter of 2027, Cloudflare expects to be ready to issue post-quantum Merkle Tree Certificates for the WebPKI and its planned certificate authority. By the end of the second quarter, internal and customer-facing interfaces should support post-quantum JWT tokens and post-quantum encrypted and authenticated TLS and SSH. During 2027, all products and internal infrastructure are to become fully post-quantum, and Cloudflare will require critical vendors to use post-quantum cryptography to protect its data.

[OnchainBeat](https://onchainbeat.com/news/2026/12/cloudflare-moves-full-post-quantum-switch-up-to-2027/) reported the same schedule and noted that 73% of human connections to Cloudflare's network already use post-quantum encryption. The blog post states that those connections still rely on classical certificates to authenticate the remote side, which is the gap the new timeline is meant to close. OnchainBeat also wrote that the decision follows the Dec. 2 joint statement, in which the agencies said the government had further sped up its move to post-quantum standards even while calling the current advances no immediate widespread threat.

Cloudflare said it upgraded encryption first on purpose. Traffic recorded today can be stored and decrypted later once key exchange is broken, so long-lived private data needed post-quantum encryption early; breaking a signature scheme later would not expose conversations already captured. AI-accelerated research changed that assessment, the authors wrote, and replacing authentication systems across the internet could take years. Authentication covers certificates and tokens that prove who is on the other end of a connection; encryption covers the confidentiality of the data in transit.

Matthew Prince, Cloudflare's co-founder and chief executive, had [said on X](https://x.com/eastdakota/status/2128489246545867062) the morning of Dec. 3 that the company was moving the deadline from 2029 to 2027 "with the goal of most critical systems by the end of Q1," according to PostQuantum.com. Neither Prince nor the blog authors named a specific curve, key size or attack behind the change. PostQuantum.com also reported that Cloudflare's April roadmap, written by Bas Westerbaan, had placed full completion in 2029 and mid-2027 for authenticating visitor connections with Merkle Tree Certificates.

Cloudflare plans to issue its first Merkle Tree Certificates in early 2027 for hostnames proxied through its network, free of charge, as with its other post-quantum upgrades. The company completed a pilot of the certificates with Chrome earlier this year. Customers already get post-quantum key agreement by default on visitor connections when their browsers support it, a default that has been on since 2022.

The company said it cannot finish the work alone because most cryptographic connections involve more than one party, and that it will work with standards bodies, vendors and open-source projects on the upgrade. The first milestone, key components including the internal certificate authority supporting post-quantum cryptography by the end of 2026, is the one Cloudflare said will unblock everything else.
