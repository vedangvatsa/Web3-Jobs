#!/usr/bin/env tsx
/** Delete on-disk letter-placeholder PNGs so cards use initials until mirror succeeds. */
import fs from 'node:fs';
import path from 'node:path';
import { kolLocalAvatarFilePath, type Web3Kol } from '../src/lib/kol';
import { auditKolAvatarQuality } from './lib/kol-avatar-quality';

const apply = process.argv.includes('--apply');

async function main() {
  const kols = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/kols.json'), 'utf8')) as Web3Kol[];
  const { flagged } = await auditKolAvatarQuality(kols);
  const letters = flagged.filter((f) => f.issues.includes('letter_placeholder'));
  if (!apply) {
    console.log(
      JSON.stringify(
        { dryRun: true, letterPlaceholders: letters.map((f) => f.slug) },
        null,
        2,
      ),
    );
    return;
  }
  let removed = 0;
  for (const f of letters) {
    const file = kolLocalAvatarFilePath(f.slug, 'png');
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
      removed += 1;
    }
  }
  console.log(JSON.stringify({ removed, slugs: letters.map((f) => f.slug) }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});