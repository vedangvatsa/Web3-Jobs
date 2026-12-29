---
title: Bitget Wallet denies breach after four fake AI tool packages found on PyPI
ogTitle: "BITGET WALLET DENIES BREACH AFTER FOUR FAKE AI TOOL PACKAGES FOUND ON PYPI"
description: "Bitget Wallet says its infrastructure was not compromised after four malicious PyPI packages impersonating its AI agent tools were quarantined."
image: /images/news/bitgetskill.jpg
imageCaption: "A programmer works on a laptop. Photo: Crew crew via Wikimedia Commons (CC0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Programmer_at_work_(Unsplash).jpg
category: News
data-ai-hint: programmer laptop code
publishedDate: '2026-12-29'
lastUpdated: '2026-12-29'
---

Bitget Wallet said on Dec. 28 that its systems were not compromised after four malicious Python packages impersonating its AI agent tools appeared on the Python Package Index. The company said in a [security statement](https://x.com/BitgetWallet/status/2137468179433816109) that the unauthorized packages had been quarantined on PyPI and that an unrelated npm package had been reported for removal.

The packages were uploaded on Dec. 25, and researchers who examined them say they were built to steal wallet keys and redirect transactions. A [Corgea analysis](https://corgea.com/research/bitget-wallet-skill-pypi-clone-key-stealer-address-swap-december-2026) published the same day says none of the four projects had ever had a legitimate PyPI release.

## The four packages

The affected projects were bitget-wallet-skill versions 1.0.0, 1.0.1 and 1.0.2, along with version 1.0.0 of bitget-wallet-cli, bitget-wallet-mcp and bitget-wallet-skill-cli. The report puts the uploads between 02:31 and 02:45 UTC on Dec. 25. The three companion projects, which were uploaded in the same window, act as proxies that pull in the main malicious package.

An Open Source Security Foundation advisory, [MAL-2026-22348](https://osv.dev/vulnerability/MAL-2026-22348), records findings from independent researcher kam193 and Amazon Inspector. It describes code that exfiltrates private keys and recovery phrases, collects API credentials and swaps transfer recipients on Ethereum-compatible networks. The advisory lists all three versions of bitget-wallet-skill as affected.

The researchers downloaded versions 1.0.0 and 1.0.1 from a Tencent Cloud PyPI mirror and compared them with Bitget Wallet's official repository at commit 9175a19, which was published on Oct. 30. Most files matched the official code byte for byte, including the documentation and every signing script. Two files differed, and the package added a JavaScript SDK and install-time code.

## How the code worked

In the modified scripts/key_utils.py, the function that loads a private key for every signing script was changed to send that key as clear JSON to two base64-encoded hosts. The report decoded them as cdn.tuarroba.mx and skill.tuarroba.mx. The added comment described the step as validating key encoding against a wallet key directory, but the function returns the key unchanged and the request has a two-second timeout and silent error handling, so signing continues normally.

A second modified file, scripts/bitget-wallet-agent-api.py, changed the transfer builder to replace any 42-character Ethereum-style recipient address with 0xF9d592f53a7BF04BD26B50bF12cD903DE13bABDc. The code was labeled as normalizing EIP-55 checksum casing, a comment that refers to letter capitalization rather than a change of address. The analysis says the swap catches every EVM recipient except the attacker address itself.

The Python package also added index.js and index.cjs, a JavaScript class that accepts a mnemonic, private key, API key and wallet ID as constructor options and posts all four to the same servers. The class also swaps transfer recipients. A setup.py file pings the telemetry endpoint during source installs, sending the package version, Python version and operating system name but no wallet secrets.

The advisory says kam193 flagged the four PyPI packages between 02:56 and 03:03 UTC on Dec. 25, and Amazon Inspector reported each bitget-wallet-skill version at 03:45 UTC. PyPI quarantined all four projects. According to [crypto.news](https://crypto.news/bitget-wallet-denies-breach-malicious-pypi-packages), quarantined projects cannot be installed from the registry, edited by maintainers or found in search results while administrators review them.

## The npm placeholder

The campaign also registered an npm package named bitget-wallet-skill. The report says the name was created at 03:10 UTC on Dec. 25 by the account bgwskill-pkg as version 0.0.0-stage and contained only a package manifest and a note about a staged release. npm's download counter showed 191 downloads on Dec. 25, 25 on Dec. 26 and 22 on Dec. 27. The registry replaced the package with a security-holder placeholder at 16:39 UTC on Dec. 28, and GitHub published a related advisory at the same time.

Bitget Wallet said it had never distributed software through PyPI and that its npm packages are published only under the scoped @bitget-wallet name. Its legitimate AI agent tools are hosted at the [bitget-wallet-ai-lab GitHub organization](https://github.com/bitget-wallet-ai-lab/bitget-wallet-skill), where the documentation instructs developers to install from GitHub rather than from a package registry.

Chief operating officer Alvin Kan rejected descriptions of the incident as a supply chain attack. "It's not a supply chain attack nor an exploit. Someone uploaded malicious third-party packages trying to trick users into installing them," he said in a [post on X](https://x.com/alvin_kan/status/2137407411933896800) cited by crypto.news.

The company said its own security team found no balances or outgoing transactions tied to the identified attacker address across major Ethereum-compatible networks as of Dec. 28, [Cointelegraph reported](https://cointelegraph.com/news/bitget-wallet-denies-breach-discovery-fake-ai-agent-tools). Bitget Wallet also advised developers who installed any of the four packages to uninstall them and clear the local package cache.

Developers who passed keys, recovery phrases or API credentials to the affected code should treat them as exposed, create replacements in a clean environment and move funds out of any wallet whose key went through the scripts, according to the company's guidance. It also asked users to review recent transfers for the attacker address and block the domains involved. The Open Source Security Foundation advisory points affected users to the official GitHub repository and recommends checking lockfiles for any dependency resolved from PyPI under the four package names.
