#!/usr/bin/env tsx
/**
 * Apply content/kol-avatar-manual.json verified overrides to kols.json.
 * Each entry needs faviconUrl + evidence URL (no invented images).
 */
import fs from 'node:fs';
import path from 'node:path';
import { kolAvatarUrl, type Web3Kol } from '../src/lib/kol';

const ROOT = process.cwd();
const MANUAL_PATH = path.join(ROOT, 'content/kol-avatar-manual.json');
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const RUNTIME_PATH = path.join(ROOT, 'content/kols-runtime.json');

type ManualEntry = {
  faviconUrl: string;
  evidence: string;
  xHandle?: string;
  linkedin?: string;
};

function main() {
  if (!fs.existsSync(MANUAL_PATH)) {
    console.log('No manual file at', MANUAL_PATH);
    return;
  }
  const manual = JSON.parse(fs.readFileSync(MANUAL_PATH, 'utf8')) as Record<string, ManualEntry>;
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  let applied = 0;
  for (const kol of kols) {
    const m = manual[kol.slug];
    if (!m?.faviconUrl?.trim()) continue;
    kol.faviconUrl = m.faviconUrl.trim();
    if (m.xHandle) kol.xHandle = m.xHandle.replace(/^@/, '');
    if (m.linkedin) kol.socialLinks = { ...kol.socialLinks, linkedin: m.linkedin };
    applied += 1;
  }
  fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kols, null, 2)}\n`);
  const nonNull = kols.filter((k) => kolAvatarUrl({ ...k, xHandle: k.xHandle.replace(/^@/, '').trim() })).length;
  console.log(JSON.stringify({ applied, total: kols.length, kolAvatarUrlNonNull: nonNull }, null, 2));
}

main();