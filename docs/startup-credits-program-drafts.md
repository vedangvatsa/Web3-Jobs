# Startup credits — paste-ready drafts (priority programs)

Use with `docs/startup-credits-apply.md` and founder intake. Replace every `[ASK: …]` before any submit. **Do not submit without founder “go”.**

---

## Shared copy (all programs)

**Company name (display):** Hashtag Web3  
**Legal name:** `[ASK: exact ACRA name, e.g. Hashtag Web3 Pte. Ltd.]`  
**Website:** https://hashtagweb3.com  
**Founded:** 2022 — `[ASK: DD/MM/YYYY]`  
**HQ:** Singapore — `[ASK: registered address]`  
**UEN:** `[ASK]`  
**Founder:** Vedang Vatsa · `[ASK: title, e.g. Founder & CEO]`  
**Email:** vedang@hashtagweb3.com  
**Phone:** `[ASK: +country code]`  
**LinkedIn (founder):** https://linkedin.com/in/vedangvatsa  
**LinkedIn (company):** https://linkedin.com/company/hashtagweb3  
**Funding:** Bootstrapped, $0 raised, no institutional investors or accelerators (reconfirm if changed)  
**Team size:** 1 (solo founder)  
**Revenue:** Yes — `[ASK: $/month or $/year ballpark]`  
**Prior startup credits (Azure, GCP, AWS, etc.):** `[ASK: none / list]`  
**Card for verification:** Founder will add when authorized  

**One-liner:** Hashtag Web3 operates a Web3-focused job board at hashtagweb3.com, connecting blockchain companies and job seekers with listings and hiring resources.

**Description (2–3 sentences):** Hashtag Web3 is a privately held software company incorporated in Singapore in 2022. We build hashtagweb3.com, a job board and career platform for Web3 hiring: searchable job listings, company profiles, events, and career content. `[ASK: add traction line — Telegram channel URL + subscriber count only if still accurate and approved.]`

**Product type:** B2B/B2C software — we own and operate the product (not an agency). We do not operate cryptocurrency mining.

**Current production stack (truthful disclosure):** Next.js on Firebase App Hosting (GCP project `hashtagweb3-97583`), Firestore, PostHog analytics, Resend for transactional email.

---

## 1. Microsoft for Startups (~$150k Azure)

**Apply:** https://www.microsoft.com/en-us/startups  
**FYI slug:** `microsoft-for-startups` — milestone path ($200 signup, $5k after business verification within 90 days, up to $150k with sustained workloads).

| Field | Draft |
|-------|--------|
| Company / product | Hashtag Web3 — Web3 job board at hashtagweb3.com (software we own). |
| For-profit, privately held | Yes |
| Country | Singapore |
| Crypto mining | No |
| Funding raised | $0 |
| Azure credits received to date | `[ASK: amount or none]` |
| Planned Azure use | `[ASK: e.g. staging, ML experiments, backup region — be specific + estimated $/month]` |
| Login | Vedang Microsoft account — `[ASK: which email]` |

**Free text — “What does your company do?”**  
Paste **Description** block above.

**Free text — “How will you use Azure?”**  
`[ASK: 3–5 sentences tying workloads to job board — e.g. compute for indexing, analytics pipelines, test environments. Avoid mining/blockchain consensus claims.]`

**Eligibility bundle (paste if form uses checkboxes / free text):**

```
Software product we own: Yes. Consultancy/agency/mining: No.
Privately held for-profit, HQ Singapore, bootstrapped $0, not Series C+.
Lifetime Azure startup credits to date: [ASK: none / amount]
Investor referral code: none (self-serve)
Current production: Firebase App Hosting on GCP (hashtagweb3-97583); planned Azure: [ASK]
```

---

## 2. Mixpanel for Startups (~$145k)

**Apply:** https://mixpanel.com/startups/ (site may also link `mixpanel.com/startups-apply` — use the URL on the live form; `/grants` catalog uses the `-apply` path)

| Field | Draft |
|-------|--------|
| Founded | 2022 |
| Funding | ≤ $8M ($0 bootstrapped) |
| Referral | I was not referred |
| Prior Mixpanel paid plan | `[ASK: confirm never on paid Mixpanel]` |
| Other analytics | PostHog in production today — disclose if asked; applying for product analytics / funnel work on Mixpanel |
| Use case | Funnels and retention for job search, listing views, apply/outbound clicks, employer flows |

**Use case narrative (paste):**  
We want to measure how candidates and employers move through hashtagweb3.com: discovery (search and categories), job detail views, outbound applications, and return visits. Mixpanel would help us prioritize product work on search quality and listing engagement. We run PostHog today for baseline analytics; we have not used a paid Mixpanel plan.

**Browser note:** Eligibility certification checked; **Enroll not clicked** as of 2026-12-05.

---

## 3. BytePlus AI Startups / V-Start (~$100k)

**Apply:** https://www.byteplus.com/en/contact-us/vstart  

| Field | Draft |
|-------|--------|
| Industry | Web3 / career technology |
| Stage | Bootstrapped, revenue-generating |
| Innovation | Hiring data and discovery at scale for Web3 roles on hashtagweb3.com |
| HQ | Singapore |
| Primary user geographies | `[ASK: e.g. global remote, US, EU, APAC mix]` |
| AI / data angle | `[ASK: optional — e.g. search ranking, role classification, content tooling; no invented ML metrics]` |

**Pitch (paste):**  
Hashtag Web3 is a Singapore-based software company (2022) operating hashtagweb3.com, a dedicated job board for Web3 hiring. We aggregate and present blockchain and crypto-native job listings and company context for candidates and recruiting teams. BytePlus Web3/cloud focus aligns with our need for scalable infrastructure and data/AI services as we grow listing coverage and search quality.

---

## After these three

See priority queue in `startup-credits-apply.md`: Retool, Civo, Grafana, Notion (~$12k direct).

**Notion for Startups (~$12k):** https://www.notion.com/startups — new non-paying customer; vedang@hashtagweb3.com is a valid work domain; use only if not already on a paid Notion plan.

Refresh deal URLs and values: `npm run fetch:startupcredits-deals` (`--json` for summary only).