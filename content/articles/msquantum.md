---
title: Microsoft moves post-quantum encryption deadline to end of 2027
ogTitle: "MICROSOFT MOVES POST-QUANTUM ENCRYPTION DEADLINE TO END OF 2027"
description: "Microsoft will move critical products and services to hybrid post-quantum cryptography by the end of 2027, two years earlier than planned, citing AI-assisted cryptographic risk."
image: /images/news/msquantum.jpg
imageCaption: "Microsoft Building 92 on the company's Redmond campus. Photo: Coolcaesar via Wikimedia Commons (CC BY-SA 4.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Building92microsoft.jpg
category: News
data-ai-hint: microsoft building redmond campus
publishedDate: '2026-12-21'
lastUpdated: '2026-12-21'
---

Microsoft moved its target for transitioning critical products and services to hybrid post-quantum cryptography to the end of 2027, from 2029, the company said in a [blog post](https://www.microsoft.com/en-us/security/blog/2026/12/18/accelerating-the-transition-to-stronger-cryptography) published Dec. 18. Mark Russinovich, chief technology officer and deputy chief information security officer for Microsoft Azure, wrote that recent discoveries by frontier AI labs showed AI can find new attacks on the mathematics behind cryptography.

That work raises the risk that AI could find a critical weakness in classical algorithms, Russinovich said in the post. Hybrid cryptography combines classical encryption with post-quantum algorithms, an approach Microsoft said it expects to provide resilience if standards change later. The company had set a 2033 goal for making Windows, Office and other products quantum-safe in 2025, then moved the deadline to 2029 in June, [CNBC reported](https://www.cnbc.com/2026/12/18/microsoft-post-quantum-cryptography.html).

"In June, I wrote that the quantum-safe timeline had changed and our target to transition critical products and services was 2029," Russinovich wrote. "To mitigate this new risk we are taking several actions, starting with the acceleration of our target to end of 2027."

Microsoft said the accelerated work is underway and that it will publish an updated plan and roadmap in late January 2027. The company also plans to introduce secure cryptography and post-quantum readiness initiatives in Microsoft Security Exposure Management and Microsoft Perception in early 2027. Those tools are meant to help customers inventory certificates, algorithms, libraries and dependencies across applications, infrastructure and source code, then assess and prioritize the risks. For source code, a Microsoft tool called MDASH surfaces cryptographic findings as code scanning alerts in GitHub, according to the [announcement](https://www.microsoft.com/en-us/security/blog/2026/12/18/accelerating-the-transition-to-stronger-cryptography).

The acceleration follows a warning from the National Security Agency earlier in December that advances in AI may threaten current encryption. [Cointelegraph reported](https://cointelegraph.com/news/microsoft-speeds-up-post-quantum-encryption-overhaul-reuters) on Dec. 20 that the agency urged organizations managing national security systems to adopt quantum-resistant technology as soon as possible, and that delaying upgrades could expose sensitive information, raise costs and disrupt important systems.

Microsoft's customer guidance asks organizations to move workloads to the cloud, modernize on-premises systems and install patches, with priority for internet-facing infrastructure, sensitive data sent over open networks, remote access paths and systems that serve customers, the [blog post](https://www.microsoft.com/en-us/security/blog/2026/12/18/accelerating-the-transition-to-stronger-cryptography) states. For organizations adopting stronger cryptography, it recommends building an inventory of protocols, systems and algorithms, moving to a crypto-agile stack built on post-quantum standards and starting with TLS 1.3 on all networks. Where a system cannot be upgraded or retired in time, the company advises segmenting it from the rest of the network, restricting access and monitoring it closely.

CNBC reported that Microsoft is among the companies developing quantum computers, which might be able to defeat encryption algorithms that underlie legacy identity and authentication systems. Anthropic and OpenAI have disclosed AI-enabled mathematics breakthroughs this year, and cyberattacks have become more frequent as attackers use AI to exploit new vulnerabilities, [the report](https://www.cnbc.com/2026/12/18/microsoft-post-quantum-cryptography.html) said.

Microsoft joined the Linux Foundation's Post-Quantum Cryptography Alliance on Dec. 18. The alliance, established in 2024, is working on a cryptographic agility effort that would create an industry standard for changing algorithms without rewriting applications. Replacing an algorithm today can require organizations to identify, rewrite, retest and redeploy applications across their infrastructure, the [blog post](https://www.microsoft.com/en-us/security/blog/2026/12/18/accelerating-the-transition-to-stronger-cryptography) said. The proposed approach would let organizations change algorithms through a configuration update.

The company has worked on post-quantum cryptography since 2014 and created its Quantum Safe Program in 2023. It contributed to standards work at NIST and the International Organization for Standardization, and added post-quantum capabilities to SymCrypt, its core cryptographic library used in Windows, Azure Linux, .NET and other products. Microsoft also co-designed FrodoKEM, a lattice-based scheme that ISO standardized.

Microsoft said it recently joined Amazon, Anthropic, Apple, Cloudflare, Google, Meta, OpenAI and Oracle in a joint statement supporting accelerated adoption of post-quantum cryptography. [CNBC](https://www.cnbc.com/2026/12/18/microsoft-post-quantum-cryptography.html) reported that the agency's guidance came after Anthropic and OpenAI disclosed AI-enabled mathematics breakthroughs this year.

Satya Nadella, Microsoft's chief executive, wrote on X that the company must advance safety and security alongside the AI frontier. "As we advance the AI frontier, we must advance safety and security with equal urgency," Nadella said in the [post](https://www.cnbc.com/2026/12/18/microsoft-post-quantum-cryptography.html) cited by CNBC. Russinovich added that Microsoft will update its technical guidance and mobilize its field and partner teams as part of the roadmap it plans to release in late January 2027.
