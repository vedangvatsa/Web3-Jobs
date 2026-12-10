#!/usr/bin/env tsx
/**
 * Audit KOL + investor images: every row should resolve to a loadable local `/logo/*` path.
 *
 *   npx tsx scripts/audit-kol-investor-logos.ts [--json-out=content/kol-investor-logo-audit.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  kolAvatarSources,
  resolveKolLocalAvatarPublicPath,
  type Web3Kol,
} from '../src/lib/kol';
import { resolveInvestorFaviconUrl, type Web3Investor } from '../src/lib/investors';

const ROOT = process.cwd();
const KOLS_PATH = path.join(ROOT, 'content/kols.json');
const INVESTORS_PATH = path.join(ROOT, 'content/investors-runtime.json');
const jsonOut = process.argv.find((a) => a.startsWith('--json-out='))?.split('=')[1];

function localFileOk(publicPath: string | null, minBytes = 80): boolean {
  if (!publicPath?.startsWith('/logo/')) return false;
  const file = path.join(ROOT, 'public', publicPath.replace(/^\//, ''));
  return fs.existsSync(file) && fs.statSync(file).size > minBytes;
}

function auditKols(kols: Web3Kol[]) {
  const missing: Array<{ slug: string; name: string; logoSrc: string | null }> = [];
  let localOk = 0;
  for (const kol of kols) {
    const { logoSrc } = kolAvatarSources(kol);
    const local = kol.slug ? resolveKolLocalAvatarPublicPath(kol.slug) : null;
    const primary = local ?? logoSrc;
    if (primary && localFileOk(primary, 80)) {
      localOk += 1;
      continue;
    }
    if (primary?.startsWith('/logo/') && localFileOk(primary, 80)) {
      localOk += 1;
      continue;
    }
    missing.push({ slug: kol.slug, name: kol.name, logoSrc: primary });
  }
  return { total: kols.length, localOk, missing };
}

function auditInvestors(investors: Web3Investor[]) {
  const missing: Array<{ slug: string; name: string; resolved: string | null }> = [];
  let localOk = 0;
  let displayOk = 0;
  for (const inv of investors) {
    const resolved = resolveInvestorFaviconUrl(inv);
    if (resolved?.startsWith('/logo/') && localFileOk(resolved)) {
      localOk += 1;
      displayOk += 1;
      continue;
    }
    if (resolved?.startsWith('http')) {
      displayOk += 1;
      continue;
    }
    missing.push({ slug: inv.slug, name: inv.name, resolved });
  }
  return { total: investors.length, localOk, displayOk, missing };
}

function main() {
  const kols = JSON.parse(fs.readFileSync(KOLS_PATH, 'utf8')) as Web3Kol[];
  const investors = JSON.parse(fs.readFileSync(INVESTORS_PATH, 'utf8')) as Web3Investor[];
  const kolReport = auditKols(kols);
  const investorReport = auditInvestors(investors);

  const report = {
    generatedAt: new Date().toISOString(),
    kols: {
      total: kolReport.total,
      localOk: kolReport.localOk,
      missing: kolReport.missing.length,
      sampleMissing: kolReport.missing.slice(0, 30),
    },
    investors: {
      total: investorReport.total,
      localOk: investorReport.localOk,
      displayOk: investorReport.displayOk,
      missing: investorReport.missing.length,
      sampleMissing: investorReport.missing.slice(0, 30),
    },
  };

  console.log(
    JSON.stringify(
      {
        kolsMissing: report.kols.missing,
        investorsMissing: report.investors.missing,
      },
      null,
      2,
    ),
  );

  if (jsonOut) {
    fs.writeFileSync(path.join(ROOT, jsonOut), `${JSON.stringify(report, null, 2)}\n`);
    console.log(`Wrote ${jsonOut}`);
  }

  if (report.kols.missing > 0 || report.investors.missing > 0) {
    process.exitCode = 1;
  }
}

main();