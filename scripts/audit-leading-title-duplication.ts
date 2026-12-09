#!/usr/bin/env tsx
/**
 * Report jobs whose stored description still opens with a repeat of the catalog title.
 * Run: npx tsx scripts/audit-leading-title-duplication.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Job } from '../src/types';
import { getJobs } from '../src/lib/jobs';
import { getJobContentKey } from '../src/lib/job-slugs';
import { descriptionPlainStartsWithTitle } from '../src/lib/strip-leading-job-title';
import {
  getJobDescriptionShardFilename,
  getJobDescriptionShardIndex,
  isJobDescriptionShard,
} from '../src/lib/job-description-shards';
import { seedDescriptionShardCache } from '../src/lib/job-description-shard-loader';

function preloadDescriptionShardForJob(job: Job): void {
  const filename = getJobDescriptionShardFilename(getJobDescriptionShardIndex(job));
  const shardPath = path.join(process.cwd(), 'content/job-description-shards', filename);
  if (!fs.existsSync(shardPath)) return;
  const parsed: unknown = JSON.parse(fs.readFileSync(shardPath, 'utf8'));
  if (!isJobDescriptionShard(parsed)) return;
  seedDescriptionShardCache(filename, parsed);
}

function rawFromShard(job: Job): string {
  const filename = getJobDescriptionShardFilename(getJobDescriptionShardIndex(job));
  const shardPath = path.join(process.cwd(), 'content/job-description-shards', filename);
  if (!fs.existsSync(shardPath)) return '';
  const shard = JSON.parse(fs.readFileSync(shardPath, 'utf8')) as {
    descriptions: Record<string, string>;
    aliases?: Record<string, string>;
  };
  const key = getJobContentKey(job);
  return (
    shard.descriptions[shard.aliases?.[key] || key]
    || shard.descriptions[job.id || '']
    || shard.descriptions[job.slug || '']
    || ''
  );
}

async function main(): Promise<void> {
  const jobs = await getJobs();
  for (const job of jobs) preloadDescriptionShardForJob(job);

  const hits: Array<{ slug: string; title: string }> = [];
  for (const job of jobs) {
    if (!job.slug || !job.title) continue;
    const raw = rawFromShard(job);
    if (!raw || raw.length < 20) continue;
    if (descriptionPlainStartsWithTitle(job.title, raw)) {
      hits.push({ slug: job.slug, title: job.title });
    }
  }

  console.log(JSON.stringify({ count: hits.length, slugs: hits.map((h) => h.slug), sample: hits.slice(0, 40) }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});