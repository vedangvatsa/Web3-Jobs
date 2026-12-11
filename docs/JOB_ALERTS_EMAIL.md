# Job Alert Email System Setup

## Overview
Daily job alerts go out as a **Resend broadcast** to the **Daily1000** segment, and **in parallel** as individual **AWS SES** messages to a **separate recipient list** (same HTML/text, different audience).

**Production path:** `.github/workflows/daily-job-alerts.yml` → `npx tsx scripts/send-resend-broadcast.ts`  
**Local / manual:** `npm run send-alerts` (same script)  
**Unsubscribe:** `/api/email/unsubscribe?token=...` (Resend merge tag on broadcasts; SES uses signed URLs in the body plus `List-Unsubscribe` / one-click headers). Opt-outs are recorded for the **SES parallel list** in `.ses-job-alerts-suppressions.json` (gitignored) and on the **SES account suppression list** so CI and production never send again, even when the address is not a Resend contact.

**Bounces / complaints:** SES publishes events on configuration set `hashtag-transactional-10k` (optional SNS). Webhook `POST /api/webhooks/ses-sns` permanently suppresses hard bounces and complaints the same way. Before each send, `sync-ses-account-suppressions.ts` / runtime sync merges the SES account list into the local file; `ses-job-alerts-guards.ts` filters that set before every recipient send.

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

If no SES list is configured, parallel SES is skipped (Resend-only run still works when unpaused).

### GitHub Actions secrets / variables

| Name | Required for SES | Notes |
|------|------------------|--------|
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | Yes | SES send, suppression sync, optional S3 recipient fetch |
| `CRON_SECRET` | Yes | Unsubscribe URL signing (same value as production / Firebase `CRON_SECRET` if used) |
| `SES_JOB_ALERTS_RECIPIENTS_S3_URI` (variable) | Recommended | `s3://…/recipients.txt.gz` — preferred CI source (~205 KiB plain, fits one private object) |
| `SES_JOB_ALERTS_RECIPIENTS_B64_GZ_1` … `_8` | Fallback | Gzip+base64 split under 48 KiB per secret (2 chunks for the current ~8.4k list) |
| `SES_JOB_ALERTS_RECIPIENTS_B64_GZ_CHUNKS` (variable) | With chunks | e.g. `2` when using gzip chunk secrets |
| `SES_JOB_ALERTS_RECIPIENTS` | Optional | Small test lists only |
| `SES_JOB_ALERTS_ONLY` (variable) | When Resend paused | `true` runs SES path from `daily-job-alerts.yml` |
| `SES_JOB_ALERTS_MAX_RECIPIENTS` (variable) | Optional | Default `8500` |

**Do not** store the full list in a single `SES_JOB_ALERTS_RECIPIENTS_B64` secret (~273 KiB base64 exceeds GitHub’s ~64 KiB limit).

`daily-job-alerts.yml` runs `node scripts/assemble-ses-job-alerts-recipients.mjs`, which restores `config/ses-job-alerts-recipients.txt` from (in order): S3 gzip object → chunked gzip-b64 secrets → legacy plain b64 (small lists only).

#### One-time: publish recipient list

From repo root with AWS CLI logged in (`export AWS_REGION=ap-southeast-2`):

```bash
# Create a private bucket once (example name; pick your own).
aws s3 mb s3://hashtagweb3-github-ci --region ap-southeast-2
aws s3api put-public-access-block --bucket hashtagweb3-github-ci \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

# Upload gzip list + print GitHub chunk commands
node scripts/publish-ses-job-alerts-recipients.mjs \
  --file config/ses-job-alerts-recipients.txt \
  --s3-uri s3://hashtagweb3-github-ci/ses-job-alerts/recipients.txt.gz \
  --print-gh-chunks

# Set S3 URI on the repo (Settings → Variables)
gh variable set SES_JOB_ALERTS_RECIPIENTS_S3_URI \
  --body "s3://hashtagweb3-github-ci/ses-job-alerts/recipients.txt.gz"

# Optional: apply chunk secrets without S3 (run the gh secret set lines printed above, or):
node scripts/publish-ses-job-alerts-recipients.mjs --file config/ses-job-alerts-recipients.txt --apply-gh-chunks
gh variable set SES_JOB_ALERTS_RECIPIENTS_B64_GZ_CHUNKS --body "2"
```

Local dry-run of assembly logic:

```bash
node --test scripts/test-ses-job-alerts-recipients-ci.mjs
node scripts/assemble-ses-job-alerts-recipients.mjs --dry-run
```

#### IAM policy for GitHub Actions (CI user)

Create an IAM user (e.g. `github-actions-ses`), attach access keys to GitHub secrets `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`. Minimal policy (adjust bucket ARN if you use a different name):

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
      "Resource": "arn:aws:s3:::hashtagweb3-github-ci/ses-job-alerts/*"
    }
  ]
}
```

If AWS keys are not on disk locally, create the user in IAM console, paste the two keys into **Settings → Secrets and variables → Actions** for `vedangvatsa/Web3-Jobs`, and set `CRON_SECRET` from Firebase App Hosting / your production unsubscribe signing secret (or generate a new 32+ byte value and mirror it everywhere that verifies tokens).

Workflow restores `.ses-job-alerts-suppressions.json` from Actions cache and runs `sync-ses-account-suppressions.ts` before send. Subscribe SNS HTTPS to `https://hashtagweb3.com/api/webhooks/ses-sns` after `./scripts/ses-setup-aws.sh --with-sns-events` (see `docs/ses-daily-10k.md`).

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

Use [`.github/workflows/daily-job-alerts.yml`](../.github/workflows/daily-job-alerts.yml) (scheduled twice daily UTC as primary + backup). Manual runs: Actions → Daily Job Alerts → workflow_dispatch.

Legacy `POST /api/send-job-alerts` and `GET /api/cron/daily-alerts` were removed — do not point external cron at those URLs.
