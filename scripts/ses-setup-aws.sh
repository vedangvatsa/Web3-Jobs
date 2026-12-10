#!/usr/bin/env bash
# Idempotent SES scaffolding for Hashtag transactional mail (10k/day app cap; account quota may be higher).
# Region: ap-southeast-2. Does not modify Resend. Run locally with AWS CLI credentials.
#
# Default is cost-minimal: configuration set only (reputation metrics in SES/CloudWatch).
# SNS bounce/complaint routing is OPT-IN via --with-sns-events.
#
# Usage:
#   ./scripts/ses-setup-aws.sh              # config set only (no SNS)
#   ./scripts/ses-setup-aws.sh --with-sns-events
#   ./scripts/ses-setup-aws.sh --dry-run
#
# Optional env:
#   SES_SETUP_REGION=ap-southeast-2
#   SES_CONFIG_SET=hashtag-transactional-10k
#   SES_EVENT_TOPIC_NAME=hashtag-ses-transactional-events

set -euo pipefail

REGION="${SES_SETUP_REGION:-ap-southeast-2}"
CONFIG_SET="${SES_CONFIG_SET:-hashtag-transactional-10k}"
TOPIC_NAME="${SES_EVENT_TOPIC_NAME:-hashtag-ses-transactional-events}"
DRY_RUN=0
WITH_SNS=0

for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --with-sns-events) WITH_SNS=1 ;;
    -h|--help)
      sed -n '1,25p' "$0"
      exit 0
      ;;
    *) echo "Unknown arg: $arg" >&2; exit 1 ;;
  esac
done

run() {
  if [[ "$DRY_RUN" -eq 1 ]]; then
    printf '+ %q\n' "$@"
  else
    "$@"
  fi
}

account_id="$(aws sts get-caller-identity --query Account --output text)"
topic_arn="arn:aws:sns:${REGION}:${account_id}:${TOPIC_NAME}"

echo "Account: ${account_id}  Region: ${REGION}"
echo "Configuration set: ${CONFIG_SET}"
echo "SNS events: $([[ "$WITH_SNS" -eq 1 ]] && echo enabled || echo skipped '(default — use --with-sns-events to opt in)')"

run aws sesv2 get-account --region "$REGION" --output json >/dev/null

if aws sesv2 get-configuration-set --configuration-set-name "$CONFIG_SET" --region "$REGION" >/dev/null 2>&1; then
  echo "Configuration set already exists: ${CONFIG_SET}"
else
  echo "Creating configuration set ${CONFIG_SET}..."
  run aws sesv2 create-configuration-set \
    --region "$REGION" \
    --configuration-set-name "$CONFIG_SET" \
    --delivery-options "TlsPolicy=REQUIRE" \
    --reputation-options "ReputationMetricsEnabled=true" \
    --sending-options "SendingEnabled=true"
fi

if [[ "$WITH_SNS" -ne 1 ]]; then
  cat <<NOTE

Done (minimal). No SNS topic or subscriptions were created.

Bounce/complaint handling without SNS:
- SES account suppression list (bounces/complaints) — check in console or:
    aws sesv2 list-suppressed-destinations --region ${REGION}
- Reputation metrics on this configuration set (CloudWatch, within free-tier for low volume).
- Optional manual check: SES console → Account dashboard.

App env: EMAIL_FROM="Alex from Hashtag Web3 <alex@hi.hashtagweb3.com>", SES_CONFIGURATION_SET=${CONFIG_SET}, SES_DAILY_CAP=10000
Dry-run send: node --import tsx scripts/ses-send-test.mjs

NOTE
  exit 0
fi

echo "SNS topic: ${topic_arn}"

if aws sns get-topic-attributes --topic-arn "$topic_arn" --region "$REGION" >/dev/null 2>&1; then
  echo "SNS topic already exists: ${TOPIC_NAME}"
else
  echo "Creating SNS topic ${TOPIC_NAME}..."
  run aws sns create-topic --name "$TOPIC_NAME" --region "$REGION" >/dev/null
fi

policy_doc="$(cat <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowSESPublish",
      "Effect": "Allow",
      "Principal": { "Service": "ses.amazonaws.com" },
      "Action": "SNS:Publish",
      "Resource": "${topic_arn}",
      "Condition": {
        "StringEquals": { "AWS:SourceAccount": "${account_id}" },
        "ArnLike": { "AWS:SourceArn": "arn:aws:ses:${REGION}:${account_id}:*" }
      }
    }
  ]
}
EOF
)"

if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "+ aws sns set-topic-attributes --topic-arn ${topic_arn} --attribute-name Policy --attribute-value '<SES publish policy>'"
else
  aws sns set-topic-attributes \
    --topic-arn "$topic_arn" \
    --attribute-name Policy \
    --attribute-value "$policy_doc" \
    --region "$REGION"
fi

DEST_NAME="hashtag-sns-transactional"
if aws sesv2 get-configuration-set-event-destinations \
  --configuration-set-name "$CONFIG_SET" \
  --region "$REGION" \
  --query "EventDestinations[?Name=='${DEST_NAME}'].Name" \
  --output text 2>/dev/null | grep -q "${DEST_NAME}"; then
  echo "Event destination already exists: ${DEST_NAME}"
else
  echo "Attaching SNS event destination ${DEST_NAME}..."
  run aws sesv2 create-configuration-set-event-destination \
    --region "$REGION" \
    --configuration-set-name "$CONFIG_SET" \
    --event-destination-name "$DEST_NAME" \
    --event-destination "{
      \"Enabled\": true,
      \"MatchingEventTypes\": [\"SEND\", \"REJECT\", \"BOUNCE\", \"COMPLAINT\", \"DELIVERY\", \"DELIVERY_DELAY\"],
      \"SnsDestination\": { \"TopicArn\": \"${topic_arn}\" }
    }"
fi

cat <<NOTE

SNS event routing enabled on ${CONFIG_SET}.
You do NOT need a subscription for SES to publish events to the topic; subscriptions
only matter if you want email/webhook/Lambda alerts (skip them to avoid extra notifications).

Optional: aws sns subscribe (email or https) to ${topic_arn}

App env: EMAIL_FROM="Alex from Hashtag Web3 <alex@hi.hashtagweb3.com>", SES_CONFIGURATION_SET=${CONFIG_SET}, SES_DAILY_CAP=10000

NOTE