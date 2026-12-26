---
title: Developer Proposes Burning Ripple's 30.8 Billion Escrowed XRP
ogTitle: "DEVELOPER PROPOSES BURNING RIPPLE'S 30.8 BILLION ESCROWED XRP"
description: "An XRP Ledger proposal called EscrowBurn would let validators vote to destroy 30.8 billion XRP held in Ripple's escrows, using a draft implementation that no protocol engineer has reviewed."
image: /images/news/escrowburn.jpg
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Aidos%20Kuneen%20(ADK)%2C%20Bitcoin%20(BTC)%20and%20Ripple%20(XRP)%20drinks.jpg
imageCaption: "Cans of Aidos Kuneen, Bitcoin and Ripple-branded drinks. Photo: Motokoka via Wikimedia Commons (CC BY-SA 4.0)."
category: News
data-ai-hint: Ripple XRP cryptocurrency cans
publishedDate: '2026-12-26'
lastUpdated: '2026-12-26'
---

An XRP Ledger developer using the name XRP-Member published a proposal on Dec. 24 to add an amendment called EscrowBurn that would destroy 30.8 billion XRP locked in 97 escrows owned by Ripple's escrow wallets, [the proposal's GitHub discussion](https://github.com/XRPLF/XRPL-Standards/discussions/817) shows. The tokens represent 30.8 percent of all XRP in existence, according to figures the author says were read from the main network at validated ledger 108702369 on Dec. 1.

The document is a specification and a reference implementation rather than an activated change. No pull request has been opened against the XRPLF/rippled repository that maintains the server software, and the document is marked as a draft for public review. [TokenPost reported](https://www.tokenpost.com/news/technology/82386) that the proposal was published on Dec. 24 and that the burn has not been approved.

## How the amendment would work

Under the draft, the 20 accounts Ripple publishes as its escrow wallets would be listed in the amendment. Any XRP escrow owned by one of those accounts would be a burn target. Once validators enable the amendment, any funded account could submit an EscrowFinish transaction for a burn target, and the escrowed XRP would be removed from the ledger's total supply instead of being paid out. The escrow's time locks would be ignored, and EscrowCancel would be refused for burn targets.

The [specification](https://github.com/xrpmember-ship-it/EscrowBurn) adds no new transaction types or ledger entries. It changes how EscrowFinish and EscrowCancel behave for the listed accounts and extends the XRP supply invariant to allow the destruction. Tokens in escrows owned by any other account, token escrows, and ordinary balances would be unaffected, the document says. Twelve of the 20 listed accounts own no escrows today and are included so the escrow program cannot be moved to another declared wallet, it adds.

Ripple placed 55 billion XRP into escrow in December 2017, releasing one billion tokens a month with unused amounts returned to new escrows. The author cites a schedule that runs to July 2029 and argues that a burn would settle the question of whether those tokens ever enter circulation. The amendment would have no activation date and a default vote of no.

## Testing and review

The author says the implementation, tests, and documentation were written with an AI model, Claude Fable 5.2, and that the independent reviews so far were also performed by AI models. No human protocol engineer has reviewed the code. The accompanying [test report](https://github.com/xrpmember-ship-it/EscrowBurn/blob/escrowburn-docs/TEST-REPORT-EscrowBurn.md) describes a private network of 35 validators with a four-hour majority period. With 28 of 35 validators voting yes, exactly 80 percent, the amendment did not receive a majority; with 29 it did. After 33 validators backed it for a little over four hours, the test network enabled the amendment and destroyed all 99 copied escrows, totaling 31.1 billion XRP.

Ripple would not be able to cancel the 97 existing escrows, the author writes, because they have no cancel time and can leave only through an ordinary finish after each release date. That leaves the one billion XRP that becomes available each month open to Ripple before activation. The author also asks reviewers to verify the list of 20 target accounts, warning that one wrong address would destroy another party's XRP permanently. On the main network, the listed wallets are controlled by a 4-of-8 signer list, the document notes.

A [KuCoin news summary](https://www.kucoin.com/news/flash/xrp-ledger-proposal-aims-to-destroy-25-3-billion-in-ripple-s-escrowed-xrp) said a January release adds timing pressure. Three contracts holding 1 billion XRP become eligible on Jan. 1, 2027, and the amendment cannot take effect before that date, it reported. EscrowBurn has not entered formal voting, and approving an amendment requires more than 80 percent support from trusted validators for two consecutive weeks.

The summary also noted that Ripple released a net 3.6 billion XRP from escrow in 2026 after releasing 12 billion tokens and returning 8.4 billion to new contracts. Those figures do not establish how much Ripple sold, it added.

A section on objections states the main criticism directly: validators would be voting to destroy a named party's assets by majority. The author writes that validators who believe the network should never do that on principle should vote no, and that the proposal exists so the decision can be made deliberately and publicly.
