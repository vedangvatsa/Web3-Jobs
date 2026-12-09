#!/usr/bin/env tsx
/**
 * Set faviconUrl from Crunchbase person slug → unavatar LinkedIn when slug contains surname.
 */
import fs from 'node:fs';
import path from 'node:path';
import { kolAvatarUrl, linkedInVanitySlug, type Web3Kol } from '../src/lib/kol';

const KOLS_PATH = path.join(process.cwd(), 'content/kols.json');
const RUNTIME_PATH = path.join(process.cwd(), 'content/kols-runtime.json');

function surname(name: string): string {
  const parts = name
    .replace(/\./g, '')
    .split(/\s+/)
    .filter((p) => p && !/^(sr|jr|dr|mr|mrs|ms|ii|iii|iv)$/i.test(p));
  return (parts[parts.length - 1] || '').toLowerCase().replace(/[^a-z]/g, '');
}

function crunchbasePersonSlug(url: string | undefined): string | null {
  if (!url) return null;
  const m = url.match(/\/person\/([^/?#]+)/i);
  return m?.[1] ?? null;
}

function slugMatchesName(cbSlug: string, name: string): boolean {
  const sur = surname(name);
  if (sur.length < 4) return false;
  const norm = cbSlug.toLowerCase().replace(/-[a-f0-9]{4}$/i, '');
  return norm.includes(sur);
}

function main() {
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  let applied = 0;
  for (const kol of kols) {
    const handle = kol.xHandle.replace(/^@/, '').trim();
    if (kolAvatarUrl({ ...kol, xHandle: handle })) continue;
    const raw = crunchbasePersonSlug(kol.socialLinks?.crunchbase);
    if (!raw) continue;
    const liSlug = raw.replace(/-[a-f0-9]{4}$/i, '');
  const nameOk = slugMatchesName(raw, kol.name);
  const slugTokens = liSlug.toLowerCase().split('-').filter((t) => t.length >= 3);
  const nameTokens = kol.name
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  const tokenOverlap = slugTokens.some((t) => nameTokens.some((n) => n.includes(t) || t.includes(n)));
  if (!nameOk && !tokenOverlap) continue;
  kol.faviconUrl = `https://unavatar.io/linkedin/${encodeURIComponent(liSlug)}`;
  const existingLi = linkedInVanitySlug(kol.socialLinks?.linkedin);
  if (!existingLi) {
    kol.socialLinks = { ...kol.socialLinks, linkedin: `https://www.linkedin.com/in/${liSlug}` };
  }
  applied += 1;
}
  fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  const nonNull = kols.filter((k) => kolAvatarUrl({ ...k, xHandle: k.xHandle.replace(/^@/, '').trim() })).length;
  console.log(JSON.stringify({ applied, total: kols.length, kolAvatarUrlNonNull: nonNull }, null, 2));
}

main();