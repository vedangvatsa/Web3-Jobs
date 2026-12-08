#!/usr/bin/env python3
"""Apply slug map + kol-enrichments.json to kols.json / kols-runtime.json."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

BANNED = re.compile(
    r"Hashtag Web3|widely followed|thought leader|\blandscape\b|\bdelve\b|\bpivotal\b",
    re.I,
)

PREFERRED = {
    "vitalik-buterin": "vitalik",
    "stani-kulechov": "stani",
    "brian-armstrong": "brian",
    "meow-jupiter": "meowk",
    "changpeng-zhao": "cz",
    "michael-saylor": "saylor",
    "naval-ravikant": "naval",
    "jack-dorsey": "jack",
    "balaji-srinivasan": "balajis",
    "chris-dixon": "cdixon",
    "fred-ehrsam": "fehrsam",
    "dan-guido": "dguido",
    "dankrad-feist": "dankrad",
    "arthur-hayes": "cryptohayes",
    "haseeb-qureshi": "hosseeb",
    "jordi-alexander": "gametheorizing",
    "mert-mumtaz": "0xmert",
    "kain-warwick": "kaiynne",
    "gavin-wood": "gavofyork",
    "joseph-lubin": "ethereumjoseph",
    "charles-hoskinson": "iohkcharles",
    "jesse-powell": "jespow",
    "justin-sun": "justinsuntron",
    "rune-christensen": "runekek",
    "andre-cronje": "andrecronjetech",
    "alex-svanevik": "nansenalex",
    "linda-xie": "ljxie",
    "santiago-santos": "santiagoroel",
    "spencer-noon": "spencernoon",
    "chris-burniske": "cburniske",
    "ryan-selkis": "twobitidiot",
    "elizabeth-stark": "starkness",
    "alex-gladstein": "gladstein",
    "jameson-lopp": "lopp",
    "anthony-pompliano": "apompliano",
    "raoul-pal": "raoulgmi",
    "willy-woo": "woonomic",
    "emin-gun-sirer": "el33th4xor",
    "illia-polosukhin": "ilblackdragon",
    "sergey-nazarov-chainlink": "sergeynazarov",
    "larry-cermak": "lawrence",
    "meltem-demirors": "meltdem",
    "don-alt": "cryptodonalt",
    "crypto-cred": "cryptocred",
    "crypto-kaleo": "cryptokaleo",
    "david-hoffman": "trustlessstate",
    "ryan-sean-adams": "ryansadams",
    "barry-silbert": "barrysilbert",
    "cameron-winklevoss": "winklevoss",
    "mariano-conti": "nanexcool",
    "defi-dad": "defidad",
    "eric-chen": "ericinjective",
    "albert-chon": "albertchon",
    "qiao-wang": "qwqiao",
    "nic-carter": "niccarter",
    "ben-zhou": "benbybit",
    "kyle-samani": "kylesamani",
    "tarun-chitra": "tarunchitra",
    "raj-gokal": "rajgokal",
    "hayden-adams": "haydenzadams",
    "robert-leshner": "rleshner",
    "katie-haun": "katiehaun",
    "jesse-walden": "jessewldn",
    "tom-schmidt": "tomhschmidt",
    "justin-drake": "drakefjustin",
    "ben-edgington": "edgingtonb",
    "sam-kazemian": "samkazemian",
    "avichal-garg": "avichal",
    "camila-russo": "camirusso",
    "evan-van-ness": "evanvanness",
    "harry-kalodner": "hkalodner",
    "karl-floersch": "karlfloersch",
    "jesse-pollak": "jessepollak",
    "ethan-buchman": "buchmaneth",
    "zaki-manian": "zmanian",
    "sandeep-nailwal": "sandeepnailwal",
    "mihailo-bjelic": "mihailo",
    "juan-benet": "juanbenet",
    "bert-miller": "bertcmiller",
    "phil-daian": "phildaian",
    "gmoney": "gmoneynft",
    "lily-liu": "lilyliu528",
    "scott-moore": "notscottmoore",
    "patrick-collison": "patrickc",
    "vlad-tenev": "vladtenev",
    "ryan-watkins": "ryanwatkins",
    "erik-voorhees": "erikvoorhees",
    "tincho-abbate": "tinchoabbate",
    "sassal": "sassal0x",
}


def norm_handle(h: str) -> str:
    return (h or "").replace("@", "").strip().lower().replace("_", "")


def load_occupied() -> set[str]:
    occupied: set[str] = {"top100", "jobs", "kol", "investors", "binance", "meow", "cobie"}
    companies = json.loads((ROOT / "content/companies-runtime.json").read_text())
    occupied |= {k.lower() for k in companies}
    investors = json.loads((ROOT / "content/investors-runtime.json").read_text())
    occupied |= {(i.get("slug") or "").lower() for i in investors if i.get("slug")}
    slug_types = json.loads((ROOT / "content/slug-types.json").read_text())
    for arr in slug_types.values():
        if isinstance(arr, list):
            occupied |= {str(x).lower() for x in arr}
    return occupied


def shorten_slugs(kols: list[dict]) -> dict[str, str]:
    one_word = re.compile(r"^[a-z0-9]{2,32}$")
    occupied = load_occupied()
    legacy: dict[str, str] = {}
    assigned: dict[str, str] = {}

    for kol in kols:
        old = kol["slug"].lower()
        pref = PREFERRED.get(old)
        if pref and one_word.match(pref) and pref not in assigned and (pref not in occupied or pref == old):
            new = pref
        elif one_word.match(old) and len(old) <= 16:
            new = old
        else:
            handle = norm_handle(kol.get("xHandle", ""))
            fn = re.sub(r"[^a-z0-9]", "", kol["name"].split()[0].lower())
            cands = []
            if one_word.match(handle) and len(handle) <= 16:
                cands.append(handle)
            if len(fn) >= 2:
                cands.append(fn)
            cands.append(old.split("-")[0])
            new = None
            for c in cands:
                if not one_word.match(c):
                    continue
                if c in assigned and assigned[c] != kol["name"]:
                    continue
                if c in occupied and c != old:
                    continue
                new = c
                break
            if not new:
                base = (handle or fn or old.split("-")[0])[:16]
                i = 1
                while True:
                    cand = (base[: max(2, 16 - len(str(i)))] + str(i)) if i > 1 else base
                    if cand not in assigned and (cand not in occupied or cand == old):
                        new = cand
                        break
                    i += 1
        assigned[new] = kol["name"]
        if new != old:
            legacy[old] = new
            occupied.discard(old)
            occupied.add(new)
        kol["slug"] = new
    return legacy


def closer(kol: dict) -> str:
    name = kol["name"].split()[0]
    kt = kol.get("kolType", "")
    if "Trading" in kt:
        return (
            f"{name} discusses charts, liquidity pockets, and event calendars; "
            "posts are general market commentary, not individualized investment advice."
        )
    if "Founder" in kt:
        return (
            f"{name} links governance forums, release notes, and hiring pages when "
            "announcing products rather than relying on unsourced rumors."
        )
    if "Investor" in kt:
        return (
            f"{name} writes about diligence on tokenomics, security reviews, and "
            "go-to-market for early teams backing on-chain products."
        )
    if "Security" in kt or "Engineering" in kt:
        return (
            f"{name} stresses reproducible exploits, audit scope limits, and secure "
            "deployment practices for contracts in production."
        )
    if "Media" in kt or "Education" in kt:
        return (
            f"{name} publishes interviews and explainers that cite filings, specs, "
            "or dashboards when summarizing upgrades and enforcement news."
        )
    if "Research" in kt:
        return (
            f"{name} states data sources and assumptions when publishing metrics threads "
            "or comparisons between chains and sectors."
        )
    return (
        f"{name} points to primary documents—repos, client releases, or official "
        "filings—when stating factual claims about protocols or policy."
    )


def main() -> None:
    kols_path = ROOT / "content/kols.json"
    runtime_path = ROOT / "content/kols-runtime.json"
    enrich_path = ROOT / "content/kol-enrichments.json"
    legacy_path = ROOT / "content/kols/legacy-slugs.json"

    kols = json.loads(kols_path.read_text())
    enrichments = json.loads(enrich_path.read_text())
    if len(enrichments) != 110:
        raise SystemExit(f"Expected 110 enrichments, got {len(enrichments)}")

    legacy = shorten_slugs(kols)
    legacy_path.parent.mkdir(exist_ok=True)
    legacy_path.write_text(json.dumps(legacy, indent=2) + "\n")
    print("slug renames", len(legacy))

    missing = []
    for kol in kols:
        key = norm_handle(kol.get("xHandle", ""))
        text = enrichments.get(key)
        if not text:
            missing.append((kol["name"], key))
            continue
        if BANNED.search(text):
            raise SystemExit(f"Banned phrasing in {kol['name']}")
        if len(text) < 400:
            extra = closer(kol)
            if extra not in text:
                text = text.rstrip() + "\n\n" + extra
        kol["description"] = text
        first = text.split("\n\n")[0]
        kol["shortDescription"] = (first[:197] + "...") if len(first) > 200 else first

    if missing:
        raise SystemExit(f"Missing enrichments: {missing}")

    out = json.dumps(kols, indent=2) + "\n"
    kols_path.write_text(out)
    runtime_path.write_text(out)

    lens = [len(k["description"]) for k in kols]
    print(
        "description avg",
        round(sum(lens) / len(lens)),
        "min",
        min(lens),
        "under400",
        sum(1 for x in lens if x < 400),
    )


if __name__ == "__main__":
    main()