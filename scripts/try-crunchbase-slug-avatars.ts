#!/usr/bin/env tsx
import fs from 'node:fs';

const gaps = JSON.parse(fs.readFileSync('content/kol-avatar-gaps.json', 'utf8')).gaps as Array<{
  slug: string;
  socialLinks?: { crunchbase?: string };
}>;

async function ok(url: string): Promise<boolean> {
  try {
    const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10_000) });
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    return r.ok && (ct.includes('jpeg') || ct.includes('png') || ct.includes('webp'));
  } catch {
    return false;
  }
}

async function main() {
  for (const g of gaps) {
    const cb = g.socialLinks?.crunchbase || '';
    const person = cb.split('/person/')[1]?.split('?')[0];
    if (!person) continue;
    const candidates = [person, person.replace(/-[a-f0-9]{4}$/i, '')];
    for (const c of candidates) {
      const url = `https://unavatar.io/linkedin/${encodeURIComponent(c)}`;
      if (await ok(url)) {
        console.log(g.slug, c, url);
        break;
      }
    }
  }
}

main();