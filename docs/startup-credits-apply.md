# Hashtag Web3 — startup credits application pack

Playbook: [startupcredits.fyi/apply.md](https://startupcredits.fyi/apply.md). Machine-readable catalog: `.cache/startupcredits-deals.json` (refresh: `npm run fetch:startupcredits-deals`). Paste-ready Microsoft / Mixpanel / BytePlus blocks: [`startup-credits-program-drafts.md`](./startup-credits-program-drafts.md). This track is **application intake and form drafts**, not the `grants.json` FYI import (`/grants` URLs may differ; use each program’s official apply link in the drafts).

## Do not submit until founder approves

No program forms may be **submitted** without Vedang’s explicit **go** after reviewing a single summary of every filled application. Filling drafts in the browser is OK only when authorized. Never invent investors, revenue, MAU, or eligibility the founder has not confirmed.

---

## Confirmed intake (2026-12-05)

| Item | Value |
|------|--------|
| Brand / working legal name | Hashtag Web3 |
| Product | Web3 job board — [hashtagweb3.com](https://hashtagweb3.com) |
| HQ | Singapore, founded **2022** (exact date still needed) |
| Founder | Vedang Vatsa · vedang@hashtagweb3.com · [LinkedIn](https://linkedin.com/in/vedangvatsa) |
| Funding | **$0 bootstrapped** (founder-selected; keep unless corrected) |
| Team | **Solo founder** |
| Revenue | **Some revenue** (amount/range still needed) |
| Investors / accelerators | **None assumed** — confirm none |
| Prior startup credits | **None** |
| Card on file for verification | **Yes** |
| Telegram on application forms | **Yes** (~60k subscribers OK if accurate) |
| Telegram URLs | [t.me/web3hiring](https://t.me/web3hiring) (job alerts); [t.me/hashtagweb3](https://t.me/hashtagweb3) |
| Social | [LinkedIn company](https://linkedin.com/company/hashtagweb3) · [@hashtag_web3](https://x.com/hashtag_web3) |
| Production stack (repo) | Firebase App Hosting (GCP `hashtagweb3-97583`), PostHog, Resend — see tech table below |

**Browser status (parent session):** Mixpanel startups page partially drafted (referral = not referred, eligibility cert checked); **Enroll not clicked**. Microsoft Azure sign-in started; **nothing submitted**.

---

## Gaps checklist

### Still blocking most forms

- [ ] Founder phone (+country code)
- [ ] Exact legal entity name (e.g. `Hashtag Web3 Pte. Ltd.`)
- [ ] Singapore **UEN** + registered address
- [ ] Exact incorporation date (DD/MM/YYYY)
- [ ] Revenue ballpark ($/mo or $/yr) for “some revenue”
- [ ] Monthly cloud + SaaS spend today and 12‑month estimate (GCP/Firebase primary)
- [ ] Which Telegram channel counts as **~60k** (confirm `web3hiring` vs `hashtagweb3`)
- [ ] PostHog billing tier (free vs paid usage-based)
- [ ] Existing accounts: Azure, GCP/Firebase billing, AWS, Mixpanel, Grafana
- [ ] Lifetime Azure / GCP startup credits ever received (expect none — confirm)
- [ ] Founder title on record (e.g. Founder & CEO)
- [ ] Approved one-liner and 2–3 sentence blurb if different from drafts below
- [ ] Explicit OK to **fill** forms with vedang@hashtagweb3.com (submit still requires **go**)

### Confirmed / low risk

- [x] $0 funding, solo team, no prior credits (reconfirm if anything changed)
- [x] OK to add verification cards
- [x] OK to cite ~60k Telegram on forms **if still accurate**

### Nice-to-have

- LinkedIn company URL (often requested)
- GitHub org URL
- Short validation narrative (customers, pilots) without invented metrics

---

## Tech inference (from Web3-Jobs repo)

| Service | Evidence | Credit implication |
|---------|----------|-------------------|
| **GCP / Firebase App Hosting** | `apphosting.yaml`, `firebase.json`, `docs/FIREBASE_AND_CLOUDFLARE.md` | Primary host. **Google for Startups Cloud** (~$350k) is **partner path** in deals.json — separate from this direct-only shortlist. |
| **Firestore / Firebase Admin** | `firebase.json`, `src/lib/firebase-admin-server.ts` | GCP footprint beyond hosting. |
| **PostHog** | `posthog-js`, `src/lib/posthog.ts`, `PostHogInit` in `layout.tsx`, CSP to `us.i.posthog.com` | Production analytics. **PostHog for Startups**: likely **ineligible** (2022 incorporation ≈ 4 years; program expects young company + paid usage plan — confirm tier). |
| **Resend** | `apphosting.yaml`, `FIREBASE_AND_CLOUDFLARE.md` | Email; no strong direct-only Resend deal without YC/partner. |
| **Next.js 15** | Firebase docs | Software product, not agency. |
| **Cloudflare Workers** | Removed per `FIREBASE_AND_CLOUDFLARE.md` | Not current host; CF startup tiers mostly partner-gated in deals.json. |
| **Mixpanel** | Not in application `src/` | Likely **new customer** if never on a **paid** Mixpanel plan. |

---

## Shortlist — top 25 direct apply (`requiresPartner: false`)

Ranked by `valueUsd` in deals.json (281 deals, **180** direct as of 2026-12-05). Rows reflect **Hashtag Web3** fit: Singapore software job board, bootstrapped, no investor assumed. Poor AI/voice-only fits kept for catalog completeness; **prioritized queue is narrower** (see bottom).

| # | Program | Max USD | Apply | Fit | Flag |
|---|---------|--------:|-------|-----|------|
| 1 | Microsoft for Startups | 150,000 | [microsoft.com/startups](https://www.microsoft.com/en-us/startups) | Azure for owned software; SG in Azure regions | Business verification 90d; card; milestone credits; no crypto mining |
| 2 | Mixpanel for Startups | 145,000 | [mixpanel.com/startups](https://mixpanel.com/startups/) | Analytics; not Mixpanel in repo | Never on **paid** Mixpanel; data within 90d |
| 3 | Akamai Cloud Rise | 120,000 | [akamai.com/.../rise](https://www.akamai.com/cloud/start-ups/rise) | Second cloud | Needs employees, users, revenue, **or** VC; discovery call |
| 4 | Backblaze Flamethrower | 100,000 | [backblaze.com/flamethrower](https://www.backblaze.com/flamethrower) | Bootstrapped OK | Storage-heavy bias; weak for job board |
| 5 | BytePlus AI Startups | 100,000 | [byteplus.com/.../vstart](https://www.byteplus.com/en/contact-us/vstart) | **Web3** in focus areas | Region/terms vague |
| 6 | Daytona for Startups | 100,000 | [daytona.io/startups](https://www.daytona.io/startups) | Dev sandboxes | AI/agent angle |
| 7 | Deepgram for Startups | 100,000 | [deepgram.com/startup-program](https://deepgram.com/startup-program) | Low direct tier ~$1k | Voice AI mismatch |
| 8 | Grafana Labs Startup | 100,000 | [Grafana blog + Typeform](https://grafana.com/blog/grafana-labs-startup-program/) | Observability | Reference customer; new Grafana Cloud |
| 9 | IONOS CLOUD Startup | 100,000 | [cloud.ionos.com/startup-program](https://cloud.ionos.com/startup-program) | Secondary cloud, MVP live | Founded &lt;5y; not current customer |
| 10 | Kong for Startups | 100,000 | [konghq.com/.../startup-program](https://konghq.com/solutions/startup-program) | API gateway at scale | AI/API framing |
| 11 | PyAI for Startups | 100,000 | [pyai.com/startups](https://pyai.com/startups) | Voice AI credits | Stretch unless product uses voice |
| 12 | TiDB AI Startup | 100,000 | [pingcap.com/.../tidb-ai-startup-program](https://www.pingcap.com/tidb-ai-startup-program/) | DB at scale | AI/infra tilt |
| 13 | Confidence (Spotify) | 75,000 | [confidence.spotify.com/pricing](https://confidence.spotify.com/pricing) | Feature flags | Niche vs Statsig |
| 14 | Vonage for Startups | 75,000 | [developer.vonage.com/en/startups](https://developer.vonage.com/en/startups) | Comms APIs | Needs comms product story |
| 15 | Devin for Startups | 65,000 | [devin.ai/startups](https://devin.ai/startups) | AI dev agent credits | **New in raw top-25 vs Dec 4 ordering**; AI-centric |
| 16 | Oracle Startup Growth Engine | 60,000 | [oracle.com/uk/.../startup-growth-engine](https://www.oracle.com/uk/artificial-intelligence/startup-growth-engine/) | OCI if multi-cloud | **EMEA pages**; SG eligibility unclear |
| 17 | Retool for Startups | 60,000 | [retool.com/startups](https://retool.com/startups) | Internal ops | Bootstrapped OK; new paid plan |
| 18 | Civo Startup | 50,000 | [civo.com/startup-program](https://www.civo.com/startup-program) | K8s | Tier assigned on review |
| 19 | PostHog for Startups | 50,000 | [posthog.com](https://posthog.com/) | Already on PostHog | **Likely skip** (age + existing customer) |
| 20 | Speechmatics Startup | 50,000 | (see deals.json `applyUrl`) | Speech-to-text | Voice mismatch |
| 21 | Statsig Startup | 50,000 | [statsig.com/startups](https://www.statsig.com/startups) | Flags/experiments | Prefers ~25k+ MAU |
| 22 | Together AI Accelerator | 50,000 | (see deals.json) | Model hosting | AI-centric |
| 23 | Firecrawl for Startups | 30,000 | [firecrawl.dev/startups](https://www.firecrawl.dev/startups) | Crawl for ingestion | Paid annual plan first |
| 24 | Resemble AI Builder's Grant | 30,000 | (see deals.json) | Voice AI | Poor fit |
| 25 | Runware Startup | 30,000 | (see deals.json) | Image/gen AI | Poor fit |

### Excluded from pursuit (high value or common traps)

| Program | Why |
|---------|-----|
| Google Cloud for Startups (~$350k) | `requiresPartner: true`; already on Firebase/GCP — check duplicate credits separately |
| Cloudflare for Startups | Partner-gated for large tiers; site not on CF Workers |
| AWS Activate | Partner-gated in deals.json |
| Vercel / GitLab startups | Partner or self-funded exclusions |
| CircleCI | VC or $500k+ proof |
| E2B | Founded &lt;3 years |
| PostHog for Startups | Age + already integrated |

### deals.json delta vs 2026-12-04 report

- Catalog: **281** deals (**180** direct); prior pass cited 280 / 179.
- **Value-ranked** top 25: **Devin** at #15; **PostHog / Speechmatics / Together** enter slots 19–22; **Neo4j / Nimble / Bright Data** drop out of the raw top 25 only.
- **Curated attack order for Hashtag Web3 unchanged:** Microsoft → Mixpanel → BytePlus → Retool → Civo → Grafana → Notion ($12k, direct — below top 25).

---

## Draft answers — top 10 programs

Shared fields: use **Confirmed intake**; replace `[ASK: …]` before submit.

**One-liner:** Hashtag Web3 operates a Web3-focused job board at hashtagweb3.com, connecting blockchain companies and job seekers with listings and hiring resources.

**Long (2–3 sentences):** Hashtag Web3 is a privately held software company incorporated in Singapore in 2022. We build hashtagweb3.com, a job board and career platform for Web3 hiring: listings, company profiles, and career content. [ADD: verified traction sentence — Telegram URL and subscriber count only if still accurate.]

| Program | Key answers |
|---------|-------------|
| **1. Microsoft** | Product: Web3 job board we own. For-profit, privately held, Singapore. **No** crypto mining. Bootstrapped $0. Azure credits to date: `[ASK]`. Planned Azure: `[ASK workloads + $/mo]`. Card: founder will add. |
| **2. Mixpanel** | Founded 2022. Funding ≤$8M ($0). **Never on paid Mixpanel** `[confirm]`. Referral: **I was not referred.** Use case: funnels for search, listings, outbound apply clicks. Note PostHog in prod separately. |
| **3. Akamai Rise** | Age &lt;7y. Traction: `[ASK: employees / users / revenue / VC — pick one true]`. Not Akamai customer. New commercial account + card. Explain why Akamai alongside Firebase. |
| **4. BytePlus** | Industry: Web3 / career tech. Round: bootstrapped. Innovation: Web3 hiring data at scale on hashtagweb3.com. HQ Singapore; user geos `[ASK]`. |
| **5. Grafana** | Not Grafana Cloud customer `[confirm]`. Use case: metrics/logs for Next.js on Firebase App Hosting. Employees: 1. Funding: $0. Reference customer: `[ASK yes/no]`. |
| **6. IONOS** | Founded 2022 `[exact date]`. Live MVP: hashtagweb3.com. Not IONOS customer. B2B/B2C software job board. |
| **7. Retool** | Bootstrapped &lt;$10M. Founded 2022. New customer. Use case: internal tools for job/company data review and ops. Plan: Team or Business monthly `[ASK]`. |
| **8. Oracle Growth Engine** | Singapore entity. Product: Web3 job board. Validation: `[ASK factual pilots/users]`. OCI workload: `[ASK]`. Not public sector. UBO/diligence: `[ASK]`. |
| **9. Civo** | Bootstrapped. K8s use case: `[ASK]`. Industry: Internet / Web3 hiring. |
| **10. Statsig** | Founded 2022; funding $0. MAU: `[ASK if known]`. Flags/experiments on search UX; PostHog overlap — disclose if asked. |

---

## Recommended priority (after gaps closed)

1. **Microsoft for Startups** ($150k Azure) — largest direct offer; needs UEN, address, card, login.
2. **Mixpanel for Startups** ($145k) — strong if never paid Mixpanel; draft already started.
3. **BytePlus** ($100k) — explicit Web3 focus.
4. **Retool** ($60k) — bootstrapped-friendly internal ops.
5. **Civo** ($50k) — optional second cloud experiment.
6. **Grafana** ($100k) — if adopting Grafana Cloud for observability.
7. **Notion for Startups** (~$12k) — quick win if eligible; see deals.json.

Separate track: **Google Cloud / Cloudflare / AWS** partner programs if Vedang accepts affiliate/VC paths and confirms no prior credit redemption.

---

## Next human steps

1. Vedang completes **Gaps checklist** (use `startup-credits-founder-intake-template.md`).
2. Agent or founder finishes Microsoft + Mixpanel browser drafts; pause at login/2FA/captcha.
3. One **pre-submit summary** for all filled forms.
4. Founder replies **go** to submit, or edits drafts first.

*Last updated: 2026-12-05. Subagent c98ebea3 (2026-12-04) + parent session intake merged.*