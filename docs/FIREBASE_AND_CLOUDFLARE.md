# Firebase App Hosting (production)

**Hashtagweb3.com** is served on **Firebase App Hosting** (GCP project **`hashtagweb3-97583`**, backend in [`firebase.json`](../firebase.json)). Builds use [`apphosting.yaml`](../apphosting.yaml) (`npm run build`; **`OG_PRECOMPUTE=0`**, **`OG_FILL_MISSING=0`** — OG PNGs come from git via daily ingest).

The OpenNext/Cloudflare Workers build toolchain has been removed. This document's
filename is retained for existing links. The supported deployment path is Firebase
App Hosting; repository cleanup does not change domain DNS or external accounts.

## What Firebase is used for

| Layer | Role |
|-------|------|
| **App Hosting** | Next.js 15 HTML, middleware, `/api/*` route handlers |
| **Firestore** | Optional product data (rules in [`firestore.rules`](../firestore.rules)) |
| **Secret Manager** | App Hosting env via `firebase apphosting:secrets:*` |
| **Cloud Build** | Every App Hosting rollout (`npm ci` + full prebuild/build) |

Public job board, Resend broadcasts, and unsubscribe use **Resend** + **static JSON** under `content/` and `public/data/` — not Firestore for the main catalog.

LinkedIn/Threads posting uses **GitHub/Action secrets** (`LINKEDIN_ACCESS_TOKEN`, etc.), refreshed via local scripts — not production OAuth callbacks on the site.

## Connect / verify Firebase

1. [Firebase Console](https://console.firebase.google.com/) → project **`hashtagweb3-97583`**.
2. **App Hosting** → confirm backend **`web`** is connected to this repo and **`main`** (or your deploy branch). Custom domain **`hashtagweb3.com`** must be attached to **`web`**, not **`studio`**.
3. **Build → Firestore** (if used) → deploy rules: `firebase deploy --only firestore:rules`.
4. GitHub secrets: `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_SERVICE_ACCOUNT_KEY`, `RESEND_API_KEY`, `CRON_SECRET`, etc. (see `.env.example`).
5. Local: `npx tsx scripts/verify-firebase-connection.ts`.

## App Hosting secrets (Secret Manager)

GitHub Actions secrets **do not** automatically apply to App Hosting. The daily
deployment workflow runs the synchronization script below. For manual setup:

```bash
firebase login
firebase use hashtagweb3-97583
firebase apphosting:secrets:set NEXT_PUBLIC_FIREBASE_API_KEY
# … repeat for each secret in apphosting.yaml / sync script
firebase apphosting:secrets:grantaccess SECRET_NAME --backend web --project hashtagweb3-97583
```

Script: [`scripts/sync-firebase-apphosting-secrets.sh`](../scripts/sync-firebase-apphosting-secrets.sh).

## Homepage (`/`) and production backend **`web`**

**Production (Nov 2026):** `hashtagweb3.com` is served by App Hosting backend
**`web`** (`us-central1`). **`GET /`** and **`GET /jobs`** both reach Next
(`x-fah-adapter`). The legacy **`studio`** backend had a broken edge route for
`/` only (272-byte Google 404); keep the custom domain off **`studio`**.

`next.config.mjs` and middleware may still redirect `/` → `/jobs` when that
helps duplicate home URLs; optional to remove once `/` is canonical.

If **`/`** regresses: test
`https://web--hashtagweb3-97583.us-central1.hosted.app/` first, then **Domains**
in Console (domain must stay on **`web`**).

## Sitemap vs `slug-types.json` (Dec 2026 incident)

Morning deploy **run 48203229799** failed in **FAH fast prebuild** on `check-sitemap-slugs`: about **2,061** investor and KOL profile URLs were in `content/sitemap-routes.json` but missing from `content/slug-types.json`, so the gate treated them as unroutable root slugs.

**Cause:** `src/lib/sitemap-build.ts` already emitted `investorRoutes` and `kolRoutes`, but `scripts/generate-slug-types.ts` had not been updated to index `content/investors-runtime.json` and `content/kols-runtime.json`.

**Fix:** Index those catalogs in `generate-slug-types` and regenerate `slug-types.json` (commit `3c1751ef1a`).

**Prevention:** `scripts/lib/root-slug-collections.ts` lists every root `/<slug>` family that must appear in both the sitemap and slug-types. `npm run test:slug-types-sitemap-parity` runs on every PR (`check-lockfile` workflow) and in prebuild before `check-sitemap-slugs`. When you add a new root sitemap segment, extend that registry, wire `generate-slug-types.ts` and `sitemap-build.ts`, then run `npx tsx scripts/generate-slug-types.ts` and regenerate the sitemap if needed.

## Deploy flow

1. Push to **`main`**. The normal daily workflow creates the build and rollout;
   automatic Firebase rollouts are disabled.
2. App Hosting runs Cloud Build → `npm run build` (prebuild gates; OG PNGs/previews from git — see [`GCP_COST_OPTIMIZATION.md`](GCP_COST_OPTIMIZATION.md)).
3. New revision serves traffic when rollout completes.

**Note:** `[skip ci]` in commit messages skips many **GitHub Actions** workflows; it does **not** skip Firebase App Hosting when GitHub is connected to the backend.

## Cost

See [`GCP_COST_OPTIMIZATION.md`](GCP_COST_OPTIMIZATION.md) — build frequency, `OG_PRECOMPUTE`, duplicate Cloud Build rollouts, and the old **`web3-job-board-aggregator`** project.

## Runtime catalog recovery

Catalogs load from local `content/` or `public/data/` files first, then recover
through the public site URL when necessary. No Worker context or asset binding is
required. `npm run test:catalog-recovery` exercises retries, malformed responses,
request deduplication and alias isolation.
