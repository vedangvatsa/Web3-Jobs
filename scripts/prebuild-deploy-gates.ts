#!/usr/bin/env tsx
import { execSync } from 'node:child_process';
import { JOB_AGE_BUILD_SNAPSHOT_ENV, withJobAgeBuildSnapshot } from './lib/job-age-build-snapshot';

const fast = process.env.FAH_FAST_PREBUILD === '1';

function run(cmd: string, env: NodeJS.ProcessEnv = process.env): void {
  execSync(cmd, { stdio: 'inherit', cwd: process.cwd(), env });
}

function fullGates(): void {
  run('npm run typecheck');
  run('npx tsx scripts/audit-detail-formatting.ts --jobs');
  run('npx tsx scripts/audit-detail-formatting.ts --events');
  run('npx tsx scripts/test-middleware.ts');
  run('npx tsx scripts/test-popup-root-pages.ts');
  run('npx tsx --test scripts/test-learn-pages.ts');
  run('npx tsx scripts/test-og-meta-articles.ts');
  run('npx tsx scripts/test-news-dedup.ts');
  run('npx tsx scripts/test-event-page-quality.ts');
  run('npm run test:seo-titles');
  run('npm run test:company-about');
  run('npx tsx scripts/test-job-page-content-quality.ts');
  run('npx tsx scripts/test-job-slug-reserved.ts');
  run('npx tsx scripts/test-job-slug-resolution.ts');
  run('npx tsx scripts/test-site-catalog-integrity.ts');
  run('npm run test:kol-avatars');
  run('npm run test:investor-favicons');
  run('npx tsx scripts/check-slug-collisions.ts');
  run('npx tsx scripts/check-sitemap-slugs.ts');
  run('npm run test:maps');
}

function fastGates(): void {
  console.log('[prebuild-gates] FAH_FAST_PREBUILD — smoke gates only');
  run('npx tsx scripts/test-middleware.ts');
  run('npx tsx scripts/test-link-preview-preview-path.ts');
  run('npx tsx scripts/test-popup-root-pages.ts');
  run('npx tsx --test scripts/test-learn-pages.ts');
  run('npx tsx scripts/test-job-slug-reserved.ts');
  run('npx tsx scripts/test-job-slug-resolution.ts');
  run('npx tsx scripts/test-site-catalog-integrity.ts');
  run('npm run test:kol-avatars');
  run('npm run test:investor-favicons');
  run('npx tsx scripts/check-slug-collisions.ts');
  run('npx tsx scripts/check-sitemap-slugs.ts');
}

function main(): void {
  run('npx tsx scripts/test-slug-types-sitemap-parity.ts');
  run('npx tsx scripts/test-static-route-sources.ts');
  if (fast) {
    fastGates();
    return;
  }
  run('npx tsx --test scripts/test-job-age-build-snapshot.ts');
  withJobAgeBuildSnapshot(authorization => run('npm run test:job-age', { ...process.env, [JOB_AGE_BUILD_SNAPSHOT_ENV]: authorization }));
  run('npm run test:job-schema');
  run('npx tsx scripts/test-event-schema.ts');
  run('npx tsx scripts/test-article-schema.ts');
  run('npx tsx --test scripts/test-event-address-reviews.ts');
  run('npm run test:prebuild-invalidation');
  run('npm run test:catalog-publication');
  run('npx tsx --test scripts/test-verified-job-corrections.ts');
  run('npm run test:nomads');
  run('npm run test:citizenship');
  run('npm run test:cbdcs');
  run('npx tsx scripts/test-glossary-bandwidth.ts');
  run('npx tsx scripts/test-ats-source-ownership.ts');
  run('npx tsx scripts/test-job-application-cleanup.ts');
  run('npx tsx scripts/test-responsive-images.ts');
  run('npm run test:social-previews');
  run('npx tsx scripts/test-published-event-slugs.ts');
  fullGates();
}

main();
