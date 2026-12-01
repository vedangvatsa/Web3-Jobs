import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Ledger, LiveJob, Video } from './job-video-core.ts';
import { matchesSnapshot } from './job-video-core.ts';

const root = process.cwd();
const libraryPath = path.join(root, 'scripts/social/job-video-library.json');
const statePath = path.join(root, 'scripts/social/job-video-state.json');
const jobsPath = path.join(root, 'content/jobs-runtime.json');

export function currentVideoJobs(jobs: LiveJob[]): Map<string, LiveJob> {
  return new Map(jobs.filter(job => job.active !== false).map(job => [job.slug, job]));
}

export function pruneJobVideoLibrary(library: Video[], jobs: LiveJob[]): { kept: Video[]; removed: number } {
  const live = currentVideoJobs(jobs);
  const kept = library.filter(video => {
    const job = live.get(video.slug);
    return job ? matchesSnapshot(video, job) : false;
  });
  return { kept, removed: library.length - kept.length };
}

export function pruneVideoLedger(ledger: Ledger, validSlugs: Set<string>): Ledger {
  const slots = Object.fromEntries(
    Object.entries(ledger.slots)
      .map(([key, slugs]) => [key, slugs.filter(slug => validSlugs.has(slug))] as const)
      .filter(([, slugs]) => slugs.length > 0),
  );
  const jobs = Object.fromEntries(Object.entries(ledger.jobs).filter(([slug]) => validSlugs.has(slug)));
  return { version: 1, slots, jobs };
}

export function pruneJobVideos(options: { write?: boolean } = {}) {
  const library = JSON.parse(fs.readFileSync(libraryPath, 'utf8')) as Video[];
  const jobs = JSON.parse(fs.readFileSync(jobsPath, 'utf8')) as LiveJob[];
  const { kept, removed } = pruneJobVideoLibrary(library, jobs);
  const validSlugs = new Set(kept.map(video => video.slug));
  const ledger = JSON.parse(fs.readFileSync(statePath, 'utf8')) as Ledger;
  const nextLedger = pruneVideoLedger(ledger, validSlugs);
  const receiptSlugs = Object.keys(ledger.jobs).length;
  const prunedReceipts = receiptSlugs - Object.keys(nextLedger.jobs).length;
  const report = {
    libraryBefore: library.length,
    libraryAfter: kept.length,
    removedLibraryRows: removed,
    ledgerJobsBefore: receiptSlugs,
    ledgerJobsAfter: Object.keys(nextLedger.jobs).length,
    prunedReceipts,
  };
  if (options.write) {
    fs.writeFileSync(libraryPath, `${JSON.stringify(kept, null, 2)}\n`);
    fs.writeFileSync(statePath, `${JSON.stringify(nextLedger, null, 2)}\n`);
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const write = process.argv.includes('--write');
  console.log(JSON.stringify(pruneJobVideos({ write }), null, 2));
}