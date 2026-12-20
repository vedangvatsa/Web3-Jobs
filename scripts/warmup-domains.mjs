#!/usr/bin/env node
/**
 * Daily email domain warm-up across all three sending domains:
 *   - hashtagweb3.online (Resend + AWS SES)
 *   - hashtagweb3.com    (Resend)
 *   - hi.hashtagweb3.com (Resend + AWS SES)
 *
 * Sends clean, high-deliverability digest pings to trusted seed inboxes so
 * each domain builds consistent zero-bounce, authenticated send history.
 */

import fs from 'node:fs';
import path from 'node:path';
import { SESv2Client, SendEmailCommand, GetAccountCommand } from '@aws-sdk/client-sesv2';

const DOMAINS = [
  { domain: 'hashtagweb3.online', ses: true, resend: true },
  { domain: 'hashtagweb3.com', ses: false, resend: true },
  { domain: 'hi.hashtagweb3.com', ses: true, resend: true },
];

function loadDotEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (process.env[key] !== undefined) continue;
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
}

function buildDigestBody(domain) {
  let jobs = [];
  try {
    const snap = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/homepage-jobs.json'), 'utf8'));
    jobs = (snap.initialJobs || []).slice(0, 5);
  } catch {
    jobs = [];
  }

  const dateStr = new Date().toISOString().slice(0, 10);
  const lines = jobs.map(
    (j, idx) => `${idx + 1}. ${j.title} at ${j.company} (${j.location || 'Remote'}) — https://hashtagweb3.com/${j.slug}`,
  );
  const text = [
    `Daily Web3 Roles Digest (${dateStr})`,
    '',
    ...(lines.length ? lines : ['Browse the latest Web3 jobs at https://hashtagweb3.com']),
    '',
    `Sent via ${domain} · Reply-To: alex@hi.hashtagweb3.com`,
  ].join('\n');

  const htmlRows = jobs
    .map(
      (j) =>
        `<li style="margin:6px 0;"><a href="https://hashtagweb3.com/${j.slug}" style="color:#0284c7;text-decoration:none;font-weight:600;">${j.title}</a> at ${j.company}</li>`,
    )
    .join('');

  const html = `<!DOCTYPE html><html><body style="font-family:Inter,-apple-system,sans-serif;color:#111827;line-height:1.5;max-width:600px;margin:0 auto;padding:20px;">
<h2 style="margin:0 0 12px 0;font-size:18px;">Daily Web3 Roles Digest (${dateStr})</h2>
<ul style="padding-left:18px;margin:0 0 16px 0;">${htmlRows || '<li><a href="https://hashtagweb3.com">Browse Web3 jobs</a></li>'}</ul>
<p style="font-size:12px;color:#6b7280;margin:16px 0 0 0;">Domain check: ${domain} · <a href="https://hashtagweb3.com">hashtagweb3.com</a></p>
</body></html>`;

  return { subject: `Web3 Roles Digest · ${dateStr} (${domain})`, text, html };
}

async function sendViaResend(apiKey, from, to, replyTo, content) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to,
      reply_to: replyTo,
      subject: content.subject,
      html: content.html,
      text: content.text,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Resend ${res.status}: ${JSON.stringify(data)}`);
  return data.id;
}

async function sendViaSes(client, from, to, replyTo, content) {
  const out = await client.send(
    new SendEmailCommand({
      FromEmailAddress: from,
      Destination: { ToAddresses: to },
      ReplyToAddresses: [replyTo],
      Content: {
        Simple: {
          Subject: { Data: content.subject, Charset: 'UTF-8' },
          Body: {
            Text: { Data: content.text, Charset: 'UTF-8' },
            Html: { Data: content.html, Charset: 'UTF-8' },
          },
        },
      },
    }),
  );
  return out.MessageId;
}

async function main() {
  loadDotEnvLocal();
  const dryRun = process.argv.includes('--dry-run');
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const seeds = (process.env.WARMUP_SEED_EMAILS || 'vatsvedang@gmail.com')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const replyTo = 'alex@hi.hashtagweb3.com';

  const region = process.env.AWS_REGION || 'ap-southeast-2';
  const hasAws = Boolean(process.env.AWS_ACCESS_KEY_ID || process.env.AWS_SESSION_TOKEN || fs.existsSync(path.join(process.env.HOME || '', '.aws')));
  const sesClient = hasAws ? new SESv2Client({ region }) : null;

  if (sesClient) {
    try {
      const acct = await sesClient.send(new GetAccountCommand({}));
      console.log('SES account quota:', acct.SendQuota);
    } catch (e) {
      console.warn('SES quota check skipped:', e.message);
    }
  }

  for (const entry of DOMAINS) {
    const from = `Alex from Hashtag Web3 <alex@${entry.domain}>`;
    const content = buildDigestBody(entry.domain);

    if (dryRun) {
      console.log(`[dry-run] ${entry.domain} -> ${seeds.join(', ')} (resend=${entry.resend}, ses=${entry.ses})`);
      continue;
    }

    if (entry.resend && resendKey) {
      try {
        const id = await sendViaResend(resendKey, from, seeds, replyTo, content);
        console.log(`[Resend] OK ${entry.domain} -> ${id}`);
      } catch (err) {
        console.warn(`[Resend] WARN ${entry.domain}:`, err.message);
      }
    }

    if (entry.ses && sesClient) {
      try {
        const msgId = await sendViaSes(sesClient, from, seeds, replyTo, content);
        console.log(`[SES] OK ${entry.domain} -> ${msgId}`);
      } catch (err) {
        console.warn(`[SES] WARN ${entry.domain}:`, err.message);
      }
    }
  }
}

main().catch((err) => {
  console.error('Warmup failed:', err);
  process.exit(1);
});
