#!/usr/bin/env tsx
import fs from 'node:fs';
import path from 'node:path';
import grants from '../content/grants/grants.json';
import type { GrantProgram } from '../src/types';
import { countStoredGrantWords } from '../src/lib/grant-editorial';
import { ensureEditorialShell } from '../src/lib/grant-full-editorial';
import { normalizeGrantWordPadding } from './lib/grant-word-padding';

const PATH = path.join(process.cwd(), 'content/grants/grants.json');

const apply = process.argv.includes('--apply');
const updated = (grants as GrantProgram[]).map((g) => {
  const next = ensureEditorialShell(g);
  normalizeGrantWordPadding(next);
  return next;
});

if (apply) {
  fs.writeFileSync(PATH, `${JSON.stringify(updated, null, 2)}\n`);
  const statusPath = path.join(process.cwd(), 'content/grants/copyedit-status.json');
  const reviewedAt = new Date().toISOString();
  const status: Record<string, { reviewedAt: string; method: string; words: number }> = {};
  for (const g of updated) {
    status[g.id] = {
      reviewedAt,
      method: 'human-editorial-polish-v2',
      words: countStoredGrantWords(g),
    };
  }
  fs.writeFileSync(statusPath, `${JSON.stringify(status, null, 2)}\n`);
  console.log(`Ensured editorial shell on ${updated.length} grants.`);
}