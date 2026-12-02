#!/usr/bin/env python3
"""Refresh remaining CBDC pages with dated 2025-26 official figures. Does not invent stats."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANUAL_PATH = ROOT / "content/cbdc-manual-intros.json"
CATALOG_PATH = ROOT / "content/cbdc-catalog.json"
TODAY = "2026-12-02"

INTROS: dict[str, str] = {
    "hangang": """Project Hangang is the Bank of Korea's live unified-ledger programme. The Bank issues wholesale CBDC on a shared ledger. Seven, then nine, commercial banks issue deposit tokens against it so people can pay merchants. It is not a household digital won issued directly by the central bank.

Phase I live transactions ran from 1 April to 30 June 2025. About 81,000 wallets opened at seven banks, with 114,880 payments and 1.64 billion won converted from deposits into tokens, according to later Bank of Korea briefings and an [Aju Press](https://www.ajupress.com/view/20260720112055510) report of those figures. Hyun Song Shin's [2026 Sintra paper](https://www.ecb.europa.eu/pub/pdf/sintra/ecb.forumcentbankpub2026_Shin_paper.en.pdf) describes the same three-month live run.

Phase II was meant to open to the public in the second half of 2026. On 2 December 2026 Korean reporting said the public test had slipped into the [first half of 2027](https://biz.heraldcorp.com/article/10956359) after bank-sector hacks, with a staff closed beta in December 2026 and nine banks in the cohort. The financial-sandbox window runs to March 2029. Hangang remains a pilot.""",
    "south-korea": """The Bank of Korea's current CBDC work is Project Hangang, a wholesale CBDC plus bank deposit-token model, not a stand-alone retail digital won. Phase I (April to June 2025) put about [81,000 wallets](https://www.ajupress.com/view/20260720112055510) and 114,880 live payments through seven banks. Converted deposit value in that window was 1.64 billion won.

Phase II adds banks, merchants, programmable public-fund payments, and a larger public cohort. The Bank had aimed to open that public test in late 2026. Security reviews after Korean bank hacks pushed the public opening into 2027, with staff beta testing first. This page should be read with the Hangang row. It is the same programme.""",
    "south-korea-cbdc": """Before Hangang, the Bank of Korea ran a closed two-stage retail CBDC simulation from 2020 to 2022. That work tested issuance, circulation, offline NFC payments, and remittance workflows on distributed-ledger software. It was a lab environment, not a public wallet and not a legal-tender digital won.

Those tests found that offline flows could work in a controlled setting, and that smart-contract and privacy layers strained throughput at peak loads. Hangang replaced that mock stack with a live wholesale CBDC and deposit-token design. This row is a finished proof of concept. Current Korean volumes belong on the Hangang page.""",
    "pontes": """Pontes is the Eurosystem's live wholesale service for settling tokenised assets in central-bank money. It links market DLT platforms to TARGET Services. On [21 September 2026](https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr260921~e754847a7b.en.html) the ECB launched it after 2024 trials of three interoperability designs (Trigger Solution, TIPS Hash-Link, and Banque de France DL3S).

The first phase offers a dual model. Banks can settle with cash tokens on a Eurosystem DLT, or in T2 RTGS. Hash-Link coordinates delivery-versus-payment across platforms. [Eighteen early adopters](https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr260921~e754847a7b.en.html) went live in September 2026. Longer hours and fuller features are planned through 2028. Pontes is wholesale market plumbing. It is not the retail digital euro.""",
    "digital-lira": """The Central Bank of the Republic of Türkiye is still building a Digital Turkish Lira. It is not in public circulation. Phase-one closed tests finished in 2023. On [3 August 2026](https://www.tcmb.gov.tr/wps/wcm/connect/EN/TCMB+EN/Main+Menu/Announcements/Press+Releases/2026/ANO2026-33) the CBRT said 23 projects from 12 banks and 6 payment institutions had reached the third stage of development and sandbox testing, covering tokenisation, programmable payments, identity, and interoperability.

Circulation still needs a separate decision and legal changes. The 2027 Presidential Annual Programme, published in October 2026, says legal and technical work plus regional tests continue. The Medium-Term Programme has talked about finishing infrastructure work in the third quarter of 2027. That is a build timetable, not a launch date. FAST already clears household payments. The live questions are programmability, offline use, and deposit stability.""",
    "helvetia": """Project Helvetia is the Swiss National Bank's wholesale programme for settling tokenised assets in central-bank money. In the integrated track the SNB issues wholesale franc CBDC on the regulated SIX Digital Asset Platform so cash and assets move together. In the synchronised track, SeturionX (formerly BX Digital) links tokenised assets to Swiss Interbank Clearing in ordinary central-bank money.

The SNB has been issuing wholesale CBDC on SIX since late 2023. On 30 June 2025 it extended the pilot. The [SNB Helvetia page](https://www.snb.ch/en/the-snb/mandates-goals/payment-transactions/projekt_helvetia) now says the work runs until at least June 2028 and is not a promise of a permanent wholesale CBDC. On [24 November 2026](https://www.snb.ch/en/publications/communication/press-releases/2026/pre_20261124_2) the SNB also started an exploratory Swiss Financial Ledger study with UBS, SIX, Zürcher Kantonalbank and others. That study is design work, not a launch.""",
    "digital-rial": """The Central Bank of Iran has been piloting a Digital Rial as electronic cash, not as an open crypto token. After a small 2022 trial, the Bank opened a wider public test on Kish Island from June 2024 with Bank Mellat and Bank Tejarat, so visitors and bank customers could pay by scanning a wallet barcode. The [CBI unveiling](https://www.cbi.ir/showitem/30002.aspx) described instant merchant credit without a card-scheme interbank settle.

Independent volume figures for 2026 are thin. Sanctions reporting and domestic politics make the row harder to verify than a Riksbank paper. In June 2026 Governor Mohammad Reza Farzin said Iran and Russia had talked about using CBDCs in exchange operations. That is a corridor claim, not evidence of nationwide household use. Status on this page stays pilot.""",
    "hungary": """Magyar Nemzeti Bank ran one of the EU's first live retail CBDC tests through Student Safe, a supervised wallet for children aged 8 to 14. The app mixed central-bank e-money balances with financial-literacy tools. It was a real user cohort, not a slide deck.

The Bank [announced the wind-down](https://www.mnb.hu/en/pressroom/press-releases/press-releases-2024/student-safe-mobile-app-says-goodbye-the-magyar-nemzeti-bank-s-successful-pilot-project-comes-to-an-end) on 2 December 2024. Public operation ended on 3 February 2025. A [March 2025 white paper](https://www.mnb.hu/letoltes/student-safe-white-paper-final-20250303-en.pdf) said a school-phone ban had killed the main use case, and that a possible digital euro nearby had changed the research question. MNB has not committed to a general-purpose digital forint. This row is paused, not a live Hungarian CBDC.""",
    "ubin": """Project Ubin was the Monetary Authority of Singapore's 2016 to 2020 wholesale DLT series with banks and technology firms. Five phases tested interbank RTGS on a ledger, delivery-versus-payment for tokenised securities, and cross-border payment-versus-payment. Ubin+ later looked at FX and multi-currency links.

That series is finished. Live 2025-26 wholesale CBDC work sits on the Singapore Dollar Test Network, which MAS plans to rename SG Digital Ledger, including overnight interbank loans and tokenised MAS Bills. Current Singapore volumes belong on the Singapore wholesale CBDC row, not on this historical Ubin page.""",
    "singapore-cbdc": """The Monetary Authority of Singapore is running live wholesale CBDC on the Singapore Dollar Test Network, a shared ledger for financial institutions. It is not a retail digital Singapore dollar. PayNow and FAST already cover household payments. Project Orchid closed the near-term retail case.

On 19 November 2026 MAS said it had issued [S$100 million of four-week tokenised MAS Bills on 6 November 2026](https://www.mas.gov.sg/news/media-releases/2026/mas-announces-successful-issuance-of-tokenised-mas-bills-on-the-singapore-dollar-test-network), settled in wholesale CBDC. Five primary dealers bid more than double the size. The bills mature on 4 December 2026. That followed a 2025 live overnight interbank loan in wholesale CBDC. MAS plans to rename the network SG Digital Ledger and invite more firms into 2027 trials.""",
    "aber": """Project Aber was a 2019 to 2020 joint wholesale CBDC pilot by the Saudi Central Bank and the Central Bank of the UAE. The two authorities dual-issued a digital currency for domestic and bilateral settlement with participating banks, using distributed-ledger technology and an account-style model. A public results paper closed the experiment.

Aber is not a standing Gulf wallet and is not a 2026 live pilot. Later work moved to mBridge, the UAE Digital Dirham, and Saudi and UAE domestic FIT programmes. The results paper is the public record. Anyone listing Aber as launched or still in pilot is using a stale secondary table.""",
    "trigger-solution": """The Trigger Solution was Deutsche Bundesbank's 2024 bridge between TARGET2 and market DLT platforms. When a tokenised trade was ready, it instructed T2 to pay in ordinary central-bank money so the Eurosystem did not have to mint tokens on an external ledger.

It was one of three designs in the Eurosystem's May to November 2024 exploratory work (64 participants, more than 50 trials). Those tests fed Pontes, which went live on 21 September 2026 as the single near-term offering. Trigger is a finished experiment. Current euro wholesale settlement in tokenised finance belongs on the Pontes page.""",
    "tips-hash-link": """TIPS Hash-Link was Banca d'Italia's 2024 interoperability design. It connected market DLT platforms to a TIPS-like central-bank payment engine through an API gateway and cryptographic hash links, so delivery-versus-payment could complete in central-bank money around the clock without putting euro cash tokens on an external chain.

The Eurosystem ran it alongside Trigger and DL3S in 2024, then chose a single short-term product. Pontes now uses Hash-Link as a protocol inside a dual settlement model (cash tokens or T2). This row is the 2024 experiment, not a second live euro CBDC.""",
    "venus": """Project Venus sat in the Banque de France DL3S family of wholesale DLT cash experiments. It tested how wholesale central-bank money could settle tokenised assets among banks. It is not the retail digital euro, and mixing the two is the usual error on euro-area pages.

The 2024 Eurosystem exploratory work compared DL3S with the German Trigger Solution and Italian TIPS Hash-Link. Pontes, launched in September 2026, is the live follow-on. Venus should be read as a completed wholesale trial, not as a parallel euro CBDC that households can hold.""",
    "wholesale-euro": """The Eurosystem's 2024 wholesale digital-euro trials tested three ways to settle DLT trades in central-bank money. France offered full DLT cash accounts (DL3S). Germany offered a TARGET trigger. Italy offered TIPS Hash-Link. Sixty-four firms and central banks ran more than 50 trials and experiments, including some real-money settlements.

Those tests ended. On [21 September 2026 Pontes](https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr260921~e754847a7b.en.html) became the live short-term service. Appia remains the longer-term design track, with a blueprint aimed at 2028. This row is the 2024 exploratory programme. It is not a launched wholesale digital euro for every TARGET participant, and it is not the retail digital euro.""",
    "prosperus": """Project Prosperus was a joint wholesale experiment by Banque de France and the Central Bank of Tunisia, with commercial banks including BIAT and Bank Wormser Frères. It tested secure CBDC-token exchanges for euro-dinar corridors, remittances, and trade settlement under controlled conditions.

The work is a finished cross-border trial, not a live Tunisian or euro retail wallet. Later euro wholesale work moved into the 2024 Eurosystem trials and then Pontes. Tunisia's own retail e-dinar research is a separate row. Prosperus should not be counted as a 2026 pilot.""",
    "dirham": """The Central Bank of the UAE is building a Digital Dirham under the Financial Infrastructure Transformation programme. Federal Decree-Law No. 6 of 2025 treats digital dirham issued by the central bank as currency. That legal step is not the same as a public retail wallet you can download.

CBUAE has run a real-value retail pilot and cross-border tests. On [11 November 2025](https://mof.gov.ae/en/news/ministry-of-finance-and-dubai-finance-conduct-first-government-transaction-using-digital-dirham/) the Ministry of Finance and Dubai Finance completed the first government payment in Digital Dirham on mBridge, in under two minutes, still described as a pilot. CBUAE's 2025 annual report records first government transactions and an official instrument identity. It does not announce a general public launch. Wholesale and corridor work also runs through mBridge and the [Jisr platform](https://centralbank.ae/media/5ajcsa4w/cbuae-expands-global-digital-payments-collaboration-as-the-central-bank-of-azerbaijan-joins-the-jisr-platform-en.pdf) (Azerbaijan joined as a lead participant on 30 November 2026).""",
    "digital-yen": """The Bank of Japan has no plan to issue a retail digital yen today. After proofs of concept from April 2021 to March 2023, it has run a pilot programme since April 2023. The [June 2026 progress report](https://www.boj.or.jp/en/paym/digital/dig260911a.pdf) says technical tests processed a combined 50,000 transactions per second in the pilot system (10,000 updates plus 40,000 balance queries) and found no fatal technical barrier, while stressing that a live system would be much harder.

A [8 October 2026 liaison meeting](https://www.mof.go.jp/about_mof/councils/meeting_of_cbdcre/20261008_agenda.pdf) of ministries and the Bank repeated the line that there is no current issuance plan and that cash will still be supplied as long as demand exists. Institutional design work continues toward a spring 2027 report. Separate 2026 remarks on stablecoins and tokenised government-bond settlement are wholesale research, not a consumer wallet.""",
    "e-cedi": """The Bank of Ghana's e-Cedi is not legal tender and is not a nationwide launch. A 2022 sandbox with Giesecke+Devrient tested online and offline payments in Accra, Tarkwa, and Sefwi Asafo with a few thousand users. [Governor Johnson Pandit Asiama said in May 2026](https://www.bog.gov.gh/wp-content/uploads/2026/05/Keynote-Address-by-Governor-Dr-Johnson-Pandit-Asiama-at-the-10th-Ghana-CEO-Summit-and-Expo-290526.pdf) that the pilot phase was complete and that design work had moved toward cross-border and wholesale use, while cybersecurity still needed more investment.

A formal retail launch still depends on legislation. Graphic reporting of the same period quoted the Governor saying more pilots may be needed in a heterogeneous country, and that AfCFTA talks include digital settlement for trade. Treat e-Cedi as an active but unfinished programme, not as a West African eNaira equivalent.""",
    "project-agora": """Project Agorá is a BIS and Institute of International Finance prototype for wholesale cross-border payments. It tokenises central-bank reserves and commercial-bank deposits on a shared programmable platform so a multi-currency payment can settle atomically. Seven central-bank jurisdictions and dozens of banks took part. It is not a retail CBDC.

In July 2026, [BIS materials](https://www.bis.org/project/agora) say 28 institutions completed real-value tests totalling about CHF 800,000 across 17 scenarios. Values ran from about CHF 9,000 to CHF 125,000. Settlement averaged roughly 80 seconds in those tests. A [27 May 2026 BIS note](https://www.bis.org/project/agora) said the Bank of Canada would join further work. Agorá is still a prototype, not a production network.""",
    "e-franc-rwanda": """The National Bank of Rwanda moved the e-Franc (e-FRW) from a five-month proof of concept (May to October 2025) into a 12-month retail pilot announced on [27 February 2026](https://english.news.cn/20260227/3e1174c307304295938e3441151b66ce/c.html). The PoC tested instant online payments, smartcard offline payments, and USSD for feature phones. The Bank has not decided to issue e-FRW as currency.

The pilot uses a limited user group in Kigali, a secondary city, and rural sites, with merchants and financial-service providers, plus work on interoperability and possible cross-border use. Privacy-by-design and cybersecurity are stated safeguards. Mid-2026 secondary monitors still described the pilot as ongoing with no public volume report. This page is a pilot, not a launched Rwandan CBDC.""",
    "e-shekel": """The Bank of Israel is not issuing a retail digital shekel now. A 2025 progress report, published on 13 May 2026, said a digital shekel could pass a cost-benefit test, but that was not an issuance decision. On [24 November 2026](https://boi.org.il/en/communication-and-publications/press-releases/the-bank-of-israel-will-focus-its-examination-of-the-need-for-a-central-bank-digital-currency-on-wholesale-uses-and-the-tokenization-of-assets/) the Governor concluded there was no basis at this time to issue a retail CBDC.

The Bank will instead examine wholesale central-bank money and asset tokenisation. It aims, within two years, to run a real wholesale CBDC pilot, starting with tokenised Makam (short-term government paper). Industry consultation was due to start after that announcement. Icebreaker and Sela remain historical experiments. Fast domestic payments already exist. Retail status on this page is research.""",
    "e-hryvnia": """The National Bank of Ukraine still lists e-hryvnia as research. An early 2018 limited pilot and later design work, including DLT options, do not make it a circulating currency. Ukrainian law already defines e-hryvnia as an electronic form of the hryvnia issued by the NBU, if the Bank ever decides to issue it.

In February 2026 Governor Andriy Pyshnyy said implementation is deferred until martial law ends, and that Ukraine will watch the EU digital-euro path. In March 2026 NBU comments to the press said large CBDC technology investments are not a priority in wartime. The [NBU e-hryvnia page](https://bank.gov.ua/ua/payments/e-hryvnia) still describes use-case study, not a live wallet. Research is the honest label.""",
    "garuda": """Project Garuda is Bank Indonesia's design programme for a Digital Rupiah. A November 2022 white paper set a wholesale-first path. On [13 December 2024](https://www.bi.go.id/en/rupiah/digital-rupiah/default.aspx) BI published a proof-of-concept report on a wholesale cash ledger, testing issuance, redemption, and transfer on two permissioned DLT stacks.

Retail Digital Rupiah has not been issued. At the [27 November 2026 annual meeting](https://www.bi.go.id/en/publikasi/ruang-media/news-release/Pages/sp_2825726.aspx), Governor Destry Damayanti said Digital Rupiah work continues into 2027, with wholesale experimentation on a securities ledger and rule-writing, in coordination with OJK. QRIS remains the live retail rail. Garuda is still a proof of concept, not a household token.""",
    "digital-rupiah": """Digital Rupiah is the currency name inside Project Garuda, not a second Indonesian CBDC. Bank Indonesia finished a wholesale cash-ledger proof of concept in December 2024 and said at its [27 November 2026 annual meeting](https://www.bi.go.id/en/publikasi/ruang-media/news-release/Pages/sp_2825726.aspx) that wholesale securities-ledger experiments and Digital Rupiah rules are 2027 work.

Indonesia already has QRIS for household QR payments. A wholesale cash token would serve banks and market infrastructures. Until BI announces production issuance, this page stays a proof of concept. Garuda press lines are not a GoPay replacement.""",
    "e-krona": """Sveriges Riksbank began e-krona work in 2017 because Swedish cash use had already fallen very low. A technical pilot on a distributed ledger tested token and account features. The 2022 Sveriges Riksbank Act says the Riksbank may issue a digital means of payment only with the consent of the Riksdag. No such consent, and no issuance decision, exists.

On 7 October 2026 the Bank sent a [letter to the Committee on Finance](https://www.riksbank.se/en-gb/press-and-published/notices-and-press-releases/notices/2026/official-communication-information-on-developments-that-bring-the-issue-of-a-digital-krona-back-into-focus/) arguing that payments-market changes, including a possible digital euro, bring a digital krona back into focus. It still has not taken a position on issuance. The 2026 payments report asks for a legislative inquiry only after digital-euro law and an ECB issuance decision. Research is still the right label.""",
    "eaud": """The Reserve Bank of Australia and Treasury do not see a public-interest case for a retail eAUD. That 2024 finding was restated in September 2026. The [RBA-Treasury update](https://www.rba.gov.au/payments-and-infrastructure/tokenised-money/pdf/retail-cbdc-position-paper-sep-2026.pdf) drew on 33 focus groups with 239 people held between February and July 2026. Participants were broadly indifferent. Cash use has stabilised. New private digital money has not required a household central-bank token.

Wholesale and tokenised-market work, including Project Acacia, is a separate track. This retail row is cancelled. Older headlines about an Australian CBDC pilot describe research and industry trials, not a product Australians can hold.""",
    "digital-dollar": """The United States has not issued a retail digital dollar. Project Hamilton, built by the Federal Reserve Bank of Boston and MIT, was an open-source research engine. It was never Fed money. [Executive Order 14178 of 23 January 2025](https://www.federalregister.gov/documents/2025/01/31/2025-01794/strengthening-american-leadership-in-digital-financial-technology) bars federal agencies from establishing, issuing, or promoting a CBDC. The House passed the Anti-CBDC Surveillance State Act in July 2025. As of late 2026 that text still awaited Senate action.

Wholesale cross-border research continues at the New York Fed through Project Agorá. That is tokenised reserves among banks, not a consumer Fed account. This retail row stays cancelled. Hamilton remains a separate finished research project.""",
    "norway": """Norges Bank concluded that a Norwegian CBDC is not warranted now. On [10 December 2025](https://www.norges-bank.no/en/news-events/news/News-items/2025/25-12-10-cbdc/) Governor Ida Wolden Bache said the payment system is already efficient and that the Bank would stay ready if that changed. On [24 March 2026](https://www.norges-bank.no/en/news-events/news/News-items/2026/26-03-23-cbdc/) it published four Phase-5 reports backing that conclusion.

The Bank will keep researching tokenisation, wholesale CBDC, and possible use of Eurosystem standards, including experimental tests with industry. Pause here means no issuance recommendation, not a ban on future work. Norway's cash use is already low. Instant account payments, not a missing app, are the baseline.""",
    "thailand": """The Bank of Thailand ran a limited retail CBDC pilot in 2022-23 with banks, a non-bank, and merchants. It showed that a retail token could work as an extra payment rail and that programmable payments were technically possible. BOT's own CBDC page now says it has [no plans to issue a retail CBDC for general use](https://www.bot.or.th/en/financial-innovation/digital-finance/central-bank-digital-currency-tokenization-emerging-payment-technologies/central-bank-digital-currency.html).

PromptPay already gives cheap, widely used account-to-account payments. A May 2026 payments directional paper treats PromptPay as a systemically important retail system and puts innovation into sandboxes for tokenised deposits and programmable payments rather than a public digital baht. Wholesale work continues through Inthanon's successors and mBridge. This retail row is a finished pilot, not an upcoming launch.""",
    "e-hkd-crossborder": """Hong Kong's cross-border wholesale CBDC tests sit beside two live tracks. Project mBridge is the multi-CBDC corridor with China, Thailand, the UAE and Macao. Project Ensemble and Ensemble TX settle tokenised deposits in Hong Kong. Retail e-HKD pilots ended in October 2025 without a household launch.

Treat this row as wholesale corridor work, not a tourist e-HKD wallet. 2026 HKMA notices on Ensemble TX (24/7 tokenised central-bank money, 12 banks) are the dated domestic wholesale facts. Cross-border volume claims should be sourced to mBridge or Jisr-style links, not to a retail e-HKD that was not issued.""",
    "project-ensemble": """Project Ensemble is the Hong Kong Monetary Authority's wholesale programme for settling tokenised deposits and digital assets in central-bank money. Ensemble TX, the real-value phase, started in November 2025 on HKD RTGS and on [2 November 2026](https://www.hkma.gov.hk/eng/news-and-media/press-releases/2026/11/20261102-5/) moved to 24/7 settlement in tokenised central-bank money, with 12 banks and 20 industry pioneers.

That is live wholesale infrastructure in a controlled pilot, not a retail e-HKD. The household e-HKD pilots ended in October 2025. Corporate treasury and tokenised money-market funds are the stated use cases. Status on this umbrella row is pilot because Ensemble TX is running.""",
    "appia": """Appia is the Eurosystem's longer-term wholesale design track. Pontes is the live 2026 bridge to TARGET. Appia, with Danmarks Nationalbank and market firms, is meant to deliver a blueprint by 2028 for a more integrated DLT ecosystem, including possible international operations such as FX.

It is research and experimentation, not a second live euro CBDC. Mixing Appia dates with Pontes go-live, or with the retail digital euro's 2027 beta plan, makes issuance sound closer than it is. Read Appia as the 2028 design question. Read Pontes as the service that actually started on 21 September 2026.""",
    "new-zealand": """The Reserve Bank of New Zealand consulted on a retail Digital Cash product meant to keep public access to central-bank money if notes fade. Submissions stressed privacy, offline use, and the risk of deposits moving out of banks too fast. The Bank then paused near-term retail issuance and put effort into payments modernisation and real-time payments.

Pause is still the 2026 label. New Zealand has not launched a CBDC. Older design papers remain the public record of what a Digital Cash might have looked like. They are not a 2026 timetable.""",
    "kenya": """The Central Bank of Kenya paused near-term CBDC plans after a 2022 discussion paper and public feedback. M-Pesa and bank rails already reach most retail payments. A digital shilling would have had to beat that network on cost, reach, and trust, not duplicate a wallet Kenyans already hold.

CBK still watches cross-border and standard-setting work. Paused, not cancelled, means the file can reopen if a regional corridor or cash-access problem appears. It does not mean a Kenyan CBDC pilot is running in 2026. Treat older 'Kenya exploring CBDC' headlines as the 2022 consultation, not as a live programme.""",
    "digital-loonie": """The Bank of Canada closed the retail digital-loonie issuance track after years of papers. Canadians already have Interac and well-functioning bank accounts. The Bank said it would keep the option to build later if cash collapsed or private money became systemically dangerous. That is a contingency file, not a product people can download.

Wholesale experiments (Jasper, then Samara, and Bank of Canada participation in Project Agorá) continue. They do not restart a household loonie CBDC. This retail row stays cancelled. Older 'BoC exploring CBDC' headlines are not 2026 policy.""",
    "hamilton": """Project Hamilton was a Federal Reserve Bank of Boston and MIT Digital Currency Initiative research engine. It asked whether a central-bank-style ledger could process retail volumes at speed. Officials said at the time that it was not a Fed-issued dollar. The code and papers belong in 2020 to 2022.

US retail CBDC policy later moved to an explicit bar under [Executive Order 14178 of 23 January 2025](https://www.federalregister.gov/documents/2025/01/31/2025-01794/strengthening-american-leadership-in-digital-financial-technology). Hamilton does not override that order. Pair this page with the cancelled digital-dollar row. One is a finished lab. The other is current law and politics.""",
    "inthanon": """Project Inthanon was the Bank of Thailand's wholesale DLT series. Later phases became Inthanon-LionRock with Hong Kong and then mBridge. Domestic tests covered interbank settlement and tokenised funds among Thai banks. That is market infrastructure, not a shopper wallet.

Inthanon is not a household digital baht. BOT has no plan to issue retail CBDC while PromptPay works. Current Thai wholesale and cross-border facts sit on mBridge and on BOT's 2026 payments directional paper. This row is a finished wholesale proof of concept that fed later platforms.""",
    "jasper": """Project Jasper was the Bank of Canada and Payments Canada wholesale DLT series from about 2016. Later phases used R3 Corda for interbank payments and delivery-versus-payment against tokenised assets. Jasper-Ubin was the cross-border follow-on with the Monetary Authority of Singapore, testing payment-versus-payment across two ledgers.

Jasper is completed experimental work. It is not a digital loonie and it is not still a 2026 pilot. Canada later cancelled retail issuance and kept wholesale research under other names, including Samara and Project Agorá. Cite Jasper as history when you discuss Canadian DLT settlement, not as a household CBDC.""",
    "dcash": """DCash was the Eastern Caribbean Central Bank's retail CBDC for the ECCU. It was a Hyperledger Fabric digital EC dollar meant to serve several island economies that share a currency, cut cash logistics between islands, and sit beside commercial banks as public digital cash.

After a serious outage and weak everyday use, the ECCB ended the live service on [12 January 2024](https://www.eccb-centralbank.org/news/communique-of-the-112th-meeting-of-the-eccb-monetary-council). The programme is cancelled. Counting eight member countries as eight launched CBDCs is a counting error that still circulates in old round-ups. Sand Dollar and JAM-DEX are separate national programmes. DCash is a closed operational lesson, not a paused Caribbean pilot.""",
    "orchid": """Project Orchid was the Monetary Authority of Singapore's retail digital-Singapore-dollar research. FAST and PayNow already serve households, so MAS decided a nationwide retail CBDC was not needed. The useful artefact was the Purpose-Bound Money specification for programmable transfers that can sit on existing money rather than on a new public token.

Orchid is cancelled as a retail issuance programme. Live 2026 work is wholesale CBDC on the Singapore Dollar Test Network, including tokenised MAS Bills. Those bills are an institutional settlement test. They are not a consumer Orchid wallet.""",
    "e-peso": """Uruguay's e-Peso was a tokenised retail CBDC pilot around 2017 to 2018, using GSM-era mobile technology. The Central Bank of Uruguay issued a limited stock of prepaid digital notes on ordinary phones, let people spend them at participating merchants, and then redeemed the remainder. The system was not left on as a permanent currency.

The IMF and later CBDC surveys treat Uruguay as an early completed experiment, not as a country that replaced cash. Later Latin American work, including Brazil's Drex and other retail studies, should not be read as a revival of e-Peso. This row is a finished pilot. e-Peso is not a circulating national CBDC in 2026.""",
}

STATUS: dict[str, str] = {
    "hungary": "Paused",
    "aber": "Cancelled",
    "ubin": "Proof of concept",
    "trigger-solution": "Proof of concept",
    "tips-hash-link": "Proof of concept",
    "venus": "Proof of concept",
    "wholesale-euro": "Proof of concept",
    "prosperus": "Proof of concept",
    "singapore-cbdc": "Pilot",
    "digital-yen": "Pilot",
    "dirham": "Pilot",
    "project-agora": "Pilot",
    "e-franc-rwanda": "Pilot",
    "e-shekel": "Research",
    "e-hryvnia": "Research",
    "thailand": "Proof of concept",
    "project-ensemble": "Pilot",
    "south-korea-cbdc": "Proof of concept",
    "inthanon": "Proof of concept",
    "jasper": "Proof of concept",
    "hamilton": "Proof of concept",
    "orchid": "Cancelled",
    "dcash": "Cancelled",
    "eaud": "Cancelled",
    "digital-dollar": "Cancelled",
    "digital-loonie": "Cancelled",
    "norway": "Paused",
    "kenya": "Paused",
    "new-zealand": "Paused",
    "e-krona": "Research",
    "appia": "Research",
    "garuda": "Proof of concept",
    "digital-rupiah": "Proof of concept",
    "hangang": "Pilot",
    "south-korea": "Pilot",
    "pontes": "Pilot",
    "digital-lira": "Pilot",
    "helvetia": "Pilot",
    "digital-rial": "Pilot",
    "e-cedi": "Pilot",
    "e-hkd-crossborder": "Pilot",
}

DESCRIPTIONS: dict[str, str] = {
    "hangang": "Bank of Korea Hangang Phase I (Apr-Jun 2025) ran about 81,000 wallets and 114,880 live payments. Phase II public testing slipped into 2027 after bank-sector security reviews.",
    "south-korea": "Korea's live CBDC work is Hangang. Wholesale CBDC plus bank deposit tokens. Public Phase II delayed from late 2026 into 2027.",
    "south-korea-cbdc": "Finished 2020-22 Bank of Korea retail CBDC simulation. Current live work is Hangang.",
    "pontes": "Eurosystem wholesale DLT settlement service launched 21 September 2026 with a dual cash-token or T2 model. Not the retail digital euro.",
    "digital-lira": "CBRT Digital Turkish Lira remains in sandbox development. 23 bank and payment-firm projects reached stage three in August 2026. No circulation decision.",
    "helvetia": "SNB wholesale franc CBDC on SIX Digital Asset Platform, extended to at least June 2028. Not a commitment to issue permanently.",
    "digital-rial": "Iran Digital Rial public pilot on Kish Island from June 2024. Nationwide household use is not independently documented for 2026.",
    "hungary": "MNB Student Safe retail pilot ended 3 February 2025. Hungary has not committed to a general digital forint.",
    "ubin": "Finished MAS wholesale DLT series (2016-2020). Live 2026 issuance is on the Singapore Dollar Test Network, not Ubin.",
    "singapore-cbdc": "MAS issued S$100 million of tokenised bills on 6 November 2026, settled in wholesale CBDC on the Singapore Dollar Test Network.",
    "aber": "Finished 2019-2020 Saudi-UAE wholesale CBDC pilot. Results paper closed the experiment.",
    "trigger-solution": "Finished 2024 Bundesbank TARGET-DLT bridge. Live follow-on is Pontes.",
    "tips-hash-link": "Finished 2024 Banca d'Italia TIPS-DLT experiment. Hash-Link now sits inside Pontes.",
    "venus": "Finished Banque de France wholesale DLT trial in the 2024 Eurosystem tests. Pontes is the live service.",
    "wholesale-euro": "Finished 2024 Eurosystem wholesale DLT exploratory programme. Pontes launched as the short-term offering in September 2026.",
    "prosperus": "Finished Banque de France-Tunisia wholesale corridor experiment. Not a 2026 live CBDC.",
    "dirham": "UAE Digital Dirham is legal tender in statute and used in government and corridor pilots. No general public retail launch as of late 2026.",
    "digital-yen": "BOJ retail digital yen pilot continues. June 2026 report found no fatal technical barrier. No issuance plan.",
    "e-cedi": "Ghana e-Cedi 2022 sandbox is complete. 2026 work emphasises cross-border design and more testing. Not legal tender.",
    "project-agora": "BIS Agorá real-value tests in July 2026 moved about CHF 800,000 across 28 institutions. Still a prototype.",
    "e-franc-rwanda": "Rwanda e-FRW 12-month retail pilot announced 27 February 2026 after a 2025 proof of concept. No issuance decision.",
    "e-shekel": "Bank of Israel deferred a retail digital shekel on 24 November 2026 and plans a wholesale CBDC pilot within two years.",
    "e-hryvnia": "NBU keeps e-hryvnia in research. Governor said in 2026 that implementation waits until martial law ends.",
    "garuda": "Bank Indonesia wholesale Digital Rupiah cash-ledger PoC finished December 2024. 2027 work is a securities ledger and rules.",
    "digital-rupiah": "Same Garuda programme. Wholesale-first Digital Rupiah. QRIS remains the retail rail.",
    "e-krona": "Riksbank asked parliament in October 2026 to keep a digital krona legally possible. No issuance decision.",
    "eaud": "RBA and Treasury restated in September 2026 that there is no public-interest case for a retail eAUD.",
    "digital-dollar": "US retail CBDC is barred for federal agencies by Executive Order 14178 (23 January 2025). Hamilton was research code only.",
    "norway": "Norges Bank said in December 2025 and March 2026 that a CBDC is not warranted now. Tokenisation research continues.",
    "thailand": "BOT retail CBDC pilot is finished. Official page says no plan to issue a public retail CBDC. PromptPay is the live rail.",
    "e-hkd-crossborder": "Hong Kong cross-border wholesale tests. Live dated facts sit on Ensemble TX and mBridge, not on a retail e-HKD.",
    "project-ensemble": "HKMA Ensemble TX moved in November 2026 to 24/7 tokenised central-bank money with 12 banks.",
    "appia": "Eurosystem long-term wholesale DLT blueprint track, aimed at 2028. Pontes is the 2026 live bridge.",
    "new-zealand": "RBNZ paused retail Digital Cash. Payments modernisation and real-time rails are the near-term work.",
    "kenya": "CBK paused a retail CBDC after the 2022 paper. M-Pesa already covers most household payments.",
    "digital-loonie": "Bank of Canada closed retail issuance. Wholesale research continues under other project names.",
    "hamilton": "Finished Boston Fed and MIT research engine. Not a US CBDC.",
    "inthanon": "Finished Bank of Thailand wholesale DLT series that fed LionRock and mBridge.",
    "jasper": "Finished Bank of Canada wholesale DLT series. Not a digital loonie.",
    "dcash": "ECCB ended DCash on 12 January 2024 after an outage and weak use.",
    "orchid": "MAS closed near-term retail CBDC. Purpose-Bound Money research remains. Live work is wholesale.",
}

ANNOUNCEMENT: dict[str, str] = {
    "hangang": "https://www.ecb.europa.eu/pub/pdf/sintra/ecb.forumcentbankpub2026_Shin_paper.en.pdf",
    "pontes": "https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr260921~e754847a7b.en.html",
    "digital-lira": "https://www.tcmb.gov.tr/wps/wcm/connect/EN/TCMB+EN/Main+Menu/Announcements/Press+Releases/2026/ANO2026-33",
    "helvetia": "https://www.snb.ch/en/the-snb/mandates-goals/payment-transactions/projekt_helvetia",
    "hungary": "https://www.mnb.hu/en/pressroom/press-releases/press-releases-2024/student-safe-mobile-app-says-goodbye-the-magyar-nemzeti-bank-s-successful-pilot-project-comes-to-an-end",
    "singapore-cbdc": "https://www.mas.gov.sg/news/media-releases/2026/mas-announces-successful-issuance-of-tokenised-mas-bills-on-the-singapore-dollar-test-network",
    "digital-yen": "https://www.boj.or.jp/en/paym/digital/dig260911a.pdf",
    "project-agora": "https://www.bis.org/project/agora",
    "e-shekel": "https://boi.org.il/en/communication-and-publications/press-releases/the-bank-of-israel-will-focus-its-examination-of-the-need-for-a-central-bank-digital-currency-on-wholesale-uses-and-the-tokenization-of-assets/",
    "e-hryvnia": "https://bank.gov.ua/ua/payments/e-hryvnia",
    "garuda": "https://www.bi.go.id/en/rupiah/digital-rupiah/default.aspx",
    "e-krona": "https://www.riksbank.se/en-gb/press-and-published/notices-and-press-releases/notices/2026/official-communication-information-on-developments-that-bring-the-issue-of-a-digital-krona-back-into-focus/",
    "eaud": "https://www.rba.gov.au/payments-and-infrastructure/tokenised-money/pdf/retail-cbdc-position-paper-sep-2026.pdf",
    "norway": "https://www.norges-bank.no/en/news-events/news/News-items/2025/25-12-10-cbdc/",
    "thailand": "https://www.bot.or.th/en/financial-innovation/digital-finance/central-bank-digital-currency-tokenization-emerging-payment-technologies/central-bank-digital-currency.html",
    "project-ensemble": "https://www.hkma.gov.hk/eng/news-and-media/press-releases/2026/11/20261102-5/",
    "e-franc-rwanda": "https://english.news.cn/20260227/3e1174c307304295938e3441151b66ce/c.html",
}


def main() -> None:
    manuals = json.loads(MANUAL_PATH.read_text())
    catalog = json.loads(CATALOG_PATH.read_text())
    for slug, text in INTROS.items():
        manuals[slug] = text.strip()
    MANUAL_PATH.write_text(json.dumps(manuals, indent=2, ensure_ascii=False) + "\n")

    updated = 0
    for row in catalog:
        slug = row["slug"]
        touched = slug in INTROS or slug in STATUS or slug in DESCRIPTIONS
        if slug in INTROS:
            row["goals"] = INTROS[slug].strip()
        if slug in STATUS:
            row["status"] = STATUS[slug]
        if slug in DESCRIPTIONS:
            row["description"] = DESCRIPTIONS[slug]
        if slug in ANNOUNCEMENT:
            row["announcementLink"] = ANNOUNCEMENT[slug]
        if touched:
            row["goalsEnrichedOn"] = TODAY
            updated += 1
        row["verifiedOn"] = TODAY
    CATALOG_PATH.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
    print(f"Updated {updated} fact rows, set verifiedOn on {len(catalog)} catalog rows, wrote {len(INTROS)} manuals")


if __name__ == "__main__":
    main()
