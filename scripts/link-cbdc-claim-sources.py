#!/usr/bin/env python3
"""Attach source hyperlinks to CBDC claim sentences. Does not invent URLs."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANUAL_PATH = ROOT / "content/cbdc-manual-intros.json"
CATALOG_PATH = ROOT / "content/cbdc-catalog.json"

MD_LINK = re.compile(r"\[[^\]]+\]\(https?://[^)]+\)")

# Claim phrase -> source used for that sentence.
PHRASES: dict[str, list[tuple[str, str]]] = {
    "singapore-cbdc": [
        (
            "S$100 million of four-week tokenised MAS Bills on 6 November 2026",
            "https://www.mas.gov.sg/news/media-releases/2026/mas-announces-successful-issuance-of-tokenised-mas-bills-on-the-singapore-dollar-test-network",
        ),
    ],
    "dirham": [
        (
            "11 November 2025",
            "https://mof.gov.ae/en/news/ministry-of-finance-and-dubai-finance-conduct-first-government-transaction-using-digital-dirham/",
        ),
        (
            "Jisr platform",
            "https://centralbank.ae/media/5ajcsa4w/cbuae-expands-global-digital-payments-collaboration-as-the-central-bank-of-azerbaijan-joins-the-jisr-platform-en.pdf",
        ),
    ],
    "honduras": [
        (
            "16 November 2026",
            "https://thepaypers.com/crypto-web3-and-cbdc/news/central-bank-of-honduras-cosmos-labs-and-peersyst-to-explore-cbdc",
        ),
    ],
    "egypt": [
        (
            "2024-2030 government strategy document",
            "https://www.egyptindependent.com/egypt-aims-to-launch-digital-currency-by-2030/",
        ),
    ],
    "digital-ngultrum": [
        (
            "85 percent financial inclusion by 2023",
            "https://ripple.com/ripple-press/royal-monetary-authority-of-bhutan-ripple-partner-to-pilot-cbdc-using-private-blockchain/",
        ),
    ],
    "south-korea": [
        (
            "81,000 wallets",
            "https://www.ajupress.com/view/20260720112055510",
        ),
    ],
    "hangang": [
        (
            "first half of 2027",
            "https://biz.heraldcorp.com/article/10956359",
        ),
    ],
    "digital-yen": [
        (
            "8 October 2026 liaison meeting",
            "https://www.mof.go.jp/about_mof/councils/meeting_of_cbdcre/20261008_agenda.pdf",
        ),
    ],
    "e-cedi": [
        (
            "Governor Johnson Pandit Asiama said in May 2026",
            "https://www.bog.gov.gh/wp-content/uploads/2026/05/Keynote-Address-by-Governor-Dr-Johnson-Pandit-Asiama-at-the-10th-Ghana-CEO-Summit-and-Expo-290526.pdf",
        ),
    ],
    "e-franc-rwanda": [
        (
            "27 February 2026",
            "https://english.news.cn/20260227/3e1174c307304295938e3441151b66ce/c.html",
        ),
    ],
    "norway": [
        (
            "24 March 2026",
            "https://www.norges-bank.no/en/news-events/news/News-items/2026/26-03-23-cbdc/",
        ),
    ],
    "digital-dollar": [
        (
            "Executive Order 14178 of 23 January 2025",
            "https://www.federalregister.gov/documents/2025/01/31/2025-01794/strengthening-american-leadership-in-digital-financial-technology",
        ),
    ],
    "hamilton": [
        (
            "Executive Order 14178 of 23 January 2025",
            "https://www.federalregister.gov/documents/2025/01/31/2025-01794/strengthening-american-leadership-in-digital-financial-technology",
        ),
    ],
    "thailand": [
        (
            "no plans to issue a retail CBDC for general use",
            "https://www.bot.or.th/en/financial-innovation/digital-finance/central-bank-digital-currency-tokenization-emerging-payment-technologies/central-bank-digital-currency.html",
        ),
    ],
    "ensembletx": [
        (
            "2 November 2026",
            "https://www.hkma.gov.hk/eng/news-and-media/press-releases/2026/11/20261102-5/",
        ),
    ],
    "hungary": [
        (
            "March 2025 white paper",
            "https://www.mnb.hu/letoltes/student-safe-white-paper-final-20250303-en.pdf",
        ),
    ],
    "helvetia": [
        (
            "24 November 2026",
            "https://www.snb.ch/en/publications/communication/press-releases/2026/pre_20261124_2",
        ),
    ],
    "e-hkd": [
        (
            "Project Ensemble and Ensemble TX",
            "https://www.hkma.gov.hk/eng/news-and-media/press-releases/2026/11/20261102-5/",
        ),
    ],
    "digital-rupee": [
        (
            "UPI already handles instant household payments",
            "https://www.npci.org.in/what-we-do/upi/product-overview",
        ),
    ],
    "garuda": [
        (
            "13 December 2024",
            "https://www.bi.go.id/en/rupiah/digital-rupiah/default.aspx",
        ),
        (
            "27 November 2026 annual meeting",
            "https://www.bi.go.id/en/publikasi/ruang-media/news-release/Pages/sp_2825726.aspx",
        ),
    ],
    "digital-rupiah": [
        (
            "27 November 2026 annual meeting",
            "https://www.bi.go.id/en/publikasi/ruang-media/news-release/Pages/sp_2825726.aspx",
        ),
    ],
    "wholesale-euro": [
        (
            "21 September 2026 Pontes",
            "https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr260921~e754847a7b.en.html",
        ),
    ],
    "pontes": [
        (
            "Eighteen early adopters",
            "https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr260921~e754847a7b.en.html",
        ),
    ],
    "project-agora": [
        (
            "27 May 2026 BIS note",
            "https://www.bis.org/project/agora",
        ),
    ],
    "digital-tenge": [
        (
            "29 April 2026",
            "https://cdb.kz/sistema/pravovaya-baza/ob-utverzhdenii-pravil-vypuska-obrashcheniya-i-pogasheniya-tsifrovykh-tenge-postanovlenie-42/",
        ),
    ],
    "denmark": [
        (
            "Danmarks Nationalbank",
            "https://www.nationalbanken.dk/en/what-we-do/safe-and-efficient-payments/money-in-the-future-new-digital-opportunities",
        ),
    ],
    "dcash": [
        (
            "12 January 2024",
            "https://www.eccb-centralbank.org/news/communique-of-the-112th-meeting-of-the-eccb-monetary-council",
        ),
    ],
}

ANNOUNCEMENT_PATCH: dict[str, str] = {
    "denmark": "https://www.nationalbanken.dk/en/what-we-do/safe-and-efficient-payments/money-in-the-future-new-digital-opportunities",
    "digital-tenge": "https://cdb.kz/sistema/pravovaya-baza/ob-utverzhdenii-pravil-vypuska-obrashcheniya-i-pogasheniya-tsifrovykh-tenge-postanovlenie-42/",
}


def first_http(raw: str | None) -> str | None:
    if not raw:
        return None
    first = raw.strip().split()[0]
    if first.startswith("http://") or first.startswith("https://"):
        return first
    return None


def inside_link(text: str, index: int) -> bool:
    before = text[:index]
    return before.rfind("[") > before.rfind("](")


def wrap_once(text: str, phrase: str, url: str) -> str:
    if not phrase or len(phrase) < 4 or not url:
        return text
    if url in text:
        return text
    start = 0
    lower = text.lower()
    needle = phrase.lower()
    while True:
        idx = lower.find(needle, start)
        if idx < 0:
            return text
        if not inside_link(text, idx):
            found = text[idx : idx + len(phrase)]
            return f"{text[:idx]}[{found}]({url}){text[idx + len(phrase):]}"
        start = idx + len(phrase)


def phrase_candidates(row: dict) -> list[str]:
    out: list[str] = []

    def add(value: str | None) -> None:
        s = (value or "").strip()
        if len(s) >= 4 and not re.match(r"^digital currency$", s, re.I):
            out.append(s)

    for key in ("digitalCurrency", "centralBank", "country"):
        raw = (row.get(key) or "").strip()
        if not raw:
            continue
        add(raw)
        add(re.sub(r"^The\s+", "", raw, flags=re.I))
        no_paren = re.sub(r"\s*\([^)]*\)", "", raw).strip()
        add(no_paren)
        add(re.sub(r"^The\s+", "", no_paren, flags=re.I))
        add(raw.replace("-", " "))
        add(re.sub(r"\s+\d+(?:\.\d+)?$", "", raw))
    return sorted(dict.fromkeys(out), key=len, reverse=True)


def first_title_run(text: str) -> str | None:
    match = re.search(
        r"\b((?:The\s+)?[A-Z][A-Za-z]+(?:\s+(?:of|and|the|de|del|da|des|van)\s+[A-Z][A-Za-z]+|\s+[A-Z][A-Za-z]+){1,6})",
        text,
    )
    if not match:
        return None
    phrase = match.group(1).strip()
    return phrase if len(phrase) >= 8 else None


def cite_fallback(text: str, row: dict) -> str:
    url = first_http(row.get("announcementLink")) or first_http(row.get("whitepaperLink"))
    if not url:
        return text
    phrases = phrase_candidates(row)
    parts = re.split(r"\n\n+", text)
    cited_any = False
    out = []
    for part in parts:
        if part.startswith("## ") or MD_LINK.search(part):
            out.append(part)
            continue
        next_part = part
        for phrase in phrases:
            wrapped = wrap_once(next_part, phrase, url)
            if wrapped != next_part:
                next_part = wrapped
                cited_any = True
                break
        if next_part == part:
            title = first_title_run(part)
            if title:
                wrapped = wrap_once(next_part, title, url)
                if wrapped != next_part:
                    next_part = wrapped
                    cited_any = True
        out.append(next_part)
    if cited_any:
        return "\n\n".join(out)
    for phrase in phrases:
        wrapped = wrap_once(text, phrase, url)
        if wrapped != text:
            return wrapped
    title = first_title_run(text)
    if title:
        return wrap_once(text, title, url)
    return text


def main() -> None:
    manuals = json.loads(MANUAL_PATH.read_text())
    catalog = json.loads(CATALOG_PATH.read_text())
    by_slug = {row["slug"]: row for row in catalog}

    phrase_hits = 0
    fallback_hits = 0
    for slug, text in list(manuals.items()):
        if slug not in by_slug:
            continue
        row = by_slug[slug]
        if slug in ANNOUNCEMENT_PATCH:
            row["announcementLink"] = ANNOUNCEMENT_PATCH[slug]
        updated = re.sub(
            r"\s*The announcement link on this page is the MAS media release\.?",
            "",
            text,
        )
        for phrase, url in PHRASES.get(slug, []):
            before = updated
            updated = wrap_once(updated, phrase, url)
            if updated != before:
                phrase_hits += 1
        if not MD_LINK.search(updated):
            after = cite_fallback(updated, row)
            if after != updated:
                fallback_hits += 1
                updated = after
        manuals[slug] = updated
        row["goals"] = updated

    MANUAL_PATH.write_text(json.dumps(manuals, indent=2, ensure_ascii=False) + "\n")
    CATALOG_PATH.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
    print(f"Phrase links added {phrase_hits}; fallback links {fallback_hits}")


if __name__ == "__main__":
    main()
