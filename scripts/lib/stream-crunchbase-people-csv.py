#!/usr/bin/env python3
from __future__ import annotations
import csv, json, re, sys
from pathlib import Path
from urllib.parse import urlparse
ROOT = Path(__file__).resolve().parents[2]
KNOWN_WEB3_ORGS = {
    "coinbase","ethereum","consensys","binance","kraken","circle","ripple","blockchain.com","chainlink","aave",
    "uniswap","polygon","solana","arbitrum","optimism","compound","makerdao","opensea","alchemy","messari",
    "paradigm","andreessen horowitz","a16z","polychain","dragonfly","pantera","galaxy digital","filecoin",
    "protocol labs","near","avalanche","cardano","polkadot","starkware","base","ledger","metamask","flashbots",
    "offchain labs","lido","curve","eigenlayer","worldcoin","dydx","jupiter","injective","bybit","okx",
    "gemini","microstrategy","grayscale","fireblocks","anchorage","chainalysis","openzeppelin","blockstream",
    "coincenter","starknet","matter labs","celestia","cosmos","ens","uniswap labs","op labs","walletconnect",
}
KNOWN_VCS = {
    "andreessen horowitz","a16z","paradigm","polychain capital","polychain","dragonfly","pantera capital","pantera",
    "galaxy digital","multicoin","variant fund","variant","framework ventures","1kx","hashkey","blockchain capital",
    "coinfund","electric capital","haun ventures","jump crypto","delphi digital","coinbase ventures","animoca brands",
    "digital currency group","dcg","fabric ventures","nascent","robot ventures","binance labs",
}
WEB3_KEYWORDS = re.compile(r"\b(web3|crypto|cryptocurrency|blockchain|defi|decentralized|bitcoin|ethereum|nft|stablecoin|digital asset|tokenization|smart contract|layer-?2|on-?chain|dao|solana|staking|rollup|zero-?knowledge|zk|wallet|dex|mining|memecoin|proof-?of-?stake)\b", re.I)
BLOCK_PROFESSION = re.compile(r"\b(attorney|law firm|lawyer|congressman|commissioner|dentist|orthodont|pastor|wedding planner|real estate agent|affiliate marketing)\b", re.I)
EXEC_TITLE = re.compile(r"\b(ceo|cto|cfo|coo|chief|founder|co-?founder|president|chairman)\b", re.I)
VC_TITLE = re.compile(r"\b(general partner|managing partner|venture partner|investment partner)\b", re.I)
PARTNER_TITLE = re.compile(r"\bpartner\b", re.I)
BOARD_TITLE = re.compile(r"\bboard\b", re.I)
JUNIOR_TITLE = re.compile(r"\b(intern|coordinator|recruiter|assistant|talent acquisition)\b", re.I)
ANALYST_TITLE = re.compile(r"\banalyst\b", re.I)

def load_allowlist():
    names = set()
    p = ROOT / "content/kols.json"
    if p.exists():
        for kol in json.loads(p.read_text()):
            names.add((kol.get("name") or "").strip().lower())
    names |= {"cobie","hsaka","zachxbt","hasu","ansem","pentoshi","gcr","planb","sassal","gmoney","punk6529","farokh","defi dad","cygaar","foobar","dcbuilder","banteg"}
    return names

def norm_cb(url: str) -> str:
    return (url or "").strip().lower().split("?")[0].rstrip("/")

def twitter_handle(url: str) -> str:
    if not url or url.strip() in ("-",""): return ""
    try:
        path = urlparse(url if "://" in url else f"https://{url}").path.strip("/")
        part = path.split("/")[0] if path else ""
        return "" if part.lower() in ("intent","share","home") else part.lstrip("@")
    except Exception:
        return ""

def org_known(org: str, pool: set[str]) -> bool:
    o = (org or "").lower()
    return bool(o) and any(k in o for k in pool)

def blob(row: dict) -> str:
    return " ".join(filter(None, [row.get("Job Title",""), row.get("Primary Organization",""), row.get("Short Description",""), (row.get("Full Description") or "")[:1200], row.get("Founded Orgs",""), row.get("Investments","")]))

def web3_relevant(row: dict) -> bool:
    b = blob(row)
    if WEB3_KEYWORDS.search(b): return True
    org = row.get("Primary Organization") or ""
    if org_known(org, KNOWN_WEB3_ORGS) or org_known(org, KNOWN_VCS): return True
    return bool(WEB3_KEYWORDS.search(row.get("Founded Orgs") or "") or WEB3_KEYWORDS.search(row.get("Investments") or ""))

def parse_rank(val: str) -> int:
    try: return int(float(val)) if val and val.strip() not in ("-","") else 0
    except ValueError: return 0

def parse_exits(val: str) -> int:
    try: return int(float(val)) if val and val.strip() not in ("-","") else 0
    except ValueError: return 0

def fame_score(row: dict, allowlist: set[str]) -> tuple[int, list[str]]:
    reasons: list[str] = []
    name = (row.get("Full Name") or "").strip().lower()
    org, title = row.get("Primary Organization") or "", row.get("Job Title") or ""
    score = 0
    if name in allowlist:
        score += 1000; reasons.append("allowlist")
    known_org = org_known(org, KNOWN_WEB3_ORGS)
    known_vc = org_known(org, KNOWN_VCS)
    if EXEC_TITLE.search(title):
        if known_org: score += 90; reasons.append("exec_known_web3_org")
        elif known_vc: score += 70; reasons.append("exec_known_vc")
        elif WEB3_KEYWORDS.search(blob(row)): score += 45; reasons.append("exec_web3_context")
    if VC_TITLE.search(title) or (PARTNER_TITLE.search(title) and known_vc):
        score += 80; reasons.append("vc_partner")
    if BOARD_TITLE.search(title) and (known_org or known_vc):
        score += 40; reasons.append("board_web3")
    rank = parse_rank(row.get("Person Rank") or "")
    if rank:
        if rank <= 2000: score += 70; reasons.append("cb_rank_top_2k")
        elif rank <= 10000: score += 50; reasons.append("cb_rank_top_10k")
        elif rank <= 50000: score += 30; reasons.append("cb_rank_top_50k")
    if (row.get("Founded Orgs") or "").strip() not in ("","-") and WEB3_KEYWORDS.search(row.get("Founded Orgs") or ""):
        score += 30; reasons.append("founded_web3")
    inv = row.get("Investments") or ""
    if len(inv) > 120 and WEB3_KEYWORDS.search(inv):
        score += 25; reasons.append("investments_web3")
    if parse_exits(row.get("Exits") or "") > 0:
        score += 15; reasons.append("exits")
    if twitter_handle(row.get("Twitter") or ""): score += 5; reasons.append("twitter")
    return score, reasons

def passes_fame(row: dict, allowlist: set[str]) -> tuple[bool, int, list[str]]:
    score, reasons = fame_score(row, allowlist)
    if score >= 1000: return True, score, reasons
    if score < 48: return False, score, reasons
    title, org = row.get("Job Title") or "", row.get("Primary Organization") or ""
    known_org = org_known(org, KNOWN_WEB3_ORGS) or org_known(org, KNOWN_VCS)
    if JUNIOR_TITLE.search(title) and not EXEC_TITLE.search(title) and score < 60:
        return False, score, reasons + ["excluded_junior"]
    if ANALYST_TITLE.search(title) and not known_org and score < 55:
        return False, score, reasons + ["excluded_analyst"]
    return True, score, reasons

def quality_row(row: dict) -> bool:
    if BLOCK_PROFESSION.search(blob(row)): return False
    name = (row.get("Full Name") or "").strip()
    if not name: return False
    title = (row.get("Job Title") or "").strip().lower()
    if title == name.lower():
        if not (row.get("Founded Orgs") or "").strip() and not (row.get("Investments") or "").strip():
            return False
    if not (row.get("Short Description") or "").strip() and not (row.get("Full Description") or "").strip():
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
    path, limit = sys.argv[1], (int(sys.argv[2]) if len(sys.argv) >= 3 and sys.argv[2].strip() else None)
    allowlist = load_allowlist()
    scanned = web3_count = famous_count = 0
    seen_cb: set[str] = set(); kept: list[dict] = []
    with open(path, newline="", encoding="utf-8", errors="replace") as f:
        for row in csv.DictReader(f):
            scanned += 1
            if not quality_row(row) or not web3_relevant(row): continue
            web3_count += 1
            cb = norm_cb(row.get("Crunchbase URL") or "")
            if cb in seen_cb: continue
            ok, score, reasons = passes_fame(row, allowlist)
            if not ok: continue
            famous_count += 1; seen_cb.add(cb)
            kept.append({
                "fullName": row.get("Full Name","").strip(),
                "crunchbaseUrl": row.get("Crunchbase URL","").strip().split("?")[0],
                "jobTitle": row.get("Job Title","").strip(),
                "primaryOrganization": row.get("Primary Organization","").strip(),
                "primaryOrgUrl": (row.get("Primary Org URL") or "").strip().split("?")[0],
                "linkedin": (row.get("LinkedIn") or "").strip().split("?")[0],
                "twitter": (row.get("Twitter") or "").strip().split("?")[0],
                "location": (row.get("Location") or "").strip(),
                "shortDescription": row.get("Short Description","").strip(),
                "fullDescription": row.get("Full Description","").strip(),
                "foundedOrgs": row.get("Founded Orgs","").strip(),
                "investments": row.get("Investments","").strip(),
                "exits": row.get("Exits","").strip(),
                "personRank": row.get("Person Rank","").strip(),
                "fameScore": score,
                "fameReasons": reasons,
            })
    kept.sort(key=lambda r: (-r["fameScore"], parse_rank(r.get("personRank") or "") or 999999999, r["fullName"].lower()))
    emitted = kept if limit is None else kept[:limit]
    print(f"# csv-stats rows_scanned={scanned} web3_relevant={web3_count} famous_quality={famous_count} deduped_pool={len(kept)} emitted={len(emitted)}", file=sys.stderr)
    for rec in emitted: print(json.dumps(rec, ensure_ascii=False))

if __name__ == "__main__":
    main()
