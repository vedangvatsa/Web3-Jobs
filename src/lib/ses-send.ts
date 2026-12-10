/**
 * AWS SES v2 transactional send path (separate from Resend / daily job alerts).
 *
 * Not wired into resend-daily.ts or send-resend-broadcast.ts. Import from future
 * transactional features (auth, receipts, employer notifications, etc.).
 */

import {
  SESv2Client,
  SendEmailCommand,
  type SendEmailCommandInput,
} from '@aws-sdk/client-sesv2';
import {
  assertValidFromHeader,
  DEFAULT_EMAIL_FROM,
  DEFAULT_EMAIL_FROM_ADDRESS,
} from './email-from';
import {
  dailyCapStatus,
  releaseDailySendSlot,
  reserveDailySendSlot,
  type SesDailyCapState,
} from './ses-daily-cap';

export const DEFAULT_SES_REGION = 'ap-southeast-2';
/** @deprecated Use DEFAULT_EMAIL_FROM / resolveSesFrom — kept for imports that expect bare address. */
export const DEFAULT_SES_FROM = DEFAULT_EMAIL_FROM_ADDRESS;
export const DEFAULT_SES_CONFIGURATION_SET = 'hashtag-transactional-10k';

export type SesSendPayload = {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  replyTo?: string | string[];
  /** Signed one-click unsubscribe URL (List-Unsubscribe / RFC 8058). */
  listUnsubscribeUrl?: string;
};

export type SesSendOptions = {
  dryRun?: boolean;
  client?: SESv2Client;
  env?: NodeJS.ProcessEnv;
};

export type SesSendResult =
  | { dryRun: true; messageId: null; cap: ReturnType<typeof dailyCapStatus> }
  | { dryRun: false; messageId: string; cap: SesDailyCapState };

function resolveRegion(env: NodeJS.ProcessEnv): string {
  return env.AWS_REGION?.trim() || env.SES_REGION?.trim() || DEFAULT_SES_REGION;
}

export function resolveSesFrom(env: NodeJS.ProcessEnv = process.env): string {
  const from = env.EMAIL_FROM?.trim() || env.SES_FROM_EMAIL?.trim() || DEFAULT_EMAIL_FROM;
  assertValidFromHeader(from, 'EMAIL_FROM / SES_FROM_EMAIL');
  return from;
}

export { resolveEmailFrom, DEFAULT_EMAIL_FROM } from './email-from';

export function resolveSesConfigurationSet(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const name = env.SES_CONFIGURATION_SET?.trim() || DEFAULT_SES_CONFIGURATION_SET;
  return name || undefined;
}

function normalizeAddresses(value: string | string[]): string[] {
  const list = Array.isArray(value) ? value : [value];
  const out = list.map((s) => s.trim()).filter(Boolean);
  if (out.length === 0) throw new Error('At least one recipient is required');
  return out;
}

function buildSendInput(payload: SesSendPayload, env: NodeJS.ProcessEnv): SendEmailCommandInput {
  const from = resolveSesFrom(env);
  const configurationSetName = resolveSesConfigurationSet(env);
  const to = normalizeAddresses(payload.to);
  if (!payload.html && !payload.text) {
    throw new Error('Provide html and/or text body for SES send');
  }

  const content: SendEmailCommandInput['Content'] = {
    Simple: {
      Subject: { Data: payload.subject, Charset: 'UTF-8' },
      Body: {},
    },
  };
  if (payload.html) {
    content.Simple!.Body!.Html = { Data: payload.html, Charset: 'UTF-8' };
  }
  if (payload.text) {
    content.Simple!.Body!.Text = { Data: payload.text, Charset: 'UTF-8' };
  }

  const unsub = payload.listUnsubscribeUrl?.trim();
  if (unsub) {
    content.Simple!.Headers = [
      { Name: 'List-Unsubscribe', Value: `<${unsub}>` },
      { Name: 'List-Unsubscribe-Post', Value: 'List-Unsubscribe=One-Click' },
    ];
  }

  const input: SendEmailCommandInput = {
    FromEmailAddress: from,
    Destination: { ToAddresses: to },
    Content: content,
  };

  if (configurationSetName) {
    input.ConfigurationSetName = configurationSetName;
  }

  const defaultReply =
    env.JOB_ALERT_REPLY_TO?.trim() || env.EMAIL_REPLY_TO?.trim() || DEFAULT_EMAIL_FROM_ADDRESS;
  const replyTo = payload.replyTo
    ? normalizeAddresses(payload.replyTo)
    : defaultReply
      ? [defaultReply]
      : undefined;
  if (replyTo?.length) {
    input.ReplyToAddresses = replyTo;
  }

  return input;
}

export async function sendSesEmail(
  payload: SesSendPayload,
  options: SesSendOptions = {},
): Promise<SesSendResult> {
  const env = options.env ?? process.env;
  const capBefore = dailyCapStatus(env);

  if (options.dryRun) {
    buildSendInput(payload, env);
    return { dryRun: true, messageId: null, cap: capBefore };
  }

  const client =
    options.client ??
    new SESv2Client({
      region: resolveRegion(env),
    });

  const input = buildSendInput(payload, env);
  reserveDailySendSlot(env);

  try {
    const out = await client.send(new SendEmailCommand(input));
    const messageId = out.MessageId;
    if (!messageId) throw new Error('SES SendEmail succeeded but MessageId was empty');
    const cap = dailyCapStatus(env);
    return { dryRun: false, messageId, cap: { dateUtc: cap.dateUtc, count: cap.count } };
  } catch (err) {
    try {
      releaseDailySendSlot(env);
    } catch {
      // best-effort rollback
    }
    throw err;
  }
}

export { dailyCapStatus, SesDailyCapExceededError } from './ses-daily-cap';