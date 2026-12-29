---
title: Anthropic disables hidden Claude Desktop device check after spyware backlash
ogTitle: "ANTHROPIC DISABLES HIDDEN CLAUDE DESKTOP DEVICE CHECK AFTER SPYWARE BACKLASH"
description: Anthropic turned off an encrypted Umber Finch module in Claude Desktop that ran up to 153 system queries in an offline test, after independent developers published a teardown.
image: /images/news/claudescan.jpg
imageCaption: "Dario Amodei, co-founder and CEO of Anthropic, pictured in 2023. Photo: UK Prime Minister via Wikimedia Commons (CC BY 2.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Dario_Amodei_in_2023.jpg
category: News
data-ai-hint: Dario Amodei Anthropic portrait
publishedDate: '2026-12-29'
lastUpdated: '2026-12-29'
---

Anthropic turned off an encrypted device-inspection component in Claude Desktop after independent developers published a teardown of the Windows application, and the company said the module was part of a test aimed at catching accounts that resell access to its AI assistant.

The component, internally named Umber Finch, shipped inside Claude Desktop as an encrypted file called `resources/umber-finch.bin`. Developers behind LiteLoaderCC, an unofficial project for customizing the app, published their conclusions on Dec. 25 after reverse-engineering Claude Desktop version 20.3155.1 for Windows, according to the project's [technical report](https://github.com/LiteLoaderCC/LiteloaderCC/blob/main/docs/device-check-umber-finch-conclusions.md). The report is available in Chinese, with an English field guide from the same project published alongside it.

The module ran as a WebAssembly program bundled with the desktop client. Anthropic's servers returned a grant containing the key that unlocked the file after a user signed in, the LiteLoaderCC report states. The client then sent the resulting data back to Anthropic as an encrypted report, alongside other fields submitted directly.

## What the module checked

When the researchers ran the decrypted module in an offline test environment on Windows version 20.3155.1, it executed 153 native system queries and generated a report containing 136 fields, according to [BleepingComputer](https://www.bleepingcomputer.com/news/security/anthropic-removes-claude-app-system-scanner-after-backlash). The queries covered hardware identifiers, TPM public keys, CPU, GPU, disk and firmware details, Windows license status, language and time zone settings, network interfaces, listening ports, DNS and proxy settings, and edits to the hosts file.

The component also looked for security software, disk encryption, Secure Boot and remote-access tools, along with virtual machine, sandbox and cloud-hosting indicators. It checked loaded libraries and looked for signs of debuggers, code injection and tampering. Usernames, account privileges, group memberships, environment variables and the app's local data paths were among the other categories.

The module included keyboard and mouse activity counters recorded over five-second intervals, though the researcher found no evidence that it recorded actual keystrokes or mouse input, according to the [security report](https://www.bleepingcomputer.com/news/security/anthropic-removes-claude-app-system-scanner-after-backlash).

The offline run showed what the module could request, not what every customer machine sent. In a live session captured on Dec. 25, Anthropic's server returned a list of 26 checks, and the client submitted 20 directly reported fields plus an 8,291-byte encrypted payload, according to the [LiteLoaderCC field guide](https://github.com/LiteLoaderCC/claude-risk-control-report/blob/main/README.en.md). The researchers said they did not know how the server uses or stores the results. [Decrypt](https://decrypt.co/385700/claude-desktop-spyware-keystrokes-scan-pc-anthropic) reported that the live capture did not establish that Anthropic received all 136 fields produced in the offline experiment.

## Anthropic's response

Addy Osmani, a member of Anthropic's technical staff working on Claude Code, confirmed on X that the company had deployed the module and said it had been switched off.

"This was a test on some Claude Desktop accounts to help us catch account farms and people who resell access to Claude, which is against our policy," Osmani [wrote on Dec. 27](https://x.com/addyosmani/status/2137276318526148657). "It didn't read your chats and we've turned off the test." He added that Anthropic would share more about how the system works if it decides to make it part of its abuse prevention.

Osmani did not say how many accounts were included in the test or how long Anthropic would retain the data, the Decrypt report states. A developer who reviewed the component wrote on X that the disclosure should have come from the company rather than from outside reverse engineering. Another, Hesam, called the module "literally the definition of spyware" in a [post on Dec. 27](https://x.com/Hesamation/status/2137334301083447591).

The technical report describes deployment conditions that limited when the module ran. It was limited to accounts signed in directly to Anthropic, skipped third-party provider setups, and depended on a remote server-side gate and account or organization compliance settings. The researchers found no setting that let a user disable it.

## Removal in version 20.3155.2

The LiteLoaderCC project said on Dec. 28 that Claude Desktop version 20.3155.2 removed the Umber Finch payload. According to the project's [verification record](https://github.com/LiteLoaderCC/claude-risk-control-report/blob/main/evidence/umber-finch/20.3155.2/verification.json), official macOS arm64 and Windows x64 packages no longer contain `umber-finch.bin`, and searches of the application archives returned no Umber Finch identifiers. The module was not found in the Linux version either, [the report](https://www.bleepingcomputer.com/news/security/anthropic-removes-claude-app-system-scanner-after-backlash) said.

[Tom's Hardware](https://www.tomshardware.com/tech-industry/artificial-intelligence/anthropic-disables-hidden-claude-desktop-device-inspection-test-following-spyware-accusations-umber-finch-component-could-tally-keypresses-check-open-ports-and-scan-hardware-to-detect-misuse) reported that a Claude Desktop patch released on Dec. 28 for Windows, macOS and Linux did not contain Umber Finch or related telemetry tools, and that the company had not shared whether tests extended beyond Windows installations. The publication said it contacted Anthropic for details on the deployment and the number of affected accounts but had not received a response by publication time.
