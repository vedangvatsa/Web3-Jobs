#!/usr/bin/env tsx
/**
 * HEAD-check every KOL faviconUrl (and optional on-disk /logo/kols/{slug}.webp).
 *
 *   npx tsx scripts/audit-kol-avatar-load.ts [--json-out=content/kol-avatar-load-audit.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { kolAvatarSources, resolveKolLocalAvatarPublicPath, type Web3Kol } from '../src/lib/kol';
import { headImageOk } from './lib/kol-avatar-mirror';

const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const jsonOut = process.argv.find((a) => a.startsWith('--json-out='))?.split('=')[1];

async function checkPublicUrl(url: string): Promise<{ ok: boolean; status: string }> {
  if (url.startsWith('/')) {
    const file = path.join(ROOT, 'public', url.replace(/^\//, ''));
    if (fs.existsSync(file) && fs.statSync(file).size > 200) return { ok: true, status: 'local_file' };
    return { ok: false, status: 'missing_local_file' };
  }
  try {
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(20_000) });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    const image = res.ok && (ct.includes('image/') || ct.includes('octet-stream'));
    return { ok: image, status: `${res.status} ${ct || 'no-ct'}` };
  } catch (e) {
    return { ok: false, status: e instanceof Error ? e.message : 'error' };
  }
}

async function main() {
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  const failures: Array<{
    slug: string;
    name: string;
    faviconUrl: string | null;
    logoSrc: string | null;
    fallback: string | null;
    localFile: boolean;
    checks: Record<string, string>;
  }> = [];

  let localFiles = 0;
  let okUrls = 0;

  for (const kol of kols) {
    const localPublic = resolveKolLocalAvatarPublicPath(kol.slug);
    const hasLocal = Boolean(localPublic);
    if (hasLocal) localFiles += 1;

    const { logoSrc, faviconUrl } = kolAvatarSources({ ...kol, slug: kol.slug });
    const primary = logoSrc ?? faviconUrl;
    if (!primary) {
      failures.push({
        slug: kol.slug,
        name: kol.name,
        faviconUrl: kol.faviconUrl ?? null,
        logoSrc,
        fallback: faviconUrl,
        localFile: hasLocal,
        checks: { primary: 'none' },
      });
      continue;
    }

    const check = await checkPublicUrl(primary);
    if (check.ok) {
      okUrls += 1;
    } else {
      failures.push({
        slug: kol.slug,
        name: kol.name,
        faviconUrl: kol.faviconUrl ?? null,
        logoSrc,
        fallback: faviconUrl,
        localFile: hasLocal,
        checks: { primary: check.status },
      });
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    total: kols.length,
    localAvatarFiles: localFiles,
    primaryLoadOk: okUrls,
    failures: failures.length,
    sampleFailures: failures.slice(0, 50),
  };

  console.log(JSON.stringify({ total: report.total, localAvatarFiles: localFiles, primaryLoadOk: okUrls, failures: failures.length }, null, 2));
  if (jsonOut) {
    fs.writeFileSync(path.join(ROOT, jsonOut), `${JSON.stringify(report, null, 2)}\n`);
    console.log(`Wrote ${jsonOut}`);
  }

  if (failures.length > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});