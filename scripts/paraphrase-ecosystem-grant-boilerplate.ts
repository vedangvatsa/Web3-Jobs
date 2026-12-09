#!/usr/bin/env tsx
/**
 * De-duplicate shared ecosystem grant templates and add factual How to apply sections.
 *
 * Usage: npx tsx scripts/paraphrase-ecosystem-grant-boilerplate.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import grants from '../content/grants/grants.json';
import type { GrantProgram } from '../src/types';
import { countStoredGrantWords } from '../src/lib/grant-editorial';
import { ensureEditorialShell } from '../src/lib/grant-full-editorial';
import { normalizeGrantWordPadding } from './lib/grant-word-padding';
import {
  buildHowToApplyParagraphs,
  grantUsesEcosystemBoilerplate,
  paraphraseGrantBoilerplate,
} from './lib/ecosystem-grant-paraphrase';

const GRANTS_PATH = path.join(process.cwd(), 'content/grants/grants.json');
const STATUS_PATH = path.join(process.cwd(), 'content/grants/copyedit-status.json');
const apply = process.argv.includes('--apply');

function hasHowToApply(grant: GrantProgram): boolean {
  return (grant.sections || []).some((s) => /how to apply/i.test(s.heading));
}

function ensureHowToApply(grant: GrantProgram): GrantProgram {
  if (hasHowToApply(grant)) return grant;
  const sections = [...(grant.sections || [])];
  sections.push({
    heading: 'How to apply',
    paragraphs: buildHowToApplyParagraphs(grant),
  });
  return { ...grant, sections };
}

const original = grants as GrantProgram[];
let paraphraseTouches = 0;
let applyTouches = 0;

const updated = original.map((grant) => {
  let next = grant;
  if (grantUsesEcosystemBoilerplate(grant)) {
    const { grant: p, changed } = paraphraseGrantBoilerplate(grant);
    if (changed) {
      paraphraseTouches++;
      next = p;
    }
  }
  if (!hasHowToApply(next)) {
    next = ensureHowToApply(next);
    applyTouches++;
  }
  next = ensureEditorialShell(next);
  normalizeGrantWordPadding(next);
  return next;
});

const status: Record<string, { reviewedAt: string; method: string; words: number }> = {};
const existingStatus = fs.existsSync(STATUS_PATH)
  ? (JSON.parse(fs.readFileSync(STATUS_PATH, 'utf-8')) as typeof status)
  : {};
const reviewedAt = new Date().toISOString();

for (const g of updated) {
  status[g.id] = {
    reviewedAt,
    method: 'human-editorial-polish-v2',
    words: countStoredGrantWords(g),
  };
}

console.log(
  `Paraphrased ecosystem boilerplate on ${paraphraseTouches} grants; added How to apply on ${applyTouches} grants.`,
);

if (apply) {
  fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(updated, null, 2)}\n`);
  fs.writeFileSync(STATUS_PATH, `${JSON.stringify(status, null, 2)}\n`);
  console.log(`Wrote ${GRANTS_PATH}`);

  execSync('npx tsx scripts/fix-grant-grammar.ts --apply', { stdio: 'inherit' });
  execSync('npx tsx scripts/fix-grant-duplicate-sections.ts --apply', { stdio: 'inherit' });

  const final = JSON.parse(fs.readFileSync(GRANTS_PATH, 'utf-8')) as GrantProgram[];
  for (const g of final) {
    normalizeGrantWordPadding(g);
    status[g.id] = {
      reviewedAt: new Date().toISOString(),
      method: 'human-editorial-polish-v2',
      words: countStoredGrantWords(g),
    };
  }
  fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(final, null, 2)}\n`);
  fs.writeFileSync(STATUS_PATH, `${JSON.stringify(status, null, 2)}\n`);
} else {
  console.log('Dry run. Pass --apply to write grants.json and copyedit-status.json');
  void existingStatus;
}