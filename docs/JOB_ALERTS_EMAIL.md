# Job Alert Email System Setup

## Overview
Daily job alerts go out as a **Resend broadcast** to the **Daily1000** segment, and **in parallel** as individual **AWS SES** messages to a **separate recipient list** (same HTML/text, different audience).

**Production path:** `.github/workflows/daily-job-alerts.yml` → `npx tsx scripts/send-resend-broadcast.ts`  
**Local / manual:** `npm run send-alerts` (same script)  
**Unsubscribe:** `/api/email/unsubscribe?token=...` (Resend merge tag on broadcasts; SES uses signed URLs in the body plus `List-Unsubscribe` / one-click headers). Opt-outs are recorded for the **SES parallel list** in `.ses-job-alerts-suppressions.json` (gitignored) and on the **SES account suppression list** so CI and production never send again, even when the address is not a Resend contact.

**Bounces / complaints:** SES publishes events on configuration set `hashtag-transactional-10k` (optional SNS). Webhook `POST /api/email/ses-sns` permanently suppresses hard bounces and complaints the same way. Before each send, `sync-ses-account-suppressions.ts` / runtime sync merges the SES account list into the local file; `ses-job-alerts-guards.ts` filters that set before every recipient send.

### Parallel SES list

| Channel | Audience |
|---------|----------|
| Resend | `RESEND_SEGMENT_ID` → Daily1000 only |
| SES | `config/ses-job-alerts-recipients.txt` (gitignored, one email per line) and/or `SES_JOB_ALERTS_RECIPIENTS` |

Copy `config/ses-job-alerts-recipients.example.txt` → `config/ses-job-alerts-recipients.txt`. The cleaned Gravatar list is **8,458** addresses; default `SES_JOB_ALERTS_MAX_RECIPIENTS` is **8500** (under `SES_DAILY_CAP` 10k). Never commit the real list to git.

```bash
SES_JOB_ALERTS_MAX_RECIPIENTS=8500
SES_JOB_ALERTS_RECIPIENTS_FILE=config/ses-job-alerts-recipients.txt
EMAIL_FROM="Alex from Hashtag Web3 <alex@hi.hashtagweb3.com>"
SES_CONFIGURATION_SET=hashtag-transactional-10k
AWS_REGION=ap-southeast-2
```

**Resend paused, SES only:** `npm run send-ses-alerts -- --dry-run` or set `SES_JOB_ALERTS_ONLY=true` / repository variable `SES_JOB_ALERTS_ONLY=true` so morning CI uses `send-ses-job-alerts.ts` without Resend.

**Resend + SES (default when unpaused):** `RESEND_BROADCASTS_PAUSED=false`, `SES_JOB_ALERTS_ONLY=false`, and `scripts/lib/resend-broadcast-policy.json` with `"paused": false`. Morning CI runs `send-resend-broadcast.ts`, which sends one Resend broadcast to Daily1000 and the same body via SES to the parallel list (~8k).

If no SES list is configured, parallel SES is skipped (Resend-only run still works when unpaused).

### GitHub Actions secrets / variables

| Name | Required for SES | Notes |
|------|------------------|--------|
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | Yes | SES send, suppression sync, optional S3 recipient fetch |
| `CRON_SECRET` | Yes | Unsubscribe URL signing (same value as production / Firebase `CRON_SECRET` if used) |
| `SES_JOB_ALERTS_RECIPIENTS_S3_URI` (variable) | **Yes (CI)** | `s3://hashtagweb3-ses-private/ses-job-alerts/recipients.txt.gz` — private bucket `ap-southeast-2` |
| `SES_JOB_ALERTS_RECIPIENTS` | Optional | Local/small tests only — never the full 8k list in Actions |
| `RESEND_BROADCASTS_PAUSED` (variable) | Yes (gating) | `true` skips Resend; must be `false` to allow broadcasts (policy file must also be unpaused) |
| `SES_JOB_ALERTS_ONLY` (variable) | When Resend paused | `true` runs SES-only path; `false` with Resend unpaused runs **parallel** Resend + SES |
| `RESEND_MIN_SEGMENT_CONTACTS` / `RESEND_MAX_SEGMENT_CONTACTS` (variables) | Resend | Defaults `500` / `1000`; abort if Daily1000 count is outside range |
| `SES_JOB_ALERTS_MAX_RECIPIENTS` (variable) | Optional | Default `8500` |

`daily-job-alerts.yml` runs `node scripts/assemble-ses-job-alerts-recipients.mjs`, which downloads the gzip object from `SES_JOB_ALERTS_RECIPIENTS_S3_URI` into gitignored `config/ses-job-alerts-recipients.txt`. `ses-job-alerts-guards.ts` can pull the same object when the file is missing locally.

#### One-time: upload recipient list to S3

From repo root with AWS CLI credentials (`export AWS_REGION=ap-southeast-2`):

```bash
node scripts/upload-ses-job-alerts-recipients-s3.mjs
gh variable set SES_JOB_ALERTS_RECIPIENTS_S3_URI \
  --body "s3://hashtagweb3-ses-private/ses-job-alerts/recipients.txt.gz"
```

Re-run the upload script whenever you refresh `config/ses-job-alerts-recipients.txt` locally.

Local dry-run of assembly logic:

```bash
node --test scripts/test-ses-job-alerts-recipients-ci.mjs
node scripts/assemble-ses-job-alerts-recipients.mjs --dry-run
```

#### IAM policy for GitHub Actions (CI user)

IAM user **`github-actions-web3-jobs-ses`** — access keys in GitHub secrets `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`. Minimal policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "SesJobAlerts",
      "Effect": "Allow",
      "Action": [
        "ses:SendEmail",
        "ses:SendRawEmail",
        "sesv2:SendEmail",
        "ses:ListSuppressedDestinations",
        "sesv2:GetAccount",
        "sesv2:ListSuppressedDestinations",
        "sesv2:PutSuppressedDestination",
        "sesv2:DeleteSuppressedDestination"
      ],
      "Resource": "*"
    },
    {
      "Sid": "ReadRecipientList",
      "Effect": "Allow",
      "Action": ["s3:GetObject"],
      "Resource": "arn:aws:s3:::hashtagweb3-ses-private/*"
    }
  ]
}
```

If AWS keys are not on disk locally, create the user in IAM console, paste the two keys into **Settings → Secrets and variables → Actions** for `vedangvatsa/Web3-Jobs`, and set `CRON_SECRET` from Firebase App Hosting / your production unsubscribe signing secret (or generate a new 32+ byte value and mirror it everywhere that verifies tokens).

Workflow restores `.ses-job-alerts-suppressions.json` from Actions cache and runs `sync-ses-account-suppressions.ts` before send. Subscribe SNS HTTPS to `https://hashtagweb3.com/api/email/ses-sns` after `./scripts/ses-setup-aws.sh --with-sns-events` (see `docs/ses-daily-10k.md`).

## Quick Start

### 1. Get Resend API Key
1. Sign up at https://resend.com
2. Create an API key and a segment for subscribers
3. Verify your sending domain

### 2. Add Environment Variables
Add to your `.env.local`:

```bash
RESEND_API_KEY=re_xxxxxxxxxxxxx
RESEND_SEGMENT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
EMAIL_FROM="Alex from Hashtag Web3 <alex@hi.hashtagweb3.com>"
NEXT_PUBLIC_SITE_URL=https://hashtagweb3.com
UNSUBSCRIBE_SECRET=your-random-secret
```

### 3. Test the System

```bash
npm run send-ses-alerts -- --dry-run
npm run send-ses-alerts -- --limit 5
npm run send-alerts -- --dry-run   # Resend + SES when Resend unpaused
```

## How It Works

1. **Subscribers** live in Resend (segment / audience)
2. **Broadcast script** picks recent jobs and sends one broadcast
3. **Resend** excludes unsubscribed contacts automatically
4. **Unsubscribe links** hit `/api/email/unsubscribe`

## Automation

Morning sends are **not blocked** by ingest, Firebase deploy, or other publish-slot jobs.

| Path | When |
|------|------|
| [`refresh-jobs-cache.yml`](../.github/workflows/refresh-jobs-cache.yml) → `job-alerts` | Morning slot after `gate` only (runs in parallel with ingest/deploy) |
| [`morning-job-alerts.yml`](../.github/workflows/morning-job-alerts.yml) | Standalone backup crons `06:15` and `07:00` UTC + manual dispatch |
| [`daily-job-alerts.yml`](../.github/workflows/daily-job-alerts.yml) | Reusable send job; also `03:30` and `05:00` UTC schedule backup |

All paths call the same reusable workflow. Per-UTC-day locks in `.resend-broadcast-last.json` / `.ses-job-alerts-last.json` prevent duplicate sends when multiple crons fire.

**Job catalog:** selection reads repo checkout; live publication checks use `https://hashtagweb3.com/data/jobs-runtime.json` (last successful deploy). A failed morning ingest does not block email as long as the live JSON is reachable.

**CI time:** `send-job-alerts` timeout is **120 minutes** (~8.5k sequential SES sends). Repository variables `RESEND_BROADCASTS_PAUSED=false` and `SES_JOB_ALERTS_ONLY=false` with `scripts/lib/resend-broadcast-policy.json` unpaused run `send-resend-broadcast.ts` (Resend Daily1000 + SES list in parallel).

Manual runs: Actions → **Morning Job Alerts (standalone)** or **Daily Job Alerts (Resend + SES)** → workflow_dispatch.

Legacy `POST /api/send-job-alerts` and `GET /api/cron/daily-alerts` were removed — do not point external cron at those URLs.
