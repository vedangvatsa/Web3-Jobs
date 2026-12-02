#!/usr/bin/env python3
"""Patch intros that failed a source check. Blank scrape-paragraph governance fields."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANUAL_PATH = ROOT / "content/cbdc-manual-intros.json"
CATALOG_PATH = ROOT / "content/cbdc-catalog.json"
TODAY = "2026-12-02"

INTROS: dict[str, str] = {
    "honduras": """The Central Bank of Honduras has studied a possible retail CBDC since a 2022 board study and a later public consultation. On [16 November 2026](https://thepaypers.com/crypto-web3-and-cbdc/news/central-bank-of-honduras-cosmos-labs-and-peersyst-to-explore-cbdc) Cosmos Labs and Peersyst announced an academic memorandum with the Bank to explore CBDC design, instant payments, and cross-border payments, at no cost and with no implementation commitment. The Bank's 2025 annual report had already recorded that memorandum.

The work is research, not a launch. Honduras still has large cash use outside the main cities. Until the Bank publishes a legal-tender path, wallet rules, and an issuance decision, vendor workshops are study, not a digital lempira in circulation.""",
    "egypt": """The Central Bank of Egypt has been studying a possible e-pound. A [2024-2030 government strategy document](https://www.egyptindependent.com/egypt-aims-to-launch-digital-currency-by-2030/) named a CBDC by 2030. That is a strategy line, not a CBE launch date. The Bank's March 2024 financial stability report said it had finished an initial feasibility study and was preparing a proof-of-concept phase.

Public CBE materials still describe exploration, not a live wallet. Instant Payment Network and mobile wallets already move household value. Until the Bank publishes a design, a legal change, and a decision to issue, 2030 remains a government target, not a circulating e-pound.""",
    "digital-ngultrum": """The Royal Monetary Authority of Bhutan partnered with Ripple in 2021 to experiment with a Digital Ngultrum on Ripple's private CBDC ledger. A 2021 Ripple announcement said the work would support Bhutan's then target of [85 percent financial inclusion by 2023](https://ripple.com/ripple-press/royal-monetary-authority-of-bhutan-ripple-partner-to-pilot-cbdc-using-private-blockchain/). That target is not a 2026 inclusion statistic, and it is not evidence that a digital ngultrum is in public use.

FAO's 2024 rural-finance assessment still described the Ripple work as a pilot study. Until the RMA publishes wallet rules, holding limits, and a legal-tender decision, keep this row as research.""",
    "cedar-ubin": """Project Cedar Phase II x Ubin+ was a joint wholesale research experiment by the Federal Reserve Bank of New York's New York Innovation Center and the Monetary Authority of Singapore. The [18 May 2023 report](https://www.newyorkfed.org/newsevents/news/financial-services-and-infrastructure/2023/20230518) tested whether distinct simulated wholesale CBDC ledgers could settle multi-currency payments atomically using hashed timelock contracts.

The experiment used simulated payments, not live dollars or Singapore dollars. NY Fed and MAS said end-to-end settlement averaged under 30 seconds in every primary test scenario. Both authorities said the report does not signal a decision to issue a CBDC. This page is a finished proof of concept.""",
}

DESCRIPTIONS: dict[str, str] = {
    "honduras": "Honduras CBDC work is still research. A November 2026 Cosmos Labs and Peersyst memorandum is academic, with no issuance commitment.",
    "egypt": "Egypt's e-pound remains research. A 2024-2030 government strategy named 2030. CBE has finished a feasibility study and talked about a later proof of concept.",
    "digital-ngultrum": "Bhutan's Digital Ngultrum remains research. The 85 percent inclusion figure was a 2023 target cited in 2021, not a current CBDC usage statistic.",
    "cedar-ubin": "Finished NY Fed and MAS wholesale experiment. Simulated payments settled in under 30 seconds on average. Not a live CBDC.",
}


def main() -> None:
    manuals = json.loads(MANUAL_PATH.read_text())
    catalog = json.loads(CATALOG_PATH.read_text())
    for slug, text in INTROS.items():
        manuals[slug] = text.strip()
    MANUAL_PATH.write_text(json.dumps(manuals, indent=2, ensure_ascii=False) + "\n")

    patched = 0
    cleared_gov = 0
    for row in catalog:
        slug = row["slug"]
        gov = (row.get("governanceStructure") or "").strip()
        if gov and (len(gov) > 48 or any(ch in gov for ch in ".!?")):
            row["governanceStructure"] = ""
            cleared_gov += 1
        if slug in INTROS:
            row["goals"] = INTROS[slug].strip()
            row["goalsEnrichedOn"] = TODAY
            patched += 1
        if slug in DESCRIPTIONS:
            row["description"] = DESCRIPTIONS[slug]
        row["verifiedOn"] = TODAY
    CATALOG_PATH.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
    print(f"Patched {patched} intros, cleared {cleared_gov} scrape governance fields")


if __name__ == "__main__":
    main()
