#!/usr/bin/env node
/**
 * Build SES job-alerts recipient list: Gravatar core + supplement from
 * resend-remaining-after-ses-and-999.csv until --target (default 20_000).
 *
 * PII stays local — do not commit output. Upload with upload-ses-job-alerts-recipients-s3.mjs
 *
 * Example (hashtagweb3-email-set):
 *   node scripts/build-ses-job-alerts-recipients.mjs \
 *     --gravatar-source ~/Downloads/hashtagweb3-email-set/emails-with-gravatar-cleaned-v2.txt \
 *     --remaining-csv ~/Downloads/hashtagweb3-email-set/resend-remaining-after-ses-and-999.csv \
 *     --out ~/Downloads/hashtagweb3-email-set/ses-job-alerts-recipients.txt
 */

import fs from 'node:fs';
import path from 'node:path';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

import {
  EMAIL_RE,
  FILTER_BROAD,
  baseLocal,
  genericReason,
  splitEmail,
} from './email-list-hygiene.mjs';

const DEFAULT_TARGET = 20_000;

function expandHome(p) {
  if (!p) return p;
  return p.replace(/^~/, process.env.HOME || '');
}

function parseArgs(argv) {
  const out = {
    target: DEFAULT_TARGET,
    stats: '',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2).replace(/-/g, '_');
      if (key === 'target') out.target = Number(argv[++i] ?? DEFAULT_TARGET);
      else out[key] = argv[++i] ?? '';
    }
  }
  return out;
}

async function loadEmailLines(filePath) {
  const emails = [];
  const set = new Set();
  const rl = createInterface({ input: createReadStream(filePath, 'utf8'), crlfDelay: Infinity });
  for await (const line of rl) {
    const email = line.trim().toLowerCase();
    if (!email || email.startsWith('#') || !email.includes('@')) continue;
    if (set.has(email)) continue;
    set.add(email);
    emails.push(email);
  }
  return { emails, set };
}

async function loadEmailsFromCsv(csvPath) {
  const emails = [];
  const set = new Set();
  const rl = createInterface({ input: createReadStream(csvPath, 'utf8'), crlfDelay: Infinity });
  let emailIdx = -1;
  let first = true;
  for await (const line of rl) {
    if (!line.trim()) continue;
    if (first) {
      const header = line.split(',').map((h) => h.trim().toLowerCase());
      emailIdx = header.indexOf('email');
      if (emailIdx < 0) throw new Error(`CSV missing email column: ${csvPath}`);
      first = false;
      continue;
    }
    const parts = line.split(',');
    const email = (parts[emailIdx] ?? '').trim().toLowerCase();
    if (!email || set.has(email)) continue;
    set.add(email);
    emails.push(email);
  }
  return { emails, set };
}

function passesHygiene(email) {
  if (!EMAIL_RE.test(email)) return { ok: false, reason: 'invalid' };
  const parts = splitEmail(email);
  if (!parts) return { ok: false, reason: 'invalid' };
  const g = genericReason(parts.local, FILTER_BROAD);
  if (g) return { ok: false, reason: g };
  return { ok: true };
}

export async function buildSesJobAlertsRecipients({
  gravatarSource,
  remainingCsv,
  target = DEFAULT_TARGET,
}) {
  if (!Number.isFinite(target) || target < 1) {
    throw new Error(`target must be a positive integer (got ${target})`);
  }

  const { emails: gravatarLines, set: coreSet } = await loadEmailLines(gravatarSource);
  const coreAccepted = [];
  const coreRejected = [];

  for (const email of gravatarLines) {
    const h = passesHygiene(email);
    if (h.ok) coreAccepted.push(email);
    else coreRejected.push({ email, reason: h.reason, phase: 'gravatar' });
  }

  const need = Math.max(0, target - coreAccepted.length);
  const supplementAccepted = [];
  const supplementRejected = [];
  const supplementSkippedDup = { count: 0 };

  if (need > 0) {
    const { emails: remainingOrder } = await loadEmailsFromCsv(remainingCsv);
    for (const email of remainingOrder) {
      if (supplementAccepted.length >= need) break;
      if (coreSet.has(email)) {
        supplementSkippedDup.count += 1;
        continue;
      }
      const h = passesHygiene(email);
      if (!h.ok) {
        supplementRejected.push({ email, reason: h.reason, phase: 'remaining' });
        continue;
      }
      supplementAccepted.push(email);
      coreSet.add(email);
    }
  }

  const all = [...coreAccepted, ...supplementAccepted];
  if (all.length < target) {
    console.warn(
      `[warn] Built ${all.length} addresses (target ${target}); remaining CSV exhausted or hygiene rejected too many.`,
    );
  }

  return {
    recipients: all,
    stats: {
      generated_at: new Date().toISOString(),
      target,
      output_count: all.length,
      gravatar_source: gravatarSource,
      remaining_csv: remainingCsv,
      gravatar: {
        input_lines: gravatarLines.length,
        accepted: coreAccepted.length,
        rejected: coreRejected.length,
        rejected_sample: coreRejected.slice(0, 15),
      },
      supplement: {
        requested: need,
        accepted: supplementAccepted.length,
        rejected: supplementRejected.length,
        skipped_already_in_core: supplementSkippedDup.count,
        rejected_sample: supplementRejected.slice(0, 15),
      },
      hygiene: { filter_broad: FILTER_BROAD, module: 'scripts/email-list-hygiene.mjs' },
    },
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const gravatarSource = expandHome(args.gravatar_source);
  const remainingCsv = expandHome(args.remaining_csv);
  const outPath = expandHome(args.out || 'config/ses-job-alerts-recipients.txt');
  const statsPath = expandHome(args.stats);

  if (!gravatarSource || !remainingCsv) {
    console.error(`Usage: node scripts/build-ses-job-alerts-recipients.mjs \\
  --gravatar-source PATH \\
  --remaining-csv PATH \\
  [--target 20000] \\
  [--out config/ses-job-alerts-recipients.txt] \\
  [--stats PATH.json]`);
    process.exit(1);
  }

  const { recipients, stats } = await buildSesJobAlertsRecipients({
    gravatarSource,
    remainingCsv,
    target: args.target,
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${recipients.map((e) => `${e}\n`).join('')}`, 'utf8');

  if (statsPath) {
    fs.writeFileSync(statsPath, `${JSON.stringify(stats, null, 2)}\n`, 'utf8');
  }

  console.log('\n=== SES job-alerts recipients ===');
  console.log(`Gravatar core:     ${stats.gravatar.accepted} (${stats.gravatar.rejected} rejected)`);
  console.log(`From remaining:    ${stats.supplement.accepted} (wanted ${stats.supplement.requested})`);
  console.log(`Total (target ${stats.target}): ${stats.output_count}`);
  console.log(`Wrote: ${outPath}`);
  if (statsPath) console.log(`Stats: ${statsPath}`);
}

const invokedDirectly = (() => {
  try {
    const selfPath = new URL(import.meta.url).pathname;
    const argvPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
    return argvPath && path.resolve(selfPath) === argvPath;
  } catch {
    return false;
  }
})();

if (invokedDirectly) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}