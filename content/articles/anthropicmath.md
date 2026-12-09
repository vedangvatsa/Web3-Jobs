---
title: NYT report says AI-found encryption weakness lies in elliptic curves
ogTitle: "NYT REPORT TIES AI-FOUND ENCRYPTION WEAKNESS TO ELLIPTIC CURVES"
description: The New York Times reported that the weakness Anthropic and OpenAI models found sits in elliptic curve cryptography, with sources calling the attack practical and no curve named publicly.
image: /images/news/anthropicmath.jpg
imageCaption: "The National Security Agency headquarters at Fort Meade, Maryland. Photo: Trevor Paglen via Wikimedia Commons (CC0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:National_Security_Agency%2C_2013.jpg
category: News
data-ai-hint: agency headquarters building
publishedDate: '2026-12-09'
lastUpdated: '2026-12-09'
---

The weakness that AI models at Anthropic and OpenAI turned up in widely used encryption sits in elliptic curve cryptography, The New York Times reported on Monday, citing people familiar with the matter. [Decrypt summarized](https://decrypt.co/384794/anthropic-openai-found-flaw-in-weaker-version-of-elliptic-curve-cryptography-report) the account as "a serious mathematical attack" on the math family that secures web browsing, banking transactions and cryptocurrencies. Anthropic reached the finding in October and OpenAI largely replicated it in November, according to the report.

Neither company has confirmed that elliptic curve cryptography is involved. Asked by the Times, both pointed to a joint statement released Saturday in which they said they had "found weaknesses in some of the cryptography that protects the internet" and that the findings "aren't an immediate threat to the public." The statement also said the work does not affect the National Institute of Standards and Technology's post-quantum standards, and it did not name the systems affected.

No official statement has identified a specific curve, so it remains unestablished whether secp256k1, the curve behind Bitcoin's signatures, is among them. [Unchained noted](https://unchainedcrypto.com/anthropic-and-openais-encryption-finding-involves-elliptic-curves-new-york-times-reports/) that Bitcoin and most other blockchains sign transactions with elliptic curves, and that the labs have not confirmed ECC is the affected family. The Times said it could not determine how severe the weakness is.

Some of the Times' sources described an attack that is neither theoretical nor dependent on quantum computers, with one saying only a weaker version of elliptic curve cryptography appeared to be exposed. [Bankless reported](https://www.bankless.com/read/news/report-ai-labs-found-a-non-quantum-weakness-in-elliptic-curve-cryptography) that the same sources said the attack would not require quantum hardware to run, and that the Times did not say which curve is hit.

U.S. officials' main worry, per the report, is that China could apply enormous computing resources to find the same weakness and use it against data that relies on the curves, and could eventually decrypt encrypted material it has stolen over roughly 15 years. The Times reported that the NSA had asked OpenAI and Anthropic to keep further cryptography research to small teams coordinating closely with the agency. Reuters reported separately on Sunday that the agency was weighing security clearance requirements for AI cryptography researchers, while one U.S. official told the Times the NSA did not believe it had the legal authority to issue binding restrictions.

Ollie Whitehouse, an official at the UK's National Cyber Security Centre, told reporters on Friday that there was no current concern that cybercriminals using AI could carry out an attack, adding that the capability will continue to be the domain of national security. Alex Pruden, CEO of quantum-security firm Project Eleven, said in a podcast episode recorded Dec. 3 that blockchains depend on elliptic curves "to do the most basic function, which is to authorize transactions," while cautioning that "we don't have concrete information about what this is about."

The public record on which curves are affected is still thin. Google said last week that its Chrome browser would stop trusting certificate authority keys using the P-256 curve from March 15, 2027. The Ethereum Foundation warned on Sunday that BN254, a separate elliptic curve used by Tornado Cash and other privacy tools, "should now be treated as insecure, including against classical, non-quantum attackers," without saying how the weakness was found. Ethereum co-founder Vitalik Buterin had urged researchers to "at least just come out and say which algos are affected and by how much."

There is at least one firm negative result. The Financial Times reported last week that the findings did not break RSA-2048 encryption, and the joint statement said the work was unrelated to Anthropic's separate research on lattice cryptography, which described a theoretical attack on post-quantum standards that experts said posed no practical threat to systems in use today. The National Security Agency and the Cybersecurity and Infrastructure Security Agency issued a joint statement urging organizations to accelerate their transition to post-quantum cryptography, warning that advances in AI combined with quantum computing development put systems that protect sensitive information at risk, [Bitcoin Magazine reported](https://bitcoinmagazine.com/news/anthropic-bans-claude-from-cryptography).

Markets have already moved on the uncertainty. Bitcoin fell from about $58,890 at 00:00 UTC on Dec. 3 to roughly $41,000 on Saturday, a drop of about 30%, and traded near $47,600 early Tuesday, according to CoinGecko prices cited by Unchained. Justin Drake of the Ethereum Foundation said on Dec. 3 that AI had found an improved attack on elliptic curves while telling people not to panic.
