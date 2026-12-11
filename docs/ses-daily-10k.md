# AWS SES transactional path (10k/day)

Hashtag Web3 uses **two email transports**:

| Path | Tool | Audience / use |
|------|------|----------------|
| Daily job alerts & marketing-style broadcasts | [Resend](https://resend.com) | **Daily1000** segment only (`resend-daily.ts`, `send-resend-broadcast.ts`) |
| Daily job alerts (parallel list) | **AWS SES** (`src/lib/ses-job-alerts.ts`) | Same bodies as Resend; recipients from `SES_JOB_ALERTS_RECIPIENTS` / `config/ses-job-alerts-recipients.txt` |
| Other transactional volume (up to **10,000 sends/day** app cap) | **AWS SES** (`src/lib/ses-send.ts`) | Low-level send helper |

Resend **Daily1000** stays the primary marketing broadcast segment. SES mirrors the **same** daily job-alert HTML for your separate list (`runDailyJobAlertsParallel` in `send-resend-broadcast.ts`).

## AWS account state (verified read-only, ap-southeast-2)

As of setup work in this repo:

- **Production access**: granted (transactional)
- **Account quota**: 50,000 messages / 24h, max send rate 14/sec (SES enforces quota; the app still caps at 10k)
- **Identities**: `hi.hashtagweb3.com`, `alex@hi.hashtagweb3.com` (verified)
- **Custom MAIL FROM**: `alex.hi.hashtagweb3.com` on the domain identity (aligned with SPF/DKIM)
- **Existing config set**: `my-first-configuration-set` (default on the domain) — **do not** use for new transactional traffic; use `hashtag-transactional-10k` instead

You do **not** need a quota increase for 10k/day if the account remains at 50k/day. The **10k limit is enforced in application code** (`SES_DAILY_CAP`, default `10000`) so transactional traffic cannot accidentally consume the full SES quota or overlap Resend-operational assumptions.

### Optional: `mail.hi.hashtagweb3.com`

SES already uses **`alex.hi.hashtagweb3.com`** as MAIL FROM. A separate **`mail.hi.hashtagweb3.com`** subdomain is optional (branding / division of SPF records only). It is not required for the 10k scaffold.

## Configuration set: `hashtag-transactional-10k`

Isolation goals:

- Dedicated **configuration set** name for transactional sends
- **TLS required** on delivery options
- **Reputation metrics** enabled (SES / CloudWatch at low volume, no extra service required)

**Account suppression:** SES maintains an **account suppression list** for bounces and complaints. Job-alert sends sync that list into `.ses-job-alerts-suppressions.json` before each run and filter recipients in `ses-job-alerts-guards.ts`.

**SNS (recommended for 8k list):** run `./scripts/ses-setup-aws.sh --with-sns-events`, then subscribe HTTPS to:

`https://hashtagweb3.com/api/webhooks/ses-sns`

Hard bounces and complaints are written to the local suppression file and `PutSuppressedDestination` on the account. Transient bounces are not re-added locally (SES may retry once); permanent bounces never get another job alert.

Create/update with:

```bash
chmod +x scripts/ses-setup-aws.sh
./scripts/ses-setup-aws.sh              # config set only (recommended)
./scripts/ses-setup-aws.sh --dry-run
./scripts/ses-setup-aws.sh --with-sns-events   # optional event fan-out; still no subscription required
```

### Bounce/complaint without SNS (free / minimal cost)

1. **SES console** — Account dashboard and configuration set reputation (manual).
2. **CLI spot checks** (read-only, no SNS):

```bash
export AWS_REGION=ap-southeast-2
aws sesv2 get-account --region ap-southeast-2
aws sesv2 list-suppressed-destinations --region ap-southeast-2
```

3. **Do not send** to addresses on the suppression list (your app should treat SES `AccountSuspended` / reputation issues as stop signals).

SNS pricing is usually tiny at your volume, but **topic + subscriptions + Lambda** add moving parts. Skip them until you need automated suppression in your own database.

### Optional SNS (opt-in only)

Only if you run `./scripts/ses-setup-aws.sh --with-sns-events` and later add a subscription for webhooks. You still do **not** need a subscription for SES to record bounces internally.

## Application environment

| Variable | Default | Purpose |
|----------|---------|---------|
| `EMAIL_FROM` | `Alex from Hashtag Web3 <alex@hi.hashtagweb3.com>` | RFC 5322 From (Resend + SES) |
| `SES_FROM_EMAIL` | (falls back to `EMAIL_FROM` default) | Optional override; bare or full RFC 5322 |
| `SES_CONFIGURATION_SET` | `hashtag-transactional-10k` | Isolation + event routing |
| `SES_DAILY_CAP` | `10000` | UTC-day counter in `.ses-daily-send-count.json` |
| `SES_DAILY_CAP_STATE_FILE` | (repo-local file) | Override path for multi-instance deployments |
| `SES_REGION` / `AWS_REGION` | `ap-southeast-2` | SES API region |
| `SES_TEST_TO` | — | Recipient for `ses-send-test.mjs --send` |
| `SES_JOB_ALERTS_RECIPIENTS_FILE` | `config/ses-job-alerts-recipients.txt` | Gitignored recipient list |
| `SES_JOB_ALERTS_MAX_RECIPIENTS` | `8500` | Cap below `SES_DAILY_CAP` |
| `SES_JOB_ALERTS_ONLY` | — | `true` → SES-only CLI / CI (Resend pause OK) |
| `SES_JOB_ALERTS_SYNC_ACCOUNT_SUPPRESSIONS` | sync on | Set `false` to skip pre-send account sync |

AWS credentials: standard SDK chain (e.g. `aws login`, IAM role on CI/host). **No secrets in git.**

### CI recipient list (8k+ addresses)

**Do not** commit the list or store it in one GitHub secret (~64 KiB limit). Use a **private S3 gzip object** and/or **gzip-b64 chunk secrets** (40 KiB each; three chunks for the current list). **SES Contact Lists** are for subscription/marketing templates, not one-off personalized job-alert HTML per recipient.

| Store | Role |
|-------|------|
| **S3** (`hashtagweb3-github-ci/…/recipients.txt.gz`) | Preferred CI source when `SES_JOB_ALERTS_RECIPIENTS_S3_URI` is set |
| **Chunk secrets** `_B64_GZ_1`…`N` + `SES_JOB_ALERTS_RECIPIENTS_B64_GZ_CHUNKS` | Current production fallback (e.g. `3`) |
| `config/ses-job-alerts-recipients.txt` | Ephemeral on the runner after assemble |
| SES account suppression + `.ses-job-alerts-suppressions.json` | Opt-outs / bounces |

One-time S3 upload (creates private bucket if missing):

```bash
export AWS_REGION=ap-southeast-2
node scripts/upload-ses-job-alerts-recipients-s3.mjs
gh variable set SES_JOB_ALERTS_RECIPIENTS_S3_URI \
  --body "s3://hashtagweb3-github-ci/ses-job-alerts/recipients.txt.gz"
```

Morning CI runs `scripts/assemble-ses-job-alerts-recipients.mjs` before send. GitHub `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` need SES APIs plus `s3:GetObject` on that prefix (`docs/JOB_ALERTS_EMAIL.md`).

## Gmail sender logo (BIMI + DMARC on `hi.hashtagweb3.com`)

| Record | Host (Namecheap) | Target value |
|--------|------------------|--------------|
| DMARC | `_dmarc.hi` | `v=DMARC1; p=quarantine; pct=100; rua=mailto:alerts@hashtagweb3.com;` |
| BIMI | `default._bimi.hi` | `v=BIMI1; l=https://hashtagweb3.com/logo-bimi.svg; a=<PEM URL>;` |

Gmail needs **enforced DMARC on the From domain** (`hi.hashtagweb3.com`) and a **CA-issued CMC or VMC** in the BIMI `a=` tag. Logo SVG must be SVG Tiny PS (`version="1.2"`, `baseProfile="tiny-ps"`, `<title>`, fixed `width`/`height` 512). Regenerate with `node scripts/generate-site-favicons.mjs` (same upright `#` as `icon.png`) — `public/logo/logo-bimi.svg`.

DNS lives on **Namecheap** (`hashtagweb3.com` zone). Automated update:

```bash
export NAMECHEAP_API_USER=your_nc_username
export NAMECHEAP_API_KEY=your_key
export NAMECHEAP_CLIENT_IP=your_whitelisted_public_ip   # curl -s ifconfig.me
node scripts/sync-hi-hashtagweb3-email-dns.mjs --dry-run
node scripts/sync-hi-hashtagweb3-email-dns.mjs --apply
```

After DigiCert (or another BIMI CA) issues a Common Mark Certificate:

```bash
node scripts/publish-bimi-mark-cert.mjs ~/path/to/cmc.pem
# deploy site so https://hashtagweb3.com/.well-known/bimi/mark.pem is live
node scripts/sync-hi-hashtagweb3-email-dns.mjs --apply
```

Optional: `BIMI_MARK_CERT_URL` if the CA hosts the PEM for you.

## Sending API (library)

```ts
import { sendSesEmail } from '@/lib/ses-send';

await sendSesEmail(
  {
    to: 'user@example.com',
    subject: 'Example',
    html: '<p>Hello</p>',
  },
  { dryRun: false },
);
```

- Reserves one slot in the daily cap **before** calling SES; rolls back on send failure.
- Throws `SesDailyCapExceededError` when the UTC-day cap is reached.

Job-alert parallel sends use `src/lib/ses-job-alerts.ts` from `send-resend-broadcast.ts` / `daily-job-alerts.yml`.

## Test script (dry-run default)

```bash
npm install   # adds @aws-sdk/client-sesv2
node --import tsx scripts/ses-send-test.mjs
node --import tsx scripts/ses-send-test.mjs --send --to=you@example.com
```

Dry-run validates recipients, bodies, from address, configuration set name, and prints cap status **without** calling SES.

## Warmup and reputation

Even with 50k/day account quota:

1. **Ramp volume** on the transactional lane (start hundreds/day, then thousands) if this is new traffic on the domain.
2. Watch **bounce and complaint rates** in the SES console (configuration set + account health).
3. Keep **list hygiene** (confirmed opt-in for anything promotional; pure transactional should be double opt-in where required by policy).
4. Rely on SES **account-level suppression**; add SNS/Lambda later only if you need sync into your own DB.

## Monitoring checklist

- SES reputation / suppression list (`list-suppressed-destinations`)
- CloudWatch metrics on configuration set `hashtag-transactional-10k` (enabled on the config set)
- App file `.ses-daily-send-count.json` (or DynamoDB later if you move cap state to a shared store)
- SES account health: `aws sesv2 get-account --region ap-southeast-2`

## Future hardening (not in scaffold)

- Move daily cap state to **DynamoDB** (conditional update) or **SQS**-paced workers for multi-node senders
- Optional SNS + HTTPS when you want bounces mirrored into app storage
- **DKIM** rotation alarms (domain already on SES Easy DKIM)

## Deploy steps (require your approval)

1. Run `./scripts/ses-setup-aws.sh` (no `--with-sns-events` unless you want SNS) in **ap-southeast-2**.
2. Confirm configuration set exists: `aws sesv2 get-configuration-set --configuration-set-name hashtag-transactional-10k --region ap-southeast-2`.
3. Add env vars to the runtime that will call `sendSesEmail` — **not** to daily job alert / Resend workflows.
4. Live test: `node --import tsx scripts/ses-send-test.mjs --send --to=…`.
5. Periodically check suppression list / reputation before ramping past low volume.

No production deploy is performed from this document alone.