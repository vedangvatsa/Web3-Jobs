#!/usr/bin/env tsx
/**
 * Merge duplicate section headings and normalize orphan FAQ blocks.
 * Usage: npx tsx scripts/fix-grant-duplicate-sections.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import type { GrantProgram } from '../src/types';

const APPLY = process.argv.includes('--apply');
const GRANTS_PATH = path.join(process.cwd(), 'content/grants/grants.json');

function dedupeParagraphs(lines: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    const key = line.trim().replace(/\s+/g, ' ');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(line.trim());
  }
  return out;
}

function mergeSections(grant: GrantProgram): { grant: GrantProgram; changed: boolean } {
  if (!grant.sections?.length) return { grant, changed: false };
  let changed = false;
  const order: string[] = [];
  const merged = new Map<string, { heading: string; paragraphs: string[]; bullets: string[] }>();

  for (const s of grant.sections) {
    const heading = s.heading.trim();
    if (!merged.has(heading)) {
      merged.set(heading, {
        heading,
        paragraphs: [...(s.paragraphs || [])],
        bullets: [...(s.bullets || [])],
      });
      order.push(heading);
    } else {
      const ex = merged.get(heading)!;
      ex.paragraphs.push(...(s.paragraphs || []));
      ex.bullets.push(...(s.bullets || []));
      changed = true;
    }
  }

  let sections = order.map((h) => {
    const s = merged.get(h)!;
    return {
      heading: s.heading,
      paragraphs: dedupeParagraphs(s.paragraphs),
      ...(s.bullets.length ? { bullets: dedupeParagraphs(s.bullets) } : {}),
    };
  });

  for (const s of sections) {
    if (!/faq/i.test(s.heading)) continue;
    const ps = s.paragraphs || [];
    if (ps.length >= 2 && !ps.some((p) => p.includes('?'))) {
      s.heading = 'Good to know';
      changed = true;
    }
  }

  if (sections !== grant.sections) changed = true;
  return { grant: { ...grant, sections }, changed };
}

const grants = JSON.parse(fs.readFileSync(GRANTS_PATH, 'utf-8')) as GrantProgram[];
let touched = 0;
const updated = grants.map((g) => {
  const { grant, changed } = mergeSections(g);
  if (changed) {
    touched += 1;
    console.log('merged sections:', g.id);
  }
  return grant;
});

console.log(`Touched ${touched} grants`);
if (APPLY) {
  fs.writeFileSync(GRANTS_PATH, `${JSON.stringify(updated, null, 2)}\n`);
}