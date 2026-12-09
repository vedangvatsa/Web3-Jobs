#!/usr/bin/env tsx
import { ingestWeb3MarketingAgencies } from './lib/ingest-web3-marketing-agencies';

async function main() {
  const { added } = await ingestWeb3MarketingAgencies();
  const byCompany = new Map<string, number>();
  for (const job of added) {
    byCompany.set(job.company, (byCompany.get(job.company) || 0) + 1);
  }
  console.log(`Web3 marketing agencies: ${added.length} jobs in cache`);
  for (const [company, count] of [...byCompany.entries()].sort()) {
    console.log(`  ${company}: ${count}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});