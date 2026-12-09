import { ingestRevolutCryptoJobs } from './lib/ingest-revolut-crypto';

ingestRevolutCryptoJobs().catch((err) => {
  console.error(err);
  process.exit(1);
});