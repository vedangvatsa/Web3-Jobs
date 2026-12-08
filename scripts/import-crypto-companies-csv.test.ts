import assert from 'node:assert/strict';
import { discoverAtsBoardsFromHtml, slugProbePlausible } from './lib/ats-board-probe';
import { employerAlreadyListed, loadExistingEmployerInventory } from './lib/existing-employer-inventory';

assert.ok(discoverAtsBoardsFromHtml('https://boards.greenhouse.io/acme/jobs').length === 1);
assert.ok(discoverAtsBoardsFromHtml('https://jobs.ashbyhq.com/kamino').some((b) => b.board === 'kamino'));
assert.equal(slugProbePlausible('layerzero-labs', 'layerzerolabs'), true);
assert.equal(slugProbePlausible('find-satoshi-lab', 'gearbox'), false);

const inv = loadExistingEmployerInventory();
assert.ok(inv.configuredAts.has('greenhouse:coinbase'));
assert.ok(employerAlreadyListed('Coinbase', inv).skip);

console.log('import-crypto-companies-csv tests passed');