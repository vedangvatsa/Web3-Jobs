# Resend broadcast pause

**Status (2026-12-11 UTC):** Resumed. Tracked policy `paused: false`; set GitHub
variable `RESEND_BROADCASTS_PAUSED=false` and `SES_JOB_ALERTS_ONLY=false` so CI
runs `send-resend-broadcast.ts` (Resend Daily1000 + parallel SES list).

The user requested "pause resend broadcasts untill i say further." on
2026-10-15 UTC. That pause had no expiry. Only an explicit user instruction to
resume authorizes changing it; a successful build, quota reset, retry, new day,
or scheduled run does not.

## Controls

- `scripts/lib/resend-broadcast-policy.json` records `paused: true`.
  The CLI reads this file on each invocation, relative to its helper rather than
  the shell's working directory. A missing, unreadable, or invalid policy also
  blocks sending.
- The GitHub repository variable `RESEND_BROADCASTS_PAUSED=true` gates both the
  `job-alerts` caller in `refresh-jobs-cache.yml` and the `send-job-alerts` job
  in `daily-job-alerts.yml`. The latter passes the variable to the CLI and checks
  out current `main` so reruns use its current policy.
- `daily-job-alerts.yml` may be disabled in GitHub as an extra guard during a
  pause. The primary morning path is still `job-alerts` inside
  `refresh-jobs-cache.yml`; publish workflow gates and tracked policy to `main`.

Either the tracked pause or the environment pause blocks the CLI. Setting the
environment variable to `false` cannot override `paused: true`. `--force`,
`FORCE`, `force_send`, `--dry-run`, and `--preview` cannot bypass the pause.
The CLI prints `Resend broadcasts PAUSED: skipped.` and exits 0 before importing
the sender, validating credentials, fetching jobs or contacts, creating or
sending broadcasts, or reading/writing `.resend-broadcast-*.json` receipts.

This applies to GitHub Actions, `npm run send-alerts`, and local cron using the
same checked-out script. Existing clones must receive the pause commit. Catalog
publication uses explicit output-path allowlists that exclude `scripts/lib/`;
it retains other files from current `origin/main`, including this policy.
No automation resets the policy.

Website publishing, news, Telegram, social schedules, unsubscribe handling,
suppression cleanup, and subscription deletion remain available.

## Resume only after the user explicitly asks

1. Record the user's resume instruction and its actual UTC timestamp in this
   policy/documentation, then change the tracked policy to `paused: false`.
2. Publish that change to `main` and update any local cron checkout.
3. Set the GitHub repository variable `RESEND_BROADCASTS_PAUSED=false` and clear
   any local `RESEND_BROADCASTS_PAUSED=true` override.
4. Re-enable `daily-job-alerts.yml` in GitHub.

The pause checks do not change provider quotas or bypass the existing delivery,
job-validation, contact-count, and duplicate-send checks.

## Resend Marketing Free plan (1,000 account contacts)

Daily job alerts use **Resend Broadcasts only** (`resend.broadcasts.create` with
`send: true` and `segmentId`). They never use transactional `/emails`.

| Item | Value |
|------|--------|
| Broadcast segment | **Daily1000** `d707e197-265c-4029-9f94-304b6534857b` (~1,000 subscribed) |
| Legacy General segment | `2db4b31c-7b5b-46b9-b2b1-98ae142d289b` (~5k+) — **blocked in code** |
| `RESEND_SEGMENT_ID` | GitHub secret and/or workflow default Daily1000 UUID (missing secret cannot route to General) |
| `RESEND_MIN_SEGMENT_CONTACTS` | Default **500** (workflow var; tune 500–900) |
| `RESEND_MAX_SEGMENT_CONTACTS` | Default **1000** — send aborts if subscribed count in the segment exceeds this |

**Account-level contact overage:** Marketing Free allows **1,000 contacts on the
account**, not per segment. If the Resend dashboard shows contacts far above that
(for example **148,709 / 1,000**), the account is over plan limits. Code still
targets only Daily1000 and refuses segment sizes above 1,000, but Resend may
**reject broadcasts or other marketing actions at the account level** until
**account** contact count is at or under 1,000 (trim/archive with
`scripts/resend-audience-trim.mjs` and operator review — **no mass delete without
explicit user approval**) or the plan is upgraded. Segment membership alone does
not reduce total account contacts; removing contacts from the audience does.

Resend’s public API/docs emphasize segment-scoped broadcasts; plan enforcement
for total audience size is primarily a **billing/dashboard** constraint. Treat
provider `4xx` errors mentioning contact limits as an account trim or upgrade
issue, not something `RESEND_SEGMENT_ID` alone can fix.

## Provider scheduling and verification

Code inspection on 2026-10-15 found one production broadcast entry point:
`scripts/send-resend-broadcast.ts`, called by the alerts workflow and npm script.
`src/lib/resend-daily.ts` creates broadcasts with `send: true` and no future
schedule field. The application does not schedule future provider broadcasts,
so no application-scheduled future cancellation was needed. This does not
inspect broadcasts someone may have scheduled directly in the Resend dashboard.
The duplicate-cleanup script protects a canonical receipt and is not a general
pause/cancel-all tool.

Separate GitHub `in_progress` and `queued` queries returned no runs during the
pause check. No workflow cancellation or Resend API call was required.

Offline checks:

```bash
node --test scripts/lib/resend-broadcast-policy.test.mjs scripts/news-workflow.test.mjs
```

The pause tests block network access and receipt changes while exercising the
real CLI. Do not dispatch or rerun a live workflow to test this pause.
