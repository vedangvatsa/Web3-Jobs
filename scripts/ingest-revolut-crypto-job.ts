import { ingestRevolutJobs } from './lib/ingest-revolut-crypto';

ingestRevolutJobs().catch((err) => {
  console.error(err);
  process.exit(1);
});