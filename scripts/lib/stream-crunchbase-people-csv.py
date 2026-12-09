#!/usr/bin/env python3
"""
Stream crunchbase_people_global.csv → JSON lines of famous Web3 people.

Funnel (in order):
  1. quality_row — valid name, Crunchbase person URL, non-empty bio, block off-topic professions
  2. web3_relevant — strong Web3/crypto signal (not a single vague keyword in a long invest list)
  3. passes_fame — senior industry role + minimum fame score; exclude consultants/interns/weak advisors
  4. dedupe — first wins per Crunchbase person URL and per normalized X handle

Web3 signal (any one):
  - Primary org matches curated KNOWN_WEB3_ORGS or KNOWN_VCS (word-boundary match; ambiguous tokens
    like paradigm/base/near also need ≥1 strong Web3 keyword in core bio)
  - Job title matches STRONG_WEB3 keywords
  - ≥2 STRONG_WEB3 keyword hits in title + org + Crunchbase bios (not investments alone)
  - Founded-orgs field names a known org or has ≥2 strong keyword hits
  - Investments field has ≥3 strong keyword hits (sustained crypto investing, not one mention)

Fame bar (after scoring):
  - Manual allowlist names always pass
  - Score < FAME_MIN → drop
  - Drop: intern/consultant/enthusiast/ambassador titles; generic advisor without known Web3/VC org
  - Pass if score ≥ FAME_MIN and (C-suite/founder/president/chair OR GP/managing partner OR GP-tier partner at known VC)
  - Pass if score ≥ 88 (e.g. exec at known org + rank/exits)
  - Pass if Crunchbase person rank ≤ 2_000 and primary org is known Web3/VC
"""
from __future__ import annotations

import csv
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[2]
FAME_MIN = 68

# Names that always pass fame (CT/twitter KOLs). Do NOT load content/kols.json — that would
# re-allowlist every person from a prior import and bypass the fame funnel.
MANUAL_NAME_ALLOWLIST = {
    "cobie", "hsaka", "zachxbt", "hasu", "ansem", "pentoshi", "gcr", "planb", "sassal", "gmoney", "punk6529",
    "farokh", "defi dad", "cygaar", "foobar", "dcbuilder", "banteg", "vitalik buterin", "brian armstrong",
    "changpeng zhao", "cz", "hayden adams", "stani kulechov", "sandeep nailwal", "gavin wood", "charles hoskinson",
    "barry silbert", "michael saylor", "cathie wood", "sam bankman-fried", "do kwon",
    "balaji srinivasan",
}

# Single-token org keys that also appear in non-crypto company names — need a Web3 bio signal too.
AMBIGUOUS_ORG_KEYS = frozenset(
    {
        "base",
        "near",
        "ens",
        "curve",
        "ledger",
        "cosmos",
        "circle",
        "paradigm",
        "variant",
        "ripple",
        "gemini",
        "aave",
        "kraken",
        "jupiter",
        "dragonfly",
        "solana",
        "compound",
        "alchemy",
        "dcg",
        "nascent",
        "pantera",
    }
)

# Primary org substrings that match a crypto brand token but are a different company.
ORG_HOMONYM_DENY_SUBSTRINGS = (
    "dcg software",
    "dragonfly therapeutic",
    "dragonfly therapeutics",
    "jupiter power",
    "jupiter veterinary",
    "jupiter research foundation",
    "kraken robotic",
    "kraken robotics",
    "pantera silver",
    "alchemy real estate",
    "morganna",
    "natural alchemy",
    "new alchemy distilling",
    "solana company",
    "nascent biotech",
    "nascent objects",
    "compound photonics",
)

HOMONYM_ORG_KEYS = frozenset(
    {"kraken", "jupiter", "dragonfly", "solana", "compound", "alchemy", "dcg", "nascent", "pantera"}
)

_HOMONYM_CANONICAL: dict[str, re.Pattern[str]] = {
    "kraken": re.compile(
        r"(^|\b)kraken(\s+(digital|exchange|bitcoin|crypto))?\s*$|payward",
        re.I,
    ),
    "jupiter": re.compile(r"jupiter\s+(exchange|ag|dex)|jup\.ag|\bjupiter\b\s*$", re.I),
    "dragonfly": re.compile(r"dragonfly\s+capital|\bdragonfly\s*$", re.I),
    "solana": re.compile(r"solana\s+(labs|foundation)|\bsolana\s*$", re.I),
    "compound": re.compile(r"compound\s+(labs|finance)", re.I),
    "alchemy": re.compile(r"(^|\b)alchemy\s*$|alchemy\.com|alchemy platform", re.I),
    "dcg": re.compile(r"digital currency group", re.I),
    "nascent": re.compile(r"(^|\b)nascent\s*$|nascent\.xyz", re.I),
    "pantera": re.compile(r"pantera\s+capital", re.I),
}

KNOWN_WEB3_ORGS = {
    "coinbase", "ethereum", "consensys", "binance", "kraken", "circle", "ripple", "blockchain.com", "chainlink", "aave",
    "uniswap", "polygon", "solana", "arbitrum", "optimism", "compound", "makerdao", "opensea", "alchemy", "messari",
    "paradigm", "andreessen horowitz", "a16z", "polychain", "dragonfly", "pantera", "galaxy digital", "filecoin",
    "protocol labs", "near", "avalanche", "cardano", "polkadot", "starkware", "base", "ledger", "metamask", "flashbots",
    "offchain labs", "lido", "curve", "eigenlayer", "worldcoin", "dydx", "jupiter", "injective", "bybit", "okx",
    "gemini", "microstrategy", "strategy", "grayscale", "fireblocks", "anchorage", "chainalysis", "openzeppelin", "blockstream",
    "coin center", "coincenter", "starknet", "matter labs", "celestia", "cosmos", "ens", "uniswap labs", "op labs", "walletconnect",
    "bitmain", "figment", "polygon labs", "ripple labs", "sf blockchain", "hedera", "immutable", "wintermute",
}
KNOWN_VCS = {
    "andreessen horowitz", "a16z", "paradigm", "polychain capital", "polychain", "dragonfly", "pantera capital", "pantera",
    "galaxy digital", "multicoin", "variant fund", "variant", "framework ventures", "1kx", "hashkey", "blockchain capital",
    "coinfund", "electric capital", "haun ventures", "jump crypto", "delphi digital", "coinbase ventures", "animoca brands",
    "digital currency group", "dcg", "fabric ventures", "nascent", "robot ventures", "binance labs", "iosg", "placeholder",
}
STRONG_WEB3 = re.compile(
    r"\b(web3|cryptocurrency|cryptocurrencies|\bcrypto\b|defi|decentralized finance|bitcoin|ethereum|"
    r"nft|nfts|stablecoin|smart contract|layer-?2|\bl2\b|on-?chain|solana|memecoin|proof-?of-?stake|"
    r"digital assets?|blockchain)\b",
    re.I,
)
WEB3_KEYWORDS = STRONG_WEB3  # fame scoring still uses strong tokens only
BLOCK_PROFESSION = re.compile(
    r"\b(attorney|law firm|lawyer|congressman|commissioner|dentist|orthodont|pastor|wedding planner|"
    r"real estate agent|affiliate marketing)\b",
    re.I,
)
EXEC_TITLE = re.compile(r"\b(ceo|cto|cfo|coo|chief|founder|co-?founder|president|chairman|chairwoman|managing director)\b", re.I)
VC_TITLE = re.compile(r"\b(general partner|managing partner|venture partner|investment partner|principal)\b", re.I)
PARTNER_TITLE = re.compile(r"\bpartner\b", re.I)
BOARD_TITLE = re.compile(r"\b(board|director)\b", re.I)
JUNIOR_TITLE = re.compile(r"\b(intern|coordinator|recruiter|assistant|talent acquisition)\b", re.I)
ANALYST_TITLE = re.compile(r"\banalyst\b", re.I)
WEAK_TITLE = re.compile(
    r"\b(intern|consultant|freelance|recruiter|coordinator|assistant|talent acquisition|"
    r"blockchain enthusiast|crypto enthusiast|web3 enthusiast|brand ambassador|campus ambassador|student)\b",
    re.I,
)
WEAK_ADVISOR = re.compile(r"\badvisor\b", re.I)
ORG_AS_NAME = re.compile(
    r"^(the\s+)?(aave|uniswap|coinbase|binance|ethereum|polygon|solana|chainlink|ledger|metamask|opensea|"
    r"kraken|paradigm|consensys|alchemy|messari)(\s+(labs|protocol|foundation|ventures|network))?$",
    re.I,
)
COMPANY_NAME_SUFFIX = re.compile(
    r"\b(inc\.?|llc\.?|ltd\.?|protocol|foundation|ventures|capital|network|exchange|dao|labs|studios|holdings|group)\s*\.?$",
    re.I,
)


def load_allowlist() -> set[str]:
    return set(MANUAL_NAME_ALLOWLIST)


def norm_cb(url: str) -> str:
    return (url or "").strip().lower().split("?")[0].rstrip("/")


def pick_profile_image(row: dict) -> str:
    for key in (
        "Profile Image",
        "Profile Image URL",
        "Image URL",
        "image_url",
        "Avatar URL",
        "Photo URL",
        "profile_image_url",
    ):
        v = (row.get(key) or "").strip()
        if v and v != "-":
            return v.split("?")[0]
    return ""


def twitter_handle(url: str) -> str:
    if not url or url.strip() in ("-", ""):
        return ""
    try:
        path = urlparse(url if "://" in url else f"https://{url}").path.strip("/")
        part = path.split("/")[0] if path else ""
        return "" if part.lower() in ("intent", "share", "home", "i") else part.lstrip("@").lower()
    except Exception:
        return ""


def _org_key_matches(key: str, org_lower: str) -> bool:
    if " " in key:
        return key in org_lower
    return bool(re.search(rf"\b{re.escape(key)}\b", org_lower))


def org_homonym_denied(org: str) -> bool:
    o = (org or "").lower()
    return any(sub in o for sub in ORG_HOMONYM_DENY_SUBSTRINGS)


def homonym_canonical(key: str, org: str) -> bool:
    pat = _HOMONYM_CANONICAL.get(key)
    if not pat:
        return False
    return bool(pat.search(org or ""))


def org_known(org: str, pool: set[str]) -> bool:
    o = (org or "").lower().strip()
    if not o or o == "-":
        return False
    if org_homonym_denied(o):
        return False
    return any(_org_key_matches(k, o) for k in pool)


def org_known_confident(org: str, pool: set[str], row: dict | None = None) -> bool:
    """Known org match; homonym / ambiguous tokens need canonical entity or Web3 in core bio."""
    o = (org or "").lower().strip()
    if not o or o == "-":
        return False
    if org_homonym_denied(o):
        return False
    matched = [k for k in pool if _org_key_matches(k, o)]
    if not matched:
        return False
    homonym_hits = [k for k in matched if k in HOMONYM_ORG_KEYS]
    if homonym_hits and any(homonym_canonical(k, org) for k in homonym_hits):
        return True
    if homonym_hits and not any(homonym_canonical(k, org) for k in homonym_hits):
        if row is None:
            return False
        if strong_hits(core_bio(row)) < 2 and not STRONG_WEB3.search(org):
            return False
    if not any(k in AMBIGUOUS_ORG_KEYS for k in matched):
        return True
    if row is None:
        return False
    return strong_hits(core_bio(row)) >= 1 or STRONG_WEB3.search(org)


def blob(row: dict) -> str:
    return " ".join(
        filter(
            None,
            [
                row.get("Job Title", ""),
                row.get("Primary Organization", ""),
                row.get("Short Description", ""),
                (row.get("Full Description") or "")[:1200],
                row.get("Founded Orgs", ""),
                row.get("Investments", ""),
            ],
        )
    )


def core_bio(row: dict) -> str:
    return " ".join(
        filter(
            None,
            [
                row.get("Job Title", ""),
                row.get("Primary Organization", ""),
                row.get("Short Description", ""),
                (row.get("Full Description") or "")[:800],
            ],
        )
    )


def strong_hits(text: str) -> int:
    return len(STRONG_WEB3.findall(text or ""))


def web3_relevant(row: dict, allowlist: set[str] | None = None) -> bool:
    name = (row.get("Full Name") or "").strip().lower()
    if name in (allowlist if allowlist is not None else load_allowlist()):
        return True
    org = row.get("Primary Organization") or ""
    title = row.get("Job Title") or ""
    if org_known_confident(org, KNOWN_WEB3_ORGS, row) or org_known_confident(org, KNOWN_VCS, row):
        return True
    if STRONG_WEB3.search(title):
        return True
    if strong_hits(core_bio(row)) >= 2:
        return True
    founded = row.get("Founded Orgs") or ""
    if founded.strip() not in ("", "-"):
        if org_known(founded, KNOWN_WEB3_ORGS) or strong_hits(founded) >= 2:
            return True
    inv = row.get("Investments") or ""
    if len(inv) > 80 and strong_hits(inv) >= 3:
        return True
    return False


def parse_rank(val: str) -> int:
    try:
        return int(float(val)) if val and val.strip() not in ("-", "") else 0
    except ValueError:
        return 0


def parse_exits(val: str) -> int:
    try:
        return int(float(val)) if val and val.strip() not in ("-", "") else 0
    except ValueError:
        return 0


def senior_role(title: str, org: str) -> bool:
    if EXEC_TITLE.search(title):
        return True
    if VC_TITLE.search(title):
        return True
    if PARTNER_TITLE.search(title) and org_known(org, KNOWN_VCS):
        return True
    return False


def fame_score(row: dict, allowlist: set[str]) -> tuple[int, list[str]]:
    reasons: list[str] = []
    name = (row.get("Full Name") or "").strip().lower()
    org, title = row.get("Primary Organization") or "", row.get("Job Title") or ""
    score = 0
    if name in allowlist:
        score += 1000
        reasons.append("allowlist")
    known_org = org_known_confident(org, KNOWN_WEB3_ORGS, row)
    known_vc = org_known_confident(org, KNOWN_VCS, row)
    if EXEC_TITLE.search(title):
        if known_org:
            score += 90
            reasons.append("exec_known_web3_org")
        elif known_vc:
            score += 70
            reasons.append("exec_known_vc")
        elif strong_hits(core_bio(row)) >= 2:
            score += 50
            reasons.append("exec_web3_context")
    if VC_TITLE.search(title) or (PARTNER_TITLE.search(title) and known_vc):
        score += 80
        reasons.append("vc_partner")
    if BOARD_TITLE.search(title) and (known_org or known_vc):
        score += 35
        reasons.append("board_web3")
    rank = parse_rank(row.get("Person Rank") or "")
    if rank:
        if rank <= 2000:
            score += 70
            reasons.append("cb_rank_top_2k")
        elif rank <= 10000:
            score += 50
            reasons.append("cb_rank_top_10k")
        elif rank <= 50000:
            score += 25
            reasons.append("cb_rank_top_50k")
    founded = row.get("Founded Orgs") or ""
    if founded.strip() not in ("", "-") and (org_known(founded, KNOWN_WEB3_ORGS) or strong_hits(founded) >= 2):
        score += 30
        reasons.append("founded_web3")
    inv = row.get("Investments") or ""
    if len(inv) > 120 and strong_hits(inv) >= 3:
        score += 25
        reasons.append("investments_web3")
    if parse_exits(row.get("Exits") or "") > 0:
        score += 15
        reasons.append("exits")
    if twitter_handle(row.get("Twitter") or ""):
        score += 5
        reasons.append("twitter")
    return score, reasons


def passes_fame(row: dict, allowlist: set[str]) -> tuple[bool, int, list[str]]:
    score, reasons = fame_score(row, allowlist)
    name = (row.get("Full Name") or "").strip().lower()
    if score >= 1000:
        return True, score, reasons
    title, org = row.get("Job Title") or "", row.get("Primary Organization") or ""
    known_org = org_known_confident(org, KNOWN_WEB3_ORGS, row) or org_known_confident(org, KNOWN_VCS, row)
    if WEAK_TITLE.search(title):
        return False, score, reasons + ["excluded_weak_title"]
    if WEAK_ADVISOR.search(title) and not known_org and not EXEC_TITLE.search(title):
        return False, score, reasons + ["excluded_weak_advisor"]
    if JUNIOR_TITLE.search(title) and not EXEC_TITLE.search(title):
        return False, score, reasons + ["excluded_junior"]
    if ANALYST_TITLE.search(title) and not known_org:
        return False, score, reasons + ["excluded_analyst"]
    if score < FAME_MIN:
        return False, score, reasons + ["below_fame_min"]
    rank = parse_rank(row.get("Person Rank") or "")
    if senior_role(title, org):
        return True, score, reasons
    if score >= 88:
        return True, score, reasons
    if rank and rank <= 2000 and known_org:
        return True, score, reasons + ["rank_known_org"]
    if name in allowlist:
        return True, score, reasons
    return False, score, reasons + ["not_senior_role"]


def quality_row(row: dict) -> bool:
    if BLOCK_PROFESSION.search(blob(row)):
        return False
    if org_homonym_denied(row.get("Primary Organization") or ""):
        return False
    name = (row.get("Full Name") or "").strip()
    if not name:
        return False
    if ORG_AS_NAME.match(name.strip()):
        return False
    if len(name.split()) <= 2 and COMPANY_NAME_SUFFIX.search(name) and not EXEC_TITLE.search(row.get("Job Title") or ""):
        return False
    title = (row.get("Job Title") or "").strip().lower()
    if title == name.lower():
        if not (row.get("Founded Orgs") or "").strip() and not (row.get("Investments") or "").strip():
            return False
    short = (row.get("Short Description") or "").strip()
    full = (row.get("Full Description") or "").strip()
    if not short and not full:
        return False
    if max(len(short), len(full)) < 40 and not (row.get("Founded Orgs") or "").strip():
        return False
    cb = norm_cb(row.get("Crunchbase URL") or "")
    return bool(cb and "/person/" in cb)


def main() -> None:
    if len(sys.argv) < 2:
        print(
            "Canonical output only (no legacy redirect map).\n\n"
            "Usage: stream-crunchbase-people-csv.py <csv> [limit]",
            file=sys.stderr,
        )
        sys.exit(2)
    path = sys.argv[1]
    limit = int(sys.argv[2]) if len(sys.argv) >= 3 and sys.argv[2].strip() else None
    allowlist = load_allowlist()
    scanned = web3_count = famous_count = 0
    seen_cb: set[str] = set()
    seen_x: set[str] = set()
    kept: list[dict] = []
    with open(path, newline="", encoding="utf-8", errors="replace") as f:
        for row in csv.DictReader(f):
            scanned += 1
            if not quality_row(row) or not web3_relevant(row, allowlist):
                continue
            web3_count += 1
            cb = norm_cb(row.get("Crunchbase URL") or "")
            if cb in seen_cb:
                continue
            xh = twitter_handle(row.get("Twitter") or "")
            if xh and xh in seen_x:
                continue
            ok, score, reasons = passes_fame(row, allowlist)
            if not ok:
                continue
            famous_count += 1
            seen_cb.add(cb)
            if xh:
                seen_x.add(xh)
            kept.append(
                {
                    "fullName": row.get("Full Name", "").strip(),
                    "crunchbaseUrl": row.get("Crunchbase URL", "").strip().split("?")[0],
                    "jobTitle": row.get("Job Title", "").strip(),
                    "primaryOrganization": row.get("Primary Organization", "").strip(),
                    "primaryOrgUrl": (row.get("Primary Org URL") or "").strip().split("?")[0],
                    "linkedin": (row.get("LinkedIn") or "").strip().split("?")[0],
                    "twitter": (row.get("Twitter") or "").strip().split("?")[0],
                    "location": (row.get("Location") or "").strip(),
                    "shortDescription": row.get("Short Description", "").strip(),
                    "fullDescription": row.get("Full Description", "").strip(),
                    "foundedOrgs": row.get("Founded Orgs", "").strip(),
                    "investments": row.get("Investments", "").strip(),
                    "exits": row.get("Exits", "").strip(),
                    "personRank": row.get("Person Rank", "").strip(),
                    "fameScore": score,
                    "fameReasons": reasons,
                    "profileImageUrl": pick_profile_image(row),
                }
            )
    kept.sort(key=lambda r: (-r["fameScore"], parse_rank(r.get("personRank") or "") or 999999999, r["fullName"].lower()))
    emitted = kept if limit is None else kept[:limit]
    print(
        f"# csv-stats rows_scanned={scanned} web3_relevant={web3_count} famous_quality={famous_count} "
        f"deduped_pool={len(kept)} emitted={len(emitted)}",
        file=sys.stderr,
    )
    for rec in emitted:
        print(json.dumps(rec, ensure_ascii=False))


if __name__ == "__main__":
    main()