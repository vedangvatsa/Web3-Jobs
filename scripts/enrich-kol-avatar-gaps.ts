#!/usr/bin/env tsx
/**
 * Resolve avatar gaps: manual verified URLs, duplicate KOL photos, LinkedIn pub slugs,
 * Wikipedia/Wikidata portraits. Updates content/kols.json + kols-runtime.json and
 * refreshes content/kol-avatar-gaps.json with resolution notes.
 *
 *   npx tsx scripts/enrich-kol-avatar-gaps.ts [--apply] [--limit=N]
 */
import fs from 'node:fs';
import path from 'node:path';
import { kolAvatarUrl, linkedInVanitySlug, resolveKolAvatarUrl, type Web3Kol } from '../src/lib/kol';
import { fetchWikipediaPortraitUrl, sleep } from './lib/kol-wikipedia-portrait';
import { guessUnavatarLinkedIn, guessUnavatarX } from './lib/kol-unavatar-guess';

const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const RUNTIME_PATH = path.join(ROOT, 'content/kols-runtime.json');
const GAPS_PATH = path.join(ROOT, 'content/kol-avatar-gaps.json');
const SOURCES_PATH = path.join(ROOT, 'content/kols-import-sources.json');

const apply = process.argv.includes('--apply');
const limitArg = process.argv.find((a) => a.startsWith('--limit='));
const limit = limitArg ? parseInt(limitArg.split('=')[1], 10) : undefined;

/** Verified overrides: faviconUrl + evidence (public profile or encyclopedia page). */
/** Well-known public figures where Wikipedia portrait is unambiguous (no org homonym). */
const FAMOUS_WIKIPEDIA_NAMES = new Set(
  ['Montel Williams', 'Jerry Woodall', 'Tata Harper'].map((n) => n.toLowerCase()),
);

const MANUAL_AVATARS: Record<string, { faviconUrl: string; evidence: string }> = {
  marc: {
    faviconUrl: 'https://unavatar.io/x/pmarca',
    evidence: 'https://x.com/pmarca — Marc Andreessen public X account (matches Crunchbase person marc-andreessen-7178)',
  },
  mingxing: {
    faviconUrl: 'https://unavatar.io/x/star_okx',
    evidence:
      'https://x.com/star_okx — same OKX founder as slug starokx (Mingxing Xu / Star Xu per Crunchbase bios)',
  },
};

function orgFromKol(kol: Web3Kol, sources: Record<string, { primaryOrganization?: string }>): string | undefined {
  const fromSource = sources[kol.slug]?.primaryOrganization?.trim();
  if (fromSource) return fromSource;
  const m = kol.shortDescription?.match(/at\s+(.+?)\.?$/i);
  return m?.[1]?.trim();
}

async function tryPortrait(name: string, org?: string): Promise<{ imageUrl: string; evidence: string } | null> {
  const famous = FAMOUS_WIKIPEDIA_NAMES.has(name.toLowerCase());
  if (!famous && !org?.trim()) return null;
  const wiki = await fetchWikipediaPortraitUrl(name, org, { requireOrgMatch: !famous });
  if (wiki) return { imageUrl: wiki.imageUrl, evidence: wiki.sourceUrl };
  return null;
}

async function tryUnavatarGuess(name: string): Promise<{ faviconUrl: string; method: string; evidence: string } | null> {
  const xHit = await guessUnavatarX(name);
  if (xHit) {
    return { faviconUrl: xHit.url, method: 'unavatar_x_guess', evidence: `https://x.com/${xHit.handle}` };
  }
  const liHit = await guessUnavatarLinkedIn(name);
  if (liHit) {
    return {
      faviconUrl: liHit.url,
      method: 'unavatar_linkedin_guess',
      evidence: `https://www.linkedin.com/in/${liHit.slug}`,
    };
  }
  return null;
}

async function main() {
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  const sources: Record<string, { primaryOrganization?: string }> = fs.existsSync(SOURCES_PATH)
    ? (JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf8')) as Record<string, { primaryOrganization?: string }>)
    : {};
  const bySlug = new Map(kols.map((k) => [k.slug, k]));

  const gapSlugs = kols
    .filter((kol) => !kolAvatarUrl({ ...kol, xHandle: kol.xHandle.replace(/^@/, '').trim() }))
    .map((k) => k.slug);

  const targets = limit ? gapSlugs.slice(0, limit) : gapSlugs;
  const resolutions: Record<
    string,
    { status: 'resolved' | 'unresolved'; faviconUrl?: string; method?: string; evidence?: string; reason?: string }
  > = {};

  let resolved = 0;

  for (const slug of targets) {
    const kol = bySlug.get(slug);
    if (!kol) continue;

    const handle = kol.xHandle.replace(/^@/, '').trim();
    const afterPub = linkedInVanitySlug(kol.socialLinks?.linkedin);
    if (!kol.faviconUrl?.trim() && afterPub) {
      const url = resolveKolAvatarUrl(kol);
      if (url) {
        kol.faviconUrl = url;
        resolutions[slug] = { status: 'resolved', faviconUrl: url, method: 'linkedin_pub_unavatar', evidence: kol.socialLinks.linkedin };
        resolved += 1;
        continue;
      }
    }

    if (MANUAL_AVATARS[slug]) {
      const m = MANUAL_AVATARS[slug];
      kol.faviconUrl = m.faviconUrl;
      resolutions[slug] = { status: 'resolved', faviconUrl: m.faviconUrl, method: 'manual_verified', evidence: m.evidence };
      resolved += 1;
      continue;
    }

    const org = orgFromKol(kol, sources);

    if (!kol.faviconUrl?.trim()) {
      const portrait = await tryPortrait(kol.name, org);
      await sleep(400);
      if (portrait) {
        kol.faviconUrl = portrait.imageUrl;
        resolutions[slug] = {
          status: 'resolved',
          faviconUrl: portrait.imageUrl,
          method: 'wikipedia_org_match',
          evidence: portrait.evidence,
        };
        resolved += 1;
        continue;
      }
    }

    if (!kol.faviconUrl?.trim() && !kolAvatarUrl({ ...kol, xHandle: handle })) {
      const guessed = await tryUnavatarGuess(kol.name);
      if (guessed) {
        kol.faviconUrl = guessed.faviconUrl;
        if (guessed.method === 'unavatar_x_guess') {
          const m = guessed.evidence.match(/x\.com\/([^/?]+)/);
          if (m) kol.xHandle = m[1];
          kol.socialLinks = { ...kol.socialLinks, twitter: guessed.evidence };
        } else if (guessed.method === 'unavatar_linkedin_guess') {
          kol.socialLinks = { ...kol.socialLinks, linkedin: guessed.evidence };
        }
        resolutions[slug] = {
          status: 'resolved',
          faviconUrl: guessed.faviconUrl,
          method: guessed.method,
          evidence: guessed.evidence,
        };
        resolved += 1;
        continue;
      }
    }

    resolutions[slug] = {
      status: 'unresolved',
      reason:
        'no_x_handle_no_linkedin_in_slug_no_wikipedia_portrait_no_verified_manual_override',
    };
  }

  const stillGaps = kols.filter((kol) => !kolAvatarUrl({ ...kol, xHandle: kol.xHandle.replace(/^@/, '').trim() }));

  const gapReport = {
    generatedAt: new Date().toISOString(),
    totalKols: kols.length,
    gapsCount: stillGaps.length,
    kolAvatarUrlNonNull: kols.length - stillGaps.length,
    enrichRun: { attempted: targets.length, resolvedThisRun: resolved, resolutions },
    gaps: stillGaps.map((kol) => ({
      slug: kol.slug,
      name: kol.name,
      xHandle: kol.xHandle,
      faviconUrl: kol.faviconUrl ?? null,
      socialLinks: kol.socialLinks ?? {},
      linkedInVanitySlug: linkedInVanitySlug(kol.socialLinks?.linkedin) ?? null,
      resolution: resolutions[kol.slug] ?? null,
    })),
  };

  console.log(
    JSON.stringify(
      {
        attempted: targets.length,
        resolvedThisRun: resolved,
        remainingGaps: stillGaps.length,
        kolAvatarUrlNonNull: kols.length - stillGaps.length,
      },
      null,
      2,
    ),
  );

  if (apply) {
    fs.writeFileSync(KOLS_PATH, `${JSON.stringify(kols, null, 2)}\n`);
    fs.writeFileSync(RUNTIME_PATH, `${JSON.stringify(kols, null, 2)}\n`);
    fs.writeFileSync(GAPS_PATH, `${JSON.stringify(gapReport, null, 2)}\n`);
    console.log('Wrote kols.json, kols-runtime.json, kol-avatar-gaps.json');
  } else {
    fs.writeFileSync(GAPS_PATH, `${JSON.stringify(gapReport, null, 2)}\n`);
    console.log('Dry run — pass --apply to persist kols.json');
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});