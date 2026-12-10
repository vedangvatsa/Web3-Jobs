#!/usr/bin/env tsx
/**
 * Gate: KOL directory cards must resolve to on-disk portraits (not letter placeholders).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  kolAvatarSources,
  kolLocalAvatarPublicPath,
  resolveKolLocalAvatarPublicPath,
  type Web3Kol,
} from '../src/lib/kol';
import { auditKolAvatarQuality } from './lib/kol-avatar-quality';

const MAX_LETTER_PLACEHOLDERS = 0;
const MAX_MISSING_LOCAL_FILES = 24;
const MIN_RESOLVED_FRACTION = 0.99;

async function main() {
  const kols = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'content/kols.json'), 'utf8'),
  ) as Web3Kol[];

  let resolved = 0;
  for (const kol of kols) {
    const { logoSrc } = kolAvatarSources({ ...kol, slug: kol.slug });
    const local = resolveKolLocalAvatarPublicPath(kol.slug);
    const primary = local ?? logoSrc;
    assert.ok(primary, `KOL ${kol.slug} has no avatar URL`);
    assert.ok(primary.startsWith('/logo/kols/'), `KOL ${kol.slug} must use local /logo/kols path, got ${primary}`);
    assert.equal(
      kol.faviconUrl?.trim(),
      kolLocalAvatarPublicPath(kol.slug),
      `KOL ${kol.slug} faviconUrl must match slug PNG path`,
    );
    resolved += 1;
  }

  assert.ok(resolved / kols.length >= MIN_RESOLVED_FRACTION, 'too many KOLs lack resolved avatar URLs');

  const { flagged } = await auditKolAvatarQuality(kols);
  const letters = flagged.filter((f) => f.issues.includes('letter_placeholder'));
  const missing = flagged.filter((f) => f.issues.includes('missing_file'));
  assert.ok(
    letters.length <= MAX_LETTER_PLACEHOLDERS,
    `letter placeholders on disk: ${letters.length} — run remove-kol-letter-placeholders.ts --apply then mirror:kol-avatars --replace-placeholders --apply. Sample: ${letters
      .slice(0, 5)
      .map((f) => f.slug)
      .join(', ')}`,
  );
  assert.ok(
    missing.length <= MAX_MISSING_LOCAL_FILES,
    `missing local KOL PNGs: ${missing.length} (max ${MAX_MISSING_LOCAL_FILES}). Run mirror:kol-avatars --missing-only --apply`,
  );
  console.log(
    `kol avatar integrity OK (${kols.length} KOLs, ${letters.length} letter placeholders, ${missing.length} missing files)`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});