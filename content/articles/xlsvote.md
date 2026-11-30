---
title: XRP Ledger lending vote clears threshold, activation eyed Dec. 11
ogTitle: "XRPL LENDING VOTE CLEARS, DEC. 11 EYED"
description: Validators approved the XRP Ledger's LendingProtocol amendment with 30 of 35 votes on Nov. 27, starting a 14-day countdown that puts native uncollateralized lending no earlier than Dec. 11 if support holds.
image: /images/news/xlsvote.jpg
imageCaption: "Server racks in a data center. XRP Ledger validators must hold support above 80% for two weeks before an amendment activates. Photo: BalticServers.com via Wikimedia Commons (CC BY-SA 3.0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:BalticServers_data_center.jpg
category: News
data-ai-hint: data center server racks
publishedDate: '2026-11-30'
lastUpdated: '2026-11-30'
---

Native lending on the XRP Ledger cleared its validator vote on Nov. 27 and now faces a two-week countdown that would switch the feature on no earlier than Dec. 11. The LendingProtocol amendment, known as XLS-66, drew 30 of 35 validator votes, about 85.7%, which Crypto Briefing [reported](https://cryptobriefing.com/xrp-ledger-lendingprotocol-amendment-dec-11/) on Nov. 28. That crosses the 80% bar the network requires and starts a mandatory 14-day window.

The countdown is conditional. Under the [amendment rules](https://xrpl.org/docs/concepts/networks-and-servers/amendments), support must stay above the threshold for the entire two weeks; losing majority before the window ends restarts the clock. A Nov. 28 snapshot on XRPL Dashboard showed all three lending-related amendments still disabled with 30 of 35 votes in favor, [according to CryptoSlate](https://cryptoslate.com/xrp-ledger-could-switch-on-lending-as-early-as-dec-11-which-loans-would-use-xrp/). Actual activation follows the next eligible flag ledger checkpoint after the window closes, so Dec. 11 marks the earliest date rather than a fixed schedule. Crypto Briefing put the earliest activation at around 14:22 UTC on Dec. 11.

Two amendments have to move together. LendingProtocol depends on a companion called SingleAssetVault, or XLS-65, which pools one kind of asset such as XRP or an issued token. SingleAssetVault reached majority on Nov. 25, two days ahead of the lending pair, and its earliest activation window lands around Dec. 9, Crypto Briefing said. LendingProtocol and its repair package, LendingProtocolV1_1, reached majority together on Nov. 27, CryptoSlate reported. The V1_1 revision fixes coding issues found before launch, so the version validators are backing is not the first draft.

Support built quickly. The lending tally sat at roughly 22 to 25 validators in mid-November, then climbed past the necessary level in under two weeks, Crypto Briefing reported. The ledger launched in 2012 without any built-in lending, so the feature would end more than thirteen years of a network that could move money but not lend it.

The mechanics differ from DeFi defaults. Single-asset vaults are pooled pots of one asset, and deposits into a vault record the liquidity someone has supplied. Brokers then originate fixed-term, unsecured loans out of those vaults. Borrower vetting happens off chain, and the loans are recorded directly on the ledger without smart contracts, [the XRPL documentation says](https://xrpl.org/docs/concepts/tokens/lending-protocol). A successful LoanSet transaction opens a loan record and transfers principal to the borrower minus any origination fee. The vault's asset sets the loan currency: an XRP-funded vault disburses XRP, while a stablecoin-funded vault disburses that stablecoin. The network transaction fee stays denominated in XRP either way, CryptoSlate explained.

The uncollateralized design puts weight on brokers to assess credit and absorb defaults. Hussein Zangana, director of community at the XRP Ledger Foundation, has pointed to the upgrade's potential for treasury strategies and real-world lending, Crypto Briefing reported. The stated goal of the changes is to add yield, liquidity and collateral utility for holders of XRP and other issued assets.

Developers shipped a repair before the feature ever processed value. LendingProtocolV1_1 was published while the original amendment still sat in the queue, so the network would adopt the fixed design from the start rather than patch a live product. The same approach covered the vault code, and the documentation now lists both lending amendments as prerequisites. That sequencing matters because of a cautionary history: a dormant payment-engine bug that could have let an attacker mint counterfeit XRP sat in the code for roughly a decade before a researcher flagged it, a flaw disclosed earlier in the year.

VS1 Finance [announced on Nov. 18](https://www.vs1.finance/insights/the-xrpl-lending-reference-app-is-live) that a reference app built with the XRPL Foundation is live on Devnet, where participants work with faucet funds. The app walks participants through vault funding, loan origination and repayment. VS1 said it is preparing to use both tools in production once lending activates on mainnet and described a permissioned yield offering as a goal, but its announcement named no mainnet broker account, committed loan asset or launch terms.

The vote also reshapes how XRP holders can put tokens to work without leaving the ledger. Depositors can fund vaults with XRP they already hold, and borrowers can repay from existing balances. Once lending starts, outstanding balances on XRP-funded vaults and the matching LoanPay transactions will show how much of the asset is actually out on credit, a measure the ledger has never been able to produce. XRP closed at $0.94 on Nov. 28, according to CryptoSlate data.

Between now and the countdown's end, the question is whether validators hold. If support stays above 80% through the full 14 days, the network that has run without lending since 2012 gets a native credit market; if enough validators waver, the activation window slides again.
