#!/usr/bin/env tsx
import fs from 'node:fs';
import path from 'node:path';
import { kolAvatarUrl, linkedInVanitySlug, type Web3Kol } from '../src/lib/kol';

const KOLS_PATH = path.join(process.cwd(), 'content/kols.json');
const OUT_PATH = path.join(process.cwd(), 'content/kol-avatar-gaps.json');

function main() {
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  const generatedAt = new Date().toISOString();
  const gaps = kols
    .map((kol) => {
      const xHandle = kol.xHandle.replace(/^@/, '').trim();
      const normalized = { ...kol, xHandle };
      const resolved = kolAvatarUrl(normalized);
      if (resolved) return null;
      return {
        slug: kol.slug,
        name: kol.name,
        xHandle: kol.xHandle,
        faviconUrl: kol.faviconUrl ?? null,
        socialLinks: kol.socialLinks ?? {},
        linkedInVanitySlug: linkedInVanitySlug(kol.socialLinks?.linkedin) ?? null,
        reason:
          !kol.faviconUrl?.trim() && !xHandle && !linkedInVanitySlug(kol.socialLinks?.linkedin)
            ? 'no_x_no_linkedin_no_favicon'
            : !kol.faviconUrl?.trim() && !xHandle
              ? 'linkedin_only_unresolved_at_resolve'
              : 'missing_favicon_and_handles',
      };
    })
    .filter(Boolean);

  const report = {
    generatedAt,
    totalKols: kols.length,
    gapsCount: gaps.length,
    kolAvatarUrlNonNull: kols.length - gaps.length,
    gaps,
  };
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ gapsCount: gaps.length, out: OUT_PATH }, null, 2));
}

main();