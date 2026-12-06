#!/usr/bin/env npx tsx
/**
 * Drop unverified job-social receipts and skip backlog slugs without posting.
 * Use when pending / text-mismatch / quarantined deliveries should not be retried.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  hasVerifiedPostReceipt,
  SOCIAL_STATE_FILE,
  validateSocialState,
  type SocialHistoryEntry,
  type SocialState,
} from './job-social-state';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

function shouldKeepEntry(entry: SocialHistoryEntry): boolean {
  if (entry.verification === 'verified') return hasVerifiedPostReceipt(entry);
  if (entry.verification === 'creating' || entry.verification === 'pending' || entry.verification === 'quarantined') {
    return false;
  }
  return hasVerifiedPostReceipt(entry);
}

export function abandonPendingJobSocial(state: SocialState): { state: SocialState; report: Record<string, number | string[]> } {
  validateSocialState(state);
  const abandonedSlugs = new Set(state.pendingSlugs);
  const removedBySlug = new Map<string, number>();
  const history: SocialHistoryEntry[] = [];

  for (const entry of state.history) {
    if (shouldKeepEntry(entry)) {
      history.push(entry);
      continue;
    }
    abandonedSlugs.add(entry.slug);
    removedBySlug.set(entry.slug, (removedBySlug.get(entry.slug) || 0) + 1);
  }

  const postedSlugs = [...new Set([...state.postedSlugs, ...abandonedSlugs])];
  const next: SocialState = {
    lastIndex: state.lastIndex,
    postedSlugs,
    pendingSlugs: [],
    history,
  };
  validateSocialState(next);

  return {
    state: next,
    report: {
      historyBefore: state.history.length,
      historyAfter: history.length,
      removedEntries: state.history.length - history.length,
      abandonedSlugs: [...abandonedSlugs].sort(),
      postedSlugsAdded: postedSlugs.length - state.postedSlugs.length,
    },
  };
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const file = args.find((a) => !a.startsWith('--')) || path.join(rootDir, SOCIAL_STATE_FILE);
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const { state, report } = abandonPendingJobSocial(raw);
  console.log(JSON.stringify(report, null, 2));
  if (dryRun) {
    console.log('[dry-run] Ledger unchanged.');
    return;
  }
  fs.writeFileSync(file, JSON.stringify(state, null, 2) + '\n');
  console.log(`Wrote ${file}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((error) => {
    console.error((error as Error).message);
    process.exitCode = 1;
  });
}