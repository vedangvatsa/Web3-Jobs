#!/usr/bin/env tsx
/**
 * Static guard: every root sitemap collection must be indexed in generate-slug-types
 * and appear in slug-types.json. Catches drift before FAH prebuild (check-sitemap-slugs).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_SLUG_COLLECTIONS, SLUG_TYPES_ROOT_KEYS } from './lib/root-slug-collections';

const ROOT = path.resolve(import.meta.dirname, '..');

function read(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

const sitemapBuild = read('src/lib/sitemap-build.ts');
const generator = read('scripts/generate-slug-types.ts');
const slugTypes = JSON.parse(read('content/slug-types.json')) as Record<string, unknown>;

for (const col of ROOT_SLUG_COLLECTIONS) {
  assert.ok(
    sitemapBuild.includes(`...${col.sitemapRoutesVar}`),
    `sitemap-build.ts must spread ...${col.sitemapRoutesVar} for slug-types key "${col.slugTypesKey}"`,
  );
  assert.ok(
    generator.includes(col.generatorSet),
    `generate-slug-types.ts must populate ${col.generatorSet} for slug-types key "${col.slugTypesKey}"`,
  );
  assert.ok(
    generator.includes(`${col.slugTypesKey}:`),
    `generate-slug-types.ts out object must include key "${col.slugTypesKey}"`,
  );
  assert.ok(
    Array.isArray(slugTypes[col.slugTypesKey]),
    `content/slug-types.json must include array key "${col.slugTypesKey}" (run generate-slug-types)`,
  );
}

for (const key of SLUG_TYPES_ROOT_KEYS) {
  assert.ok(key in slugTypes, `slug-types.json missing documented root key "${key}"`);
}

console.log(`[test-slug-types-sitemap-parity] OK — ${ROOT_SLUG_COLLECTIONS.length} root collections aligned.`);