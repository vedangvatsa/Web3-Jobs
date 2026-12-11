#!/usr/bin/env tsx
/**
 * Copy every runtime catalog the site needs into `.next/standalone`.
 * Without this, FAH cold starts miss content/public files and detail pages 404.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { assertStandalonePublicAssets, requiredBuildStaticAssets } from './lib/standalone-public-assets';
import { writeCatalogFreshness } from './lib/catalog-freshness.mjs';

const ROOT = process.cwd();
const STANDALONE = path.join(ROOT, '.next', 'standalone');

const FILES = [
  'content/jobs-runtime.json',
  'content/homepage-jobs.json',
  'content/job-date-history.json',
  'content/job-date-provenance.json',
  'content/job-age-paths.json',
  'content/job-age-page-scopes.json',
  'content/removed-job-listings.json',
  'content/removed-job-paths.json',
  'content/recovered-job-redirects.json',
  'content/events-runtime.json',
  'content/glossary-runtime.json',
  'content/companies-runtime.json',
  'content/company-profiles-runtime.json',
  'content/company-profile-overrides.json',
  'content/company-branding.json',
  'content/company-socials.json',
  'content/articles-index.json',
  'content/news-cache.json',
  'content/slug-types.json',
  'content/legacy-slugs-archive.json',
  'content/learn-runtime.json',
  'content/learn-routes.json',
  'content/pseo-resources-runtime.json',
  'content/company-logos-index.json',
  'content/image-redirects.json',
  'content/social-preview-image-cache.json',
  'content/responsive-images.json',
  'content/social-image-info.json',
  'content/latest-articles.json',
  'content/sitemap-routes.json',
  'public/favicon.ico',
  'public/favicon-16x16.png',
  'public/favicon-32x32.png',
  'public/icon.png',
  'public/icon-512.png',
  'public/apple-icon.png',
  'public/logo-bimi.svg',
  'public/logo/HashtagWeb3.png',
];

const DIRS = [
  ['content/job-shards', 'content/job-shards'],
  ['content/job-description-shards', 'content/job-description-shards'],
  ['content/articles', 'content/articles'],
  ['content/glossary', 'content/glossary'],
  ['public/data', 'public/data'],
  ['public/job-shards', 'public/job-shards'],
  ['public/job-description-shards', 'public/job-description-shards'],
  ['public/articles-data', 'public/articles-data'],
  ['public/logo', 'public/logo'],
  ['public/events', 'public/events'],
  ['public/images', 'public/images'],
  ['public/preview', 'public/preview'],
  ['public/popups', 'public/popups'],
  ['public/visualizers', 'public/visualizers'],
  ['public/og', 'public/og'],
];

/** Top-level public/ entries copied wholesale (dirs above are copied explicitly). */
const PUBLIC_ROOT_SKIP = new Set([
  'data',
  'job-shards',
  'job-description-shards',
  'articles-data',
  'logo',
  'events',
  'images',
  'preview',
  'popups',
  'visualizers',
  'og',
]);

function copyFile(rel: string): void {
  const src = path.join(ROOT, rel);
  if (!fs.existsSync(src)) {
    console.warn(`[copy-standalone-catalogs] skip missing ${rel}`);
    return;
  }
  const dest = path.join(STANDALONE, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function copyDir(srcRel: string, destRel: string): void {
  const src = path.join(ROOT, srcRel);
  if (!fs.existsSync(src)) {
    console.warn(`[copy-standalone-catalogs] skip missing dir ${srcRel}`);
    return;
  }
  const dest = path.join(STANDALONE, destRel);
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(src, dest, { recursive: true });
}

function copyPublicRootFiles(): void {
  const publicRoot = path.join(ROOT, 'public');
  if (!fs.existsSync(publicRoot)) return;
  for (const name of fs.readdirSync(publicRoot)) {
    if (PUBLIC_ROOT_SKIP.has(name)) continue;
    const rel = path.join('public', name);
    const src = path.join(ROOT, rel);
    const dest = path.join(STANDALONE, rel);
    if (fs.statSync(src).isDirectory()) {
      copyDir(rel, rel);
    } else {
      copyFile(rel);
    }
  }
}

function copyBuildStatic(): number {
  const source = path.join(ROOT, '.next', 'static');
  const destination = path.join(STANDALONE, '.next', 'static');
  for (const directory of [path.join(ROOT, '.next'), STANDALONE, path.dirname(destination), destination]) {
    const entry = fs.lstatSync(directory, { throwIfNoEntry: false });
    assert.ok(!entry || entry.isDirectory(), `Expected a real build directory (no symlinks): ${directory}`);
  }
  const assets = requiredBuildStaticAssets(ROOT);
  fs.rmSync(destination, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(source, destination, { recursive: true, force: false, errorOnExist: true });
  return assets.length;
}

function main(): void {
  if (!fs.lstatSync(STANDALONE, { throwIfNoEntry: false })) {
    console.log('[copy-standalone-catalogs] no .next/standalone — skip');
    return;
  }
  const staticCount = copyBuildStatic();
  writeCatalogFreshness(ROOT);
  for (const file of FILES) copyFile(file);
  if (fs.existsSync(path.join(ROOT, '.next', 'BUILD_ID'))) {
    copyFile('.next/BUILD_ID');
  }
  for (const [src, dest] of DIRS) copyDir(src, dest);
  copyPublicRootFiles();

  if (process.env.CF_CONTAINER_BUILD === '1') {
    console.log('[copy-standalone-catalogs] CF_CONTAINER_BUILD — skip exhaustive public asset parity check');
  } else {
    assertStandalonePublicAssets(ROOT, STANDALONE, { requireBuildStatic: true });
  }
  console.log(`[copy-standalone-catalogs] site catalogs and ${staticCount} generated static assets copied and byte-verified in .next/standalone`);
}

main();
