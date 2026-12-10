# Job Alert Email System Setup

## Overview
Daily job alerts go out as a **Resend broadcast** to the **Daily1000** segment, and **in parallel** as individual **AWS SES** messages to a **separate recipient list** (same HTML/text, different audience).

**Production path:** `.github/workflows/daily-job-alerts.yml` → `npx tsx scripts/send-resend-broadcast.ts`  
**Local / manual:** `npm run send-alerts` (same script)  
**Unsubscribe:** `/api/email/unsubscribe?token=...` (Resend merge tag on broadcasts; SES uses signed URLs in the body plus `List-Unsubscribe` / one-click headers). Opt-outs are recorded for the **SES parallel list** in `.ses-job-alerts-suppressions.json` even when the address is not a Resend contact.

### Parallel SES list

| Channel | Audience |
|---------|----------|
| Resend | `RESEND_SEGMENT_ID` → Daily1000 only |
| SES | `SES_JOB_ALERTS_RECIPIENTS` and/or `config/ses-job-alerts-recipients.txt` (gitignored) |

Copy `config/ses-job-alerts-recipients.example.txt` → `config/ses-job-alerts-recipients.txt`, or set:

```bash
SES_JOB_ALERTS_RECIPIENTS=vatsvedang@gmail.com,other@example.com
EMAIL_FROM="Alex from Hashtag Web3 <alex@hi.hashtagweb3.com>"
# Optional; ignored when EMAIL_FROM is set:
# SES_FROM_EMAIL=alex@hi.hashtagweb3.com
SES_CONFIGURATION_SET=hashtag-transactional-10k
AWS_REGION=ap-southeast-2
```

If no SES list is configured, the script logs **Resend-only** and exits successfully.

GitHub Actions also needs `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` (SES send IAM) and `CRON_SECRET` (unsubscribe link signing). See `docs/ses-daily-10k.md`.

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
npm run send-alerts -- --dry-run
npm run send-alerts -- --limit 5
npm run send-alerts
```

## How It Works

1. **Subscribers** live in Resend (segment / audience)
2. **Broadcast script** picks recent jobs and sends one broadcast
3. **Resend** excludes unsubscribed contacts automatically
4. **Unsubscribe links** hit `/api/email/unsubscribe`

## Automation

Use [`.github/workflows/daily-job-alerts.yml`](../.github/workflows/daily-job-alerts.yml) (scheduled twice daily UTC as primary + backup). Manual runs: Actions → Daily Job Alerts → workflow_dispatch.

Legacy `POST /api/send-job-alerts` and `GET /api/cron/daily-alerts` were removed — do not point external cron at those URLs.
