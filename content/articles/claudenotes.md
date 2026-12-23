---
title: Anthropic publishes 222 Claude cryptography notes covering Bitcoin and Zcash quantum designs
ogTitle: "ANTHROPIC PUBLISHES 222 CLAUDE CRYPTOGRAPHY NOTES COVERING BITCOIN AND ZCASH QUANTUM DESIGNS"
description: Anthropic posted a public GitHub repository of 222 cryptography notes written by Claude, including reviews of post-quantum designs for Bitcoin and Zcash.
image: /images/news/claudenotes.jpg
imageCaption: "Secretary of State Peter Kyle visits Anthropic in San Francisco. Photo: Department for Science, Innovation and Technology via Wikimedia Commons (CC BY 2.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Secretary%20of%20State%20Peter%20Kyle%20visits%20Anthropic%20in%20San%20Francisco.%20(54098999333).jpg
category: News
data-ai-hint: Anthropic office visit in San Francisco
publishedDate: '2026-12-23'
lastUpdated: '2026-12-23'
---

Anthropic published a public GitHub repository of 222 cryptography notes marked "By Claude" on Tuesday, December 22, 2026, without a blog post or a public announcement. The collection, posted at [anthropics/crypto-notes](https://github.com/anthropics/crypto-notes), includes a 17-chapter review of a proposed Bitcoin cryptography upgrade and a separate analysis of Zcash's next-generation privacy design.

The repository holds folders numbered 000001 through 000222, and each note's opening page carries the line "By Claude." Its initial release commit is attributed to an account named Claude. The project describes the contents as "rough notes and working ideas related to cryptography research" presented "as is," and the readme states that pull requests and issues will not be accepted.

## The Bitcoin review

Note 000011 examines a Bitcoin design that Antoine Poinsot and nine co-authors [posted on December 7](https://delvingbitcoin.org/t/design-for-a-bitcoin-cryptography-upgrade/3338). Under that proposal, an ordinary output can be spent through one of several scripts called leaves. An everyday leaf uses small signatures on the elliptic curve P-521, while a permanent backup leaf uses SHRINCS, a post-quantum signature scheme built from SHA-256.

The [Claude note](https://github.com/anthropics/crypto-notes/tree/main/notes/000011-bitcoin-upgrade) concludes that a backup leaf is adequate for a single owner, who would pay higher fees after the everyday leaf is disabled, but not for shared contracts such as payment channels. In a payment channel, each party can withdraw independently because the other signed an exit transaction in advance. If that signature covers only the elliptic-curve leaf and the leaf is disabled, the note says either party can freeze the other's money.

To address that risk, the note proposes a "cover condition": whenever a party relies on a transaction confirming through an everyday leaf, that party must be able to complete the same transaction through a backup leaf without assistance and without giving other parties a new way to spend the funds. The note builds a Lightning-style channel that meets the condition.

It also estimates block capacity for the design. A block could hold 4,728 payments made with current Taproot outputs, 3,361 payments through P-521 leaves, or 321 payments through stateless SHRINCS backups, according to the note. A stateless SHRINCS signature takes 5,777 bytes, while a signer that tracks state can produce signatures as small as 548 bytes.

The review also compares SHRINCS with FAEST, a signature scheme built on AES. It finds that FAEST with fast parameters produces smaller signatures and cuts signing time by a factor of 100 while multiplying verification time by two to three, and it concludes that hash-based signatures are the better fit for keys that sign on rare occasions.

The review arrived after the Bitcoin proposal changed. Bitcoin Core developer Pieter Wuille [published a revised design called Waystone](https://delvingbitcoin.org/t/waystone-bitcoin-cryptography-upgrade-proposal/3789) on December 17, dropping the expected disabling of P-521 leaves and a Tripwire rule that would have shut those leaves off if a publicly known key were spent. The Bitcoin Magazine report on the release noted that the Claude note's findings on backups, payment channels and block space still apply to Waystone, which keeps backup SHRINCS branches optional.

## The Zcash note

A second note, [000012](https://github.com/anthropics/crypto-notes/blob/main/notes/000012-pq-zcash/README.md), uses Tachyon, Zcash's proposed next-generation design, to test replacing elliptic curves with hash-based and lattice-based cryptography. It calls Zcash "perhaps the most sophisticated cryptography ever deployed" while stating that it does not propose any change to Zcash itself.

The findings describe steep costs. A hidden amount occupies 32 bytes with elliptic curves but requires 594 bytes in the note's lattice version, and its final proofs range from 60 kilobytes to 84 kilobytes against 17.7 kilobytes for Tachyon today. None of the four leading designs it evaluates yet includes a full privacy proof or a proven level of quantum security.

A Bankless report on the release said ZEC rose about 18 percent in an hour to roughly $714 after a line from the Zcash note spread on X. That report also said the notes do not account for Zcash's NU8 upgrade, which brought post-quantum transparent addresses to mainnet the previous week.

Anthropic has now released cryptography material twice in a month. The Bankless report linked the notes to the company's lattice attack research published in late November. The repository had 952 stars on GitHub at the time of writing.
