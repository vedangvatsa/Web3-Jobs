#!/usr/bin/env python3
"""Refresh live CBDC pages with dated 2025-26 official figures. Does not invent stats."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANUAL_PATH = ROOT / "content/cbdc-manual-intros.json"
CATALOG_PATH = ROOT / "content/cbdc-catalog.json"
TODAY = "2026-12-02"

INTROS: dict[str, str] = {
    "digital-rupee": """The Reserve Bank of India (RBI) is still running the Digital Rupee (e-Rupee, e₹) as a live pilot, not a finished national launch. Wholesale e₹-W began on 1 November 2022 for secondary-market government securities and interbank call money. Retail e₹-R followed on 1 December 2022. The [October 2022 Concept Note](https://rbi.org.in/Scripts/PublicationReportDetails.aspx?UrlPage=&ID=1218) and the [RBI Digital Rupee FAQs](https://www.rbi.org.in/commonman/english/scripts/FAQs.aspx?Id=3686) still describe it as a non-interest-bearing legal-tender equivalent of banknotes, distributed through banks and approved non-bank operators rather than as a substitute for deposits.

[UPI already handles instant household payments](https://www.npci.org.in/what-we-do/upi/product-overview) at national scale. That is why the RBI now stresses features that UPI does not natively provide. Programmable welfare and subsidy payments, offline transfers, and later cross-border CBDC links are the stated reasons to keep building it.

## Wholesale settlement and two-tier retail design

In the wholesale track, participating scheduled commercial banks use e₹-W to settle secondary-market government bond trades and interbank liquidity in central-bank money. For retail users the RBI kept a two-tier token model. The central bank mints digital denominations. Banks and approved non-bank operators distribute wallets. Retail e₹-R wallets work with standard UPI QR codes, so merchants do not need a new hardware stack. Fintechs such as [CRED](https://www.thehindu.com/sci-tech/technology/fintech-firm-cred-joins-indian-central-banks-digital-currency-project/article69153332.ece) have also been allowed into the pilot.

## Programmability, offline cash parity, and cross-border tests

Pilot work has moved toward programmable e₹-R for agricultural subsidies, direct benefit transfers, and other government or bank products where funds can carry merchant, place, or expiry rules. Offline proximity and non-proximity transfers are still being tested for low-connectivity areas. At the [8 April 2026 post-policy press conference](https://rbi.org.in/Scripts/BS_SpeechesView.aspx?Id=1551), Deputy Governor T. Rabi Sankar said programmability is the feature that distinguishes a CBDC from other payment instruments, and that the biggest advantage is cross-border. The RBI therefore sees no urgency to exit the pilot until counterpart countries are ready.

## Adoption volumes, circulation, and competition with UPI

The old December 2023 daily-volume spike is not the current picture. In the same April 2026 briefing, Sankar said the retail e-rupee had about 1 crore (10 million) users, nearly 15 crore cumulative transactions, and about ₹34,000 crore in cumulative value. Those are stock and flow totals since the pilot began, not daily throughput.

The stock of e₹ in circulation actually fell in 2025-26. The [RBI Annual Report 2025-26](https://www.rbi.org.in/SCRIPTs/AnnualReportPublications.aspx?Id=1468) (29 May 2026) puts e₹ in circulation at ₹771.7 crore on 31 March 2026, down from ₹1,016.5 crore on 31 March 2025. The RBI still calls the programme a pilot while it tests technology, welfare use cases, and adoption against UPI.""",
    "e-cny": """The People's Bank of China has run the e-CNY (digital yuan) since 2014 research and city pilots from late 2019. It is not an open public blockchain. Commercial banks and authorised operators still distribute wallets in a two-tier model. Secondary databases that mark the row as cancelled are wrong. e-CNY remains the largest live retail CBDC pilot in the world.

On 1 January 2026 the PBOC changed the accounting. e-CNY held in commercial-bank customer wallets became a commercial-bank deposit liability rather than a direct central-bank cash claim, with interest on real-name wallets and deposit-insurance treatment, according to [official English reporting of the PBOC plan](https://english.www.gov.cn/news/202512/29/content_WS69526d4ec6d00ca5f9a08511.html). Balances at the central bank for inter-operator settlement remain a PBOC liability.

By the end of September 2026, [Xinhua reporting of the E-CNY Operation Management Center](https://english.news.cn/20261021/ab8431c28bc7489abd62eddaacde4246/c.html) put cumulative transactions at 4.3 billion, worth about 31 trillion yuan. September 2026 alone was 99.67 million transactions worth about 1.87 trillion yuan. Cross-border mBridge work is a separate wholesale track.""",
    "digital-ruble": """The Bank of Russia moved the digital ruble from a multi-year pilot to a nationwide stage on 1 September 2026. In a [31 August 2026 notice](https://www.cbr.ru/eng/press/event/?id=32808), the central bank said major banks and large retailers had to make infrastructure available from that date. Individuals open a wallet on the Bank of Russia platform through participating bank apps. One account per person or company is the rule. Individual entrepreneurs may hold two.

Individuals can top up from a bank account by up to ₽300,000 a month. Businesses have no top-up cap. Person-to-person and business transfers, government payments, purchases, and refunds are in scope. Individual payments are free. Businesses have a fee holiday until the end of 2026.

Governor Elvira Nabiullina told President Putin on 23 September 2026 that the launch went to plan and that the digital ruble is an extra payment tool, not a mandatory replacement for cards or cash. Early weeks brought curiosity-driven wallet openings. Use is still small next to the Faster Payments System. Status on this page is launched because the nationwide stage has started, not because households have switched.""",
    "digital-euro": """The European Central Bank is still preparing a possible retail digital euro. It is not live money. On [2 December 2026](https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr261202~8d3afd2a05.en.html) the ECB published the first progress report on the phase that began in November 2025.

A 12-month beta pilot is planned for the second half of 2027. Eurosystem staff would be the end users, at the ECB and 19 national central banks, with 36 payment service providers and selected merchants. The beta version would be close to the draft law technically, but would not have legal tender status. The ECB says it aims to be ready for a possible first issuance in 2029 if the digital-euro regulation is adopted in 2026. Issuance still needs a separate Governing Council decision.

The Council and the European Parliament have opened trilogue talks. As of early December 2026 those talks had not produced a final text. Holding limits, merchant acceptance, and how payment firms are paid remain the political issues. The Interim Rulebook was updated after more than 4,000 market comments.""",
    "e-naira": """The eNaira is a live retail CBDC. The Central Bank of Nigeria launched it in October 2021 on permissioned Hyperledger Fabric. It is legal tender. It is not a research paper.

Adoption has stayed weak next to bank apps, USSD, and fintech wallets. In the [Nigeria Payments System Vision 2028](https://www.cbn.gov.ng/Out/2026/CCD/Nigeria%20Payments%20System%20Vision%202028.pdf) (June 2026), the CBN itself says uptake has been slow, with limited merchant use and weak bank and fintech integration. The same document records millions of wallets and about ₦22 billion in transactions, and says awareness and onboarding are not core CBN functions.

PSV 2028 therefore tries to move eNaira from a standalone consumer wallet to a rail for government-to-person payments, payroll, pensions, remittances, and later bilateral CBDC corridors. That is a repositioning plan, not evidence of mass retail use today.""",
    "sand-dollar": """The Sand Dollar remains the world's first fully launched retail CBDC, rolled out nationwide by the Central Bank of The Bahamas in October 2020. Technical launch is not the same as everyday use.

At the Bank's 2026 third-quarter briefing, Governor John Rolle said Sand Dollar still accounted for less than 1 percent of retail transactions, even with about 120,000 to 130,000 digital wallets, according to [The Tribune](https://www.tribune242.com/news/2026/oct/30/sand-dollar-used-in-under-1-of-retail-transactions/). He put annual digital-wallet transactions above $50 million, while warning that wallet counts overstate activity because most holders make few low-value payments. Merchant acceptance, not the bank-wallet link, is the binding constraint. The Bank is tying Sand Dollar to a faster payment system and wants government, the largest merchant, able to take it during 2027.""",
    "jam-dex": """JAM-DEX is the Bank of Jamaica's launched retail CBDC, live since 2022 with legal-tender status, using eCurrency hardware-secured tokens rather than an open chain. Launch was easy. Habit is not.

Bank of Jamaica staff wrote in [August 2026](https://cbpn.currencyresearch.com/blog/2026/08/20/jam-dex-the-challenge-of-moving-from-early-adoption-to-everyday-use) that 310,443 wallets could transact by end-March 2026, about 11 percent of the population, after an early J$2,500 sign-up credit. Transaction use fell once the incentive balances were spent. Deputy Governor Natalie Haynes later said subscribers were about 320,000, with J$51.7 million transacted in the seven months to July 2026 against J$19.3 million in all of 2025, according to the [Jamaica Observer](https://www.jamaicaobserver.com/2026/08/23/jam-dex-transactions-climb-boj-expands-reach/). Only two wallet providers were live. Broader point-of-sale acceptance is planned for 2027.""",
    "digital-tenge": """The National Bank of Kazakhstan treats the Digital Tenge as a launched retail instrument, not a sandbox slogan. The National Payment Corporation runs the platform. Users open a digital account through a participating bank. One account per bank is the published rule.

On [29 April 2026](https://cdb.kz/sistema/pravovaya-baza/ob-utverzhdenii-pravil-vypuska-obrashcheniya-i-pogasheniya-tsifrovykh-tenge-postanovlenie-42/) the NBK board adopted rules on issuance, circulation, and redemption of digital tenge, registered on 30 April 2026. The NBK is the issuer. Digital tenge is credited to a participant's digital account against money received from that participant. Redemption credits the participant's correspondent account at the NBK. An NBK 2026 fintech review says the Digital Tenge has moved into full-scale circulation, with programmable payments used to trace public funds. Wholesale or cross-border tenge experiments remain a separate story from household wallets.""",
    "digital-pound": """The Bank of England and HM Treasury have not decided to issue a digital pound. The design phase was still running in 2026.

The Bank's [4 March 2026 progress update](https://www.bankofengland.co.uk/the-digital-pound/progress-update-digital-pound-design-phase) said the design phase ends in 2026 and that a decision on next steps would come later that year, after an assessment of the blueprint. On 25 June 2026, a Retail Payments Infrastructure Board notice repeated that no decision had been taken. If they proceed, there would be more public consultation and primary legislation before any launch. The current work is design, experiments, and how a digital pound would sit next to the National Payments Vision, not a wallet you can download.""",
    "e-hkd": """The Hong Kong Monetary Authority completed the retail e-HKD Pilot Programme in October 2025 and has not decided to issue a household e-HKD. In its [28 October 2025 statement](https://www.hkma.gov.hk/eng/news-and-media/press-releases/2025/10/20251028-4/), the HKMA said the public saw e-HKD and tokenised bank deposits as similar, given trust in Hong Kong banks, so the near-term priority is wholesale payments and tokenisation, not a consumer wallet.

Legal, policy, and technical groundwork for a possible later retail extension was due to be finished in the first half of 2026. Whether and when a retail e-HKD appears still depends on market need and international developments. For live wholesale work, see [Project Ensemble and Ensemble TX](https://www.hkma.gov.hk/eng/news-and-media/press-releases/2026/11/20261102-5/).""",
    "project-ensemble": """Project Ensemble is the Hong Kong Monetary Authority's wholesale programme for settling tokenised deposits and digital assets in central-bank money. The sandbox ran from 2024. Ensemble TX, the real-value pilot, started in November 2025 using HKD RTGS for interbank settlement of tokenised-deposit transactions.

On [2 November 2026](https://www.hkma.gov.hk/eng/news-and-media/press-releases/2026/11/20261102-5/) the HKMA said Ensemble TX had moved to 24/7 settlement in tokenised central-bank money, with 12 participating banks and 20 industry pioneers. Use cases include corporate treasury and tokenised money-market funds. This is wholesale market infrastructure. It is not a retail e-HKD for the public.""",
    "ensembletx": """Ensemble TX is the live-value phase of Hong Kong's Project Ensemble. It started in November 2025 with interbank settlement of tokenised deposits over HKD RTGS. On [2 November 2026](https://www.hkma.gov.hk/eng/news-and-media/press-releases/2026/11/20261102-5/) the HKMA opened 24/7 settlement in tokenised central-bank money and said participation had risen to 12 banks and 20 industry pioneers.

The point is always-on wholesale settlement for tokenised deposits and digital assets, including after normal RTGS hours. It is a controlled pilot, not a public wallet. Related HKEX work in 2026 has looked at wholesale e-HKD for after-hours derivatives margin, which is the same wholesale story.""",
    "mbridge": """Project mBridge is a multi-CBDC wholesale platform for cross-border settlement among participating authorities. Founding work involved the Hong Kong Monetary Authority, the Bank of Thailand, the People's Bank of China, the Central Bank of the UAE, and later Saudi Arabia, with the BIS Innovation Hub as early coordinator. The BIS handed the project to participants in October 2024.

[SAMA](https://www.sama.gov.sa/en-US/Supervision/Innovation-Projects/pages/mbridge.aspx) says it joined as an observer in 2023, took part in the MVP proof of concept in 2024-25, finished that experiment in mid-2025, and then ended its participation. Remaining core names in public materials are China, Hong Kong, Thailand, the UAE, and Macao. The Atlantic Council's May 2026 tracker put mBridge volume at $55.49 billion by November 2025, with e-CNY dominating settlement. mBridge is institutional corridor plumbing, not a tourist wallet.""",
    "drex": """Drex is Banco Central do Brasil's programme for tokenised finance settled in central-bank money. It was never a household digital real in the Chinese or Bahamian sense. Phase 1 tested a shared ledger and privacy. Phase 2 (from September 2024) tested market use cases. Both phases are closed on the Bank's pilot pages.

In late 2025 Governor Gabriel Galípolo said the Hyperledger Besu stack used in the first two phases had not proved viable for tokenising deposits and assets at the required privacy and speed. The Bank said Drex was not cancelled. Near-term work shifted toward collateral and lien reconciliation, with DLT set aside for that stage. By August 2026 Brazilian reporting described the official timetable as slipping, with a possible return later. Pix remains the live retail rail.""",
    "e-peso": """Uruguay's e-Peso was a tokenised retail CBDC pilot around 2017 to 2018, using GSM-era mobile technology. The Central Bank of Uruguay issued a limited stock of prepaid digital notes on ordinary phones, let people spend them at participating merchants, and then redeemed the remainder. The system was not left on as a permanent currency.

The IMF and later CBDC surveys treat Uruguay as an early completed experiment, not as a country that replaced cash. Later Latin American work, including Brazil's Drex and other retail studies, should not be read as a revival of e-Peso. This row is a finished pilot. e-Peso is not a circulating national CBDC in 2026.""",
}

STATUS: dict[str, str] = {
    "e-cny": "Pilot",
    "e-naira": "Launched",
    "e-peso": "Cancelled",
    "e-hkd": "Research",
}

DESCRIPTIONS: dict[str, str] = {
    "digital-rupee": "RBI still pilots wholesale e₹-W and retail e₹-R. As of April 2026 the retail pilot had about 10 million users and about ₹34,000 crore in cumulative value. e₹ in circulation was ₹771.7 crore on 31 March 2026, down from ₹1,016.5 crore a year earlier.",
    "e-cny": "China's e-CNY remains a live retail programme. From 1 January 2026 bank-wallet balances are commercial-bank deposit liabilities. Cumulative turnover reached about 31 trillion yuan by end-September 2026.",
    "digital-ruble": "Bank of Russia opened the nationwide digital ruble stage on 1 September 2026. Individuals open a central-bank platform wallet through participating bank apps, with a ₽300,000 monthly top-up cap.",
    "digital-euro": "ECB preparation continues. A beta pilot with Eurosystem staff and 36 payment firms is planned for the second half of 2027. Possible issuance is 2029 if EU law is adopted. It is not live legal tender.",
    "e-naira": "Nigeria's eNaira has been live since October 2021. CBN's 2026 payments plan says adoption is still slow and wants to reuse it for government payments rather than as a rival consumer wallet.",
    "sand-dollar": "The Bahamas Sand Dollar is live but still under 1 percent of retail transactions as of the Central Bank's 2026 Q3 briefing, with about 120,000 to 130,000 wallets.",
    "jam-dex": "Jamaica's JAM-DEX is live. About 310,000 wallets could transact by March 2026. Transaction value rose in 2026 but point-of-sale coverage is still being built for 2027.",
    "digital-tenge": "Kazakhstan's Digital Tenge is in full-scale circulation on the National Payment Corporation platform, with 2026 NBK rules on issuance and redemption and programmable public-funds payments.",
    "digital-pound": "The Bank of England and HM Treasury were still in the 2026 design phase and had not decided whether to build a digital pound.",
    "e-hkd": "HKMA finished the retail e-HKD pilots in October 2025 and is not launching a household wallet. Wholesale Ensemble work is the live track.",
    "project-ensemble": "HKMA Ensemble TX moved in November 2026 to 24/7 settlement of tokenised deposits in tokenised central-bank money, with 12 banks in the pilot.",
    "ensembletx": "Ensemble TX is Hong Kong's real-value wholesale pilot for tokenised deposits, upgraded in November 2026 to 24/7 tokenised central-bank money.",
    "mbridge": "Multi-CBDC wholesale corridor among China, Hong Kong, Thailand, the UAE and Macao. Saudi Arabia finished its PoC and left in 2025. BIS handed the project to participants in 2024.",
    "drex": "Brazil's Drex phases 1 and 2 are closed. BCB said the tested DLT stack did not meet privacy and performance needs. Near-term work shifted off that ledger. Pix is the retail rail.",
    "e-peso": "Uruguay's 2017-2018 e-Peso retail pilot was completed and redeemed. It is not a circulating CBDC.",
}

ANNOUNCEMENT: dict[str, str] = {
    "digital-rupee": "https://rbi.org.in/Scripts/BS_SpeechesView.aspx?Id=1551",
    "digital-ruble": "https://www.cbr.ru/eng/press/event/?id=32808",
    "digital-euro": "https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr261202~8d3afd2a05.en.html",
    "e-cny": "https://english.news.cn/20261021/ab8431c28bc7489abd62eddaacde4246/c.html",
    "e-naira": "https://www.cbn.gov.ng/Out/2026/CCD/Nigeria%20Payments%20System%20Vision%202028.pdf",
    "e-hkd": "https://www.hkma.gov.hk/eng/news-and-media/press-releases/2025/10/20251028-4/",
    "project-ensemble": "https://www.hkma.gov.hk/eng/news-and-media/press-releases/2026/11/20261102-5/",
    "ensembletx": "https://www.hkma.gov.hk/eng/news-and-media/press-releases/2026/11/20261102-5/",
    "digital-pound": "https://www.bankofengland.co.uk/the-digital-pound/progress-update-digital-pound-design-phase",
    "mbridge": "https://www.sama.gov.sa/en-US/Supervision/Innovation-Projects/pages/mbridge.aspx",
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
        if slug not in INTROS and slug not in STATUS:
            continue
        if slug in INTROS:
            row["goals"] = INTROS[slug].strip()
        if slug in STATUS:
            row["status"] = STATUS[slug]
        if slug in DESCRIPTIONS:
            row["description"] = DESCRIPTIONS[slug]
        if slug in ANNOUNCEMENT:
            row["announcementLink"] = ANNOUNCEMENT[slug]
        row["verifiedOn"] = TODAY
        row["goalsEnrichedOn"] = TODAY
        updated += 1
    CATALOG_PATH.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
    print(f"Updated {updated} catalog rows and {len(INTROS)} manuals")


if __name__ == "__main__":
    main()
