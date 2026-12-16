#!/usr/bin/env tsx
import { execSync } from 'node:child_process';
import {
  loadManifest,
  recordStep,
  saveManifest,
  shouldRunStep,
} from './lib/prebuild-manifest';
import { PREBUILD_DATA_STEPS, SITEMAP_STEP } from './lib/prebuild-steps';
import { assignJobSlugsInCacheFile } from './lib/job-slug-assignment';
import { retireRejectedJobSources } from './lib/retire-rejected-job-sources';
import { writeCatalogFreshness } from './lib/catalog-freshness.mjs';
import { retireIneligibleJobs } from './lib/retire-ineligible-jobs';
import { beginJobAgeBuildSnapshot, captureJobAgeBuildSnapshot, completeJobAgeBuildSnapshot, hasExpiredJobArtifacts } from './lib/job-age-build-snapshot';

const fast = process.env.FAH_FAST_PREBUILD === '1';

function run(cmd: string): void {
  execSync(cmd, { stdio: 'inherit', cwd: process.cwd(), env: process.env });
}

function syncPublicAssets(): void {
  run('npx tsx scripts/sync-public-catalog-assets.ts');
}

function main(): void {
  const ageBuild = beginJobAgeBuildSnapshot();
  let ageSnapshot: ReturnType<typeof captureJobAgeBuildSnapshot> | undefined;
  run('node scripts/retain-events.mjs');
  if (fast) {
    console.log('[prebuild-data] optimize-static-images: skipped (FAH_FAST)');
  } else {
    run('npx tsx scripts/optimize-static-images.ts');
  }
  const manifest = loadManifest();
  let ran = 0;

  const dirtyOutputs = new Set<string>();
  const ageCleanup = retireIneligibleJobs();
  if (ageCleanup.removedJobs) dirtyOutputs.add('content/jobs-cache.json');
  const retired = retireRejectedJobSources();
  if (retired.removedJobs) dirtyOutputs.add('content/jobs-cache.json');
  const jobSlugs = assignJobSlugsInCacheFile('content/jobs-cache.json');
  if (jobSlugs.wrote) dirtyOutputs.add('content/jobs-cache.json');
  for (const step of PREBUILD_DATA_STEPS) {
    const cutoff = Date.now();
    const agedOut = step.id === 'jobs-runtime' && hasExpiredJobArtifacts(process.cwd(), cutoff);
    if (shouldRunStep(step, manifest, fast, dirtyOutputs) || agedOut) {
      if (agedOut) console.log('[prebuild-data] jobs-runtime: posting deadline crossed → refresh');
      run(step.command);
      recordStep(manifest, step);
      for (const output of step.outputs) dirtyOutputs.add(output);
      ran += 1;
    }
    if (step.id === 'jobs-runtime') ageSnapshot = captureJobAgeBuildSnapshot(ageBuild, cutoff);
  }

  // Sitemap validation runs in the next prebuild stage, so refresh it first.
  if (shouldRunStep(SITEMAP_STEP, manifest, fast, dirtyOutputs)) {
    run(SITEMAP_STEP.command);
    recordStep(manifest, SITEMAP_STEP);
    ran += 1;
  }

  saveManifest(manifest);
  run('npx tsx scripts/prune-expired-job-assets.ts');
  syncPublicAssets();
  run('npx tsx scripts/generate-responsive-images.ts');
  run('npx tsx scripts/precompute-og-previews.ts');
  run('npx tsx scripts/prune-responsive-images.ts --apply');
  writeCatalogFreshness(process.cwd());
  completeJobAgeBuildSnapshot(ageSnapshot);
  console.log(`[prebuild-data-prep] finished (${ran} step(s) executed, FAH_FAST=${fast})`);
}

main();
