#!/usr/bin/env python3
"""Stream crypto_companies_global.csv → JSONL (web3-filtered, domain-deduped)."""
import csv
import json
import re
import sys
from urllib.parse import urlparse

WEB3_TERMS = (
    "blockchain",
    "cryptocurrency",
    "web3",
    "defi",
    "bitcoin",
    "ethereum",
    "nft",
    "decentralized",
    "stablecoin",
    "fintech",
)

BLOCK_TERMS = (
    "airdrop",
    "affiliate marketing",
)


def parse_usd(value: str) -> int:
    if not value or value.strip() in ("-", ""):
        return 0
    digits = re.sub(r"[^0-9]", "", value)
    if not digits:
        return 0
    try:
        return int(digits)
    except ValueError:
        return 0


def parse_rounds(value: str) -> int:
    if not value or value.strip() in ("-", ""):
        return 0
    try:
        return int(float(value))
    except ValueError:
        return 0


def is_funded(row: dict) -> bool:
    total = parse_usd(row.get("Total Funding (USD)") or "")
    last = parse_usd(row.get("Last Funding Amount (USD)") or "")
    rounds = parse_rounds(row.get("Number of Funding Rounds") or "")
    stage = (row.get("Funding Stage") or "").strip()
    last_type = (row.get("Last Funding Type") or "").strip()
    if total > 0 or last > 0 or rounds > 0:
        return True
    if stage and stage != "-":
        return True
    if last_type and last_type != "-":
        return True
    return False


def domain_of(url: str) -> str:
    if not url or url.strip() in ("-", ""):
        return ""
    u = url.strip()
    if not u.startswith("http"):
        u = "https://" + u
    try:
        host = urlparse(u).netloc.lower()
        return host[4:] if host.startswith("www.") else host
    except Exception:
        return ""


def main() -> None:
    path = sys.argv[1]
    limit = int(sys.argv[2]) if len(sys.argv) > 2 else 8000
    funded_only = True
    if len(sys.argv) > 3 and sys.argv[3].lower() in ("0", "false", "no", "all"):
        funded_only = False
    seen_domains: set[str] = set()
    out = 0
    web3_n = 0
    funded_n = 0

    with open(path, newline="", encoding="utf-8", errors="replace") as f:
        reader = csv.DictReader(f)
        rows = []
        for row in reader:
            industries = (row.get("Industries") or "").lower()
            if not any(t in industries for t in WEB3_TERMS):
                continue
            if any(t in industries for t in BLOCK_TERMS):
                continue
            web3_n += 1
            if funded_only and not is_funded(row):
                continue
            funded_n += 1
            domain = domain_of(row.get("Website") or "")
            if not domain:
                continue
            if domain in seen_domains:
                continue
            seen_domains.add(domain)
            total_funding = parse_usd(row.get("Total Funding (USD)") or "")
            rows.append(
                {
                    "name": (row.get("Organization Name") or "").strip(),
                    "website": (row.get("Website") or "").strip(),
                    "domain": domain,
                    "industries": (row.get("Industries") or "").strip(),
                    "updatedAt": (row.get("Updated At") or "").strip(),
                    "crunchbaseUrl": (row.get("Crunchbase URL") or "").strip(),
                    "fundingStage": (row.get("Funding Stage") or "").strip(),
                    "lastFundingType": (row.get("Last Funding Type") or "").strip(),
                    "totalFundingUsd": total_funding,
                    "lastFundingUsd": parse_usd(row.get("Last Funding Amount (USD)") or ""),
                    "fundingRounds": parse_rounds(row.get("Number of Funding Rounds") or ""),
                }
            )

    rows.sort(key=lambda r: (r["totalFundingUsd"], r["updatedAt"]), reverse=True)
    slice_rows = rows if limit <= 0 else rows[:limit]
    for row in slice_rows:
        print(json.dumps(row, ensure_ascii=False))
        out += 1
    mode = "funded-only" if funded_only else "all-web3"
    print(
        f"# csv-stats web3={web3_n} after-funded={funded_n} deduped={len(rows)} emitted={out} ({mode})",
        file=sys.stderr,
    )


if __name__ == "__main__":
    main()