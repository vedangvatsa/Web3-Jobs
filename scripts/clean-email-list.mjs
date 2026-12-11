/**
 * Clean a contact email list: normalize, drop generic/catch-all locals,
 * verify domain MX (DNS-only), optional Resend unsubscribed cross-check.
 * Does not SMTP-probe recipients. Do not commit input/output lists (PII).
 *
 * Usage:
 *   node scripts/clean-email-list.mjs \
 *     --input ~/Downloads/gravatar-check-hashtagweb3/emails-with-gravatar.txt \
 *     --out-dir ~/Downloads/gravatar-check-hashtagweb3 \
 *     --resend-csv ~/Downloads/resend-150k-contacts-hashtagweb3-filtered.csv
 *
 * Options:
 *   --filter-broad   Also remove variant generic locals (info.team, support-desk);
 *                    default is exact role tokens + noreply-style prefixes only.
 *   --skip-mx        Skip DNS MX checks (not recommended for send lists).
 */

import fs from 'node:fs';
import path from 'node:path';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import dns from 'node:dns/promises';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Must stay in sync with scripts/analyze-generic-emails.py GENERIC_LOCAL_PARTS */
const GENERIC_LOCAL_PARTS = new Set([
  'info', 'hello', 'contact', 'contacts', 'support', 'sales', 'team', 'office', 'admin',
  'administrator', 'careers', 'jobs', 'job', 'hr', 'hiring', 'recruiters', 'recruiter',
  'recruitment', 'noreply', 'no-reply', 'donotreply', 'do-not-reply', 'newsletter',
  'marketing', 'billing', 'help', 'helpdesk', 'enquiries', 'enquiry', 'inquiry',
  'inquiries', 'service', 'services', 'mail', 'email', 'all', 'everyone', 'staff',
  'general', 'press', 'media', 'pr', 'legal', 'privacy', 'security', 'abuse',
  'postmaster', 'webmaster', 'hostmaster', 'feedback', 'customerservice', 'customer',
  'customers', 'partners', 'partner', 'business', 'ops', 'operations', 'finance',
  'accounts', 'accounting', 'payroll', 'dev', 'engineering', 'tech', 'it', 'hrteam',
  'people', 'talent', 'talents', 'career', 'work', 'jobsapply', 'apply', 'intern',
  'interns', 'officeadmin', 'reception', 'frontdesk', 'concierge', 'orders', 'order',
  'returns', 'refunds', 'subscription', 'subscriptions', 'unsubscribe', 'list',
  'listserve', 'listserv', 'community', 'social', 'events', 'event', 'education',
  'academy', 'training', 'learn', 'school', 'university', 'admissions', 'admission',
  'registrar', 'alumni', 'students', 'student', 'faculty', 'department', 'dept',
  'board', 'ceo', 'founders', 'founder', 'management', 'exec', 'executive',
  'hello-world',
]);

const GENERIC_PREFIXES = [
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'mailer-daemon',
  'bounce',
  'unsubscribe',
];

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'guerrillamail.com',
  'guerrillamail.net',
  'guerrillamail.org',
  'grr.la',
  '10minutemail.com',
  '10minutemail.net',
  'tempmail.com',
  'temp-mail.org',
  'throwaway.email',
  'yopmail.com',
  'sharklasers.com',
  'trashmail.com',
  'trashmail.me',
  'fakeinbox.com',
  'getnada.com',
  'dispostable.com',
  'maildrop.cc',
  'moakt.com',
  'emailondeck.com',
]);

const DISPOSABLE_DOMAIN_HINTS = [
  'mailinator',
  'guerrillamail',
  '10minutemail',
  'tempmail',
  'throwaway',
  'yopmail',
  'sharklasers',
  'trashmail',
  'fakeinbox',
  'getnada',
];

const TEST_LOCAL_RE =
  /^(test|testing|demo|sample|fake|dummy|example|null|void|nobody|noone|user\d*|admin@test|email@test)/i;

const GENERIC_NORMALIZED = new Set(
  [...GENERIC_LOCAL_PARTS].map(p => p.replace(/-/g, '')),
);

function expandHome(p) {
  if (!p) return p;
  return p.replace(/^~/, process.env.HOME || '');
}

function parseArgs(argv) {
  const out = {
    filterBroad: false,
    skipMx: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--filter-broad') out.filterBroad = true;
    else if (a === '--skip-mx') out.skipMx = true;
    else if (a.startsWith('--')) {
      const key = a.slice(2).replace(/-/g, '_');
      out[key] = argv[i + 1] ?? '';
      i++;
    }
  }
  return out;
}

function baseLocal(local) {
  const plus = local.indexOf('+');
  if (plus === -1) return local;
  return local.slice(0, plus);
}

function splitEmail(email) {
  const at = email.lastIndexOf('@');
  if (at <= 0) return null;
  return { local: email.slice(0, at), domain: email.slice(at + 1) };
}

function isDisposableDomain(domain) {
  if (DISPOSABLE_DOMAINS.has(domain)) return true;
  return DISPOSABLE_DOMAIN_HINTS.some(h => domain.includes(h));
}

function genericReason(local, filterBroad) {
  const base = baseLocal(local);

  if (GENERIC_LOCAL_PARTS.has(base)) {
    return 'generic_exact';
  }

  for (const pref of GENERIC_PREFIXES) {
    if (base === pref || base.startsWith(`${pref}.`) || base.startsWith(`${pref}-`) || base.startsWith(`${pref}_`)) {
      return 'generic_prefix';
    }
  }

  if (filterBroad) {
    const baseNorm = base.replace(/[._-]/g, '');
    if (GENERIC_NORMALIZED.has(baseNorm)) {
      return 'generic_broad_normalized';
    }
    for (const g of GENERIC_LOCAL_PARTS) {
      if (
        base === g ||
        base.startsWith(`${g}.`) ||
        base.startsWith(`${g}-`) ||
        base.startsWith(`${g}_`)
      ) {
        if (base.length <= g.length + 20) {
          return 'generic_broad_variant';
        }
      }
    }
    if (TEST_LOCAL_RE.test(base)) {
      return 'test_pattern';
    }
  }

  return null;
}

async function loadLines(inputPath) {
  const rl = createInterface({ input: createReadStream(inputPath, 'utf8'), crlfDelay: Infinity });
  const lines = [];
  for await (const line of rl) {
    const t = line.trim();
    if (t) lines.push(t);
  }
  return lines;
}

async function loadUnsubscribedFromCsv(csvPath) {
  const unsub = new Set();
  if (!csvPath || !fs.existsSync(csvPath)) return unsub;

  const rl = createInterface({ input: createReadStream(csvPath, 'utf8'), crlfDelay: Infinity });
  let header = null;
  let emailIdx = -1;
  let unsubIdx = -1;

  for await (const line of rl) {
    if (!line.trim()) continue;
    if (!header) {
      header = parseCsvHeader(line);
      emailIdx = header.indexOf('email');
      unsubIdx = header.indexOf('unsubscribed');
      if (emailIdx === -1) {
        console.warn(`[warn] No email column in ${csvPath}; skipping unsubscribed load`);
        return unsub;
      }
      continue;
    }
    const row = parseCsvRow(line, header.length);
    const email = (row[emailIdx] || '').trim().toLowerCase();
    if (!email) continue;
    const flag = unsubIdx >= 0 ? String(row[unsubIdx] || '').trim().toLowerCase() : '';
    if (flag === 'true' || flag === '1' || flag === 'yes') {
      unsub.add(email);
    }
  }
  return unsub;
}

function parseCsvHeader(line) {
  return line.split(',').map(h => h.trim().toLowerCase());
}

function parseCsvRow(line, colCount) {
  const parts = line.split(',');
  while (parts.length < colCount) parts.push('');
  return parts;
}

const mxCache = new Map();

async function checkMailDomain(domain) {
  if (mxCache.has(domain)) return mxCache.get(domain);
  const result = await resolveMailDomain(domain);
  mxCache.set(domain, result);
  return result;
}

async function resolveMailDomain(domain) {
  try {
    const mx = await dns.resolveMx(domain);
    if (!mx || mx.length === 0) {
      return tryAFallback(domain, 'no_mx');
    }
    const hasNullMx = mx.some(r => r.exchange === '.' || r.exchange === '');
    if (hasNullMx) {
      return { status: 'null_mx', detail: 'RFC 7505 null MX' };
    }
    return { status: 'ok', detail: `mx:${mx.length}` };
  } catch (err) {
    const code = err?.code || '';
    if (code === 'ENODATA') {
      return tryAFallback(domain, 'no_mx');
    }
    if (code === 'ENOTFOUND' || code === 'ESERVFAIL') {
      return tryAFallback(domain, code === 'ENOTFOUND' ? 'nxdomain' : 'dns_error');
    }
    if (code === 'ETIMEOUT') {
      return { status: 'dns_timeout', detail: String(err.message || err) };
    }
    return { status: 'dns_error', detail: `${code}:${err.message || err}` };
  }
}

async function tryAFallback(domain, primaryStatus) {
  try {
    await dns.resolve4(domain);
    return { status: 'ok', detail: 'a_fallback' };
  } catch (e4) {
    try {
      await dns.resolve6(domain);
      return { status: 'ok', detail: 'aaaa_fallback' };
    } catch {
      const c4 = e4?.code || '';
      if (c4 === 'ENOTFOUND') {
        return { status: 'nxdomain', detail: 'no_mx_no_a' };
      }
      return { status: primaryStatus, detail: 'no_mx_no_a' };
    }
  }
}

function inc(counts, key, n = 1) {
  counts[key] = (counts[key] || 0) + n;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const inputPath = expandHome(args.input);
  const outDir = expandHome(args.out_dir || args.outDir);
  const resendCsv = expandHome(args.resend_csv || args.resendCsv);

  if (!inputPath || !outDir) {
    console.error('Required: --input <txt|csv> --out-dir <dir>');
    console.error('Optional: --resend-csv <csv>  --filter-broad  --skip-mx');
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });

  const cleanedPath = path.join(outDir, 'emails-with-gravatar-cleaned.txt');
  const rejectedPath = path.join(outDir, 'gravatar-clean-rejected.txt');
  const reportPath = path.join(outDir, 'gravatar-clean-report.json');

  const rejected = [];
  const rejectionCounts = {};
  const genericLocalCounts = {};

  function reject(email, reason, extra = {}) {
    rejected.push({ email, reason, ...extra });
    inc(rejectionCounts, reason);
    if (reason.startsWith('generic_') && extra.local_base) {
      inc(genericLocalCounts, extra.local_base);
    }
  }

  console.log('Loading input…', inputPath);
  const rawLines = await loadLines(inputPath);

  const seen = new Set();
  const normalized = [];

  for (const raw of rawLines) {
    const email = raw.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      reject(raw, 'invalid_format');
      continue;
    }
    if (!EMAIL_RE.test(email)) {
      reject(email, 'invalid_format');
      continue;
    }
    if (seen.has(email)) {
      reject(email, 'duplicate');
      continue;
    }
    seen.add(email);
    normalized.push(email);
  }

  console.log(`Normalized: ${rawLines.length} lines → ${normalized.length} unique valid`);

  console.log('Loading Resend unsubscribed…', resendCsv || '(none)');
  const unsubscribed = await loadUnsubscribedFromCsv(resendCsv);
  console.log(`Unsubscribed set size: ${unsubscribed.size}`);

  const afterGeneric = [];
  for (const email of normalized) {
    const parts = splitEmail(email);
    if (!parts) {
      reject(email, 'invalid_format');
      continue;
    }
    const { local, domain } = parts;

    if (isDisposableDomain(domain)) {
      reject(email, 'disposable_domain', { domain });
      continue;
    }

    const gReason = genericReason(local, args.filterBroad);
    if (gReason) {
      reject(email, gReason, { local_base: baseLocal(local), domain });
      continue;
    }

    if (unsubscribed.has(email)) {
      reject(email, 'unsubscribed');
      continue;
    }

    afterGeneric.push(email);
  }

  console.log(`After generic/disposable/unsub: ${afterGeneric.length}`);

  const domains = [...new Set(afterGeneric.map(e => splitEmail(e).domain))];
  console.log(`MX check: ${domains.length} unique domains (skip-mx=${args.skipMx})`);

  if (!args.skipMx) {
    for (const domain of domains) {
      await checkMailDomain(domain);
    }
  }

  const final = [];
  for (const email of afterGeneric) {
    const domain = splitEmail(email).domain;
    if (args.skipMx) {
      final.push(email);
      continue;
    }
    const mx = await checkMailDomain(domain);
    if (mx.status === 'ok') {
      final.push(email);
      continue;
    }
    reject(email, mx.status, { domain, detail: mx.detail });
  }

  final.sort();
  fs.writeFileSync(cleanedPath, `${final.join('\n')}\n`, 'utf8');

  const rejectedLines = rejected.map(r => `${r.email}\t${r.reason}${r.detail ? `\t${r.detail}` : ''}`);
  fs.writeFileSync(rejectedPath, `${rejectedLines.join('\n')}\n`, 'utf8');

  const mxStatusCounts = {};
  for (const [, v] of mxCache) {
    inc(mxStatusCounts, v.status);
  }

  const report = {
    generated_at: new Date().toISOString(),
    input_path: inputPath,
    out_dir: outDir,
    options: {
      filter_broad: args.filterBroad,
      skip_mx: args.skipMx,
      resend_csv: resendCsv || null,
      generic_token_count: GENERIC_LOCAL_PARTS.size,
    },
    counts: {
      input_lines: rawLines.length,
      unique_valid_after_normalize: normalized.length,
      after_generic_filter: afterGeneric.length,
      final_sendable: final.length,
      total_rejected: rejected.length,
    },
    rejected_by_reason: Object.fromEntries(
      Object.entries(rejectionCounts).sort((a, b) => b[1] - a[1]),
    ),
    generic_local_parts_removed: Object.fromEntries(
      Object.entries(genericLocalCounts).sort((a, b) => b[1] - a[1]),
    ),
    mx_domain_status: mxStatusCounts,
    unique_domains_checked: domains.length,
    limits: [
      'Gravatar presence does not imply the mailbox exists or accepts mail.',
      'MX (or A/AAAA fallback) only proves the domain accepts mail at SMTP level, not that the local part exists.',
      'No SMTP RCPT TO verification was performed; hard bounces may still occur.',
      'Only provider bounce events (e.g. SES/Resend) confirm undeliverable addresses.',
    ],
    outputs: {
      cleaned: cleanedPath,
      rejected: rejectedPath,
      report: reportPath,
    },
  };

  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  console.log('\n=== clean-email-list summary ===');
  console.log(`Input lines:     ${report.counts.input_lines}`);
  console.log(`Unique valid:    ${report.counts.unique_valid_after_normalize}`);
  console.log(`After filters:   ${report.counts.after_generic_filter}`);
  console.log(`Final sendable:  ${report.counts.final_sendable}`);
  console.log('\nRejected by reason:');
  for (const [k, v] of Object.entries(report.rejected_by_reason)) {
    console.log(`  ${k}: ${v}`);
  }
  console.log(`\nWrote:\n  ${cleanedPath}\n  ${rejectedPath}\n  ${reportPath}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});