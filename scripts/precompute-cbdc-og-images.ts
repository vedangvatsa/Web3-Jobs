/**
 * Static CBDC programme OG cards (1200×630). Same chrome as job/page OG images.
 * Writes public/og/cbdcs/{slug}.png + manifest `cbdc:{slug}` keys.
 * Usage: npx tsx scripts/precompute-cbdc-og-images.ts [--if-missing] [--limit N]
 */
import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { compressOgPng } from './lib/og-png-compress';
import { getCbdcsSync } from '../src/lib/cbdcs';
import { getCbdcDisplayCurrency } from '../src/lib/cbdc-display';
import { CBDC_OG_VERSION } from '../src/lib/cbdc-og';
import type { CbdcProfile } from '../src/types';

const ROOT = process.cwd();
const OUT_CBDCS = path.join(ROOT, 'public', 'og', 'cbdcs');
const MANIFEST_PATH = path.join(ROOT, 'public', 'og', 'manifest.json');
const FONT_PATH = path.join(ROOT, 'scripts', 'social', 'fonts', 'Inter-Bold.ttf');
const WIDTH = 1200;
const HEIGHT = 630;
const VERSION = `og-cbdc-v${CBDC_OG_VERSION}`;
const CONCURRENCY = Math.max(
  1,
  Math.min(16, Number(process.env.OG_CONCURRENCY) || (process.env.CI ? 6 : 12)),
);
const IF_MISSING = process.argv.includes('--if-missing');

type Manifest = Record<string, string>;

function parseLimit(): number | null {
  const idx = process.argv.indexOf('--limit');
  if (idx < 0) return null;
  const n = Number(process.argv[idx + 1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function sha(input: string): string {
  return createHash('sha1').update(input).digest('hex').slice(0, 16);
}

function loadManifest(): Manifest {
  try {
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as Manifest;
  } catch {
    return {};
  }
}

function saveManifest(manifest: Manifest): void {
  fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest), 'utf8');
}

function truncate(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 3)}...`;
}

function titleFontSize(title: string): number {
  if (title.length > 40) return 60;
  if (title.length > 28) return 72;
  if (title.length > 18) return 86;
  return 96;
}

function statusTypeLine(cbdc: CbdcProfile): string {
  const status = (cbdc.status || '').trim();
  const type = (cbdc.type || '').trim();
  if (status && type) return `${status} · ${type}`;
  return status || type;
}

function bankLine(cbdc: CbdcProfile, title: string): string {
  const bank = (cbdc.centralBank || '').trim();
  if (!bank) return '';
  if (bank.length > 42) return '';
  if (bank.includes(',') && bank.length > 28) return '';
  if (title.length > 36 && bank.length > 32) return '';
  return bank;
}

function cbdcCardElement(opts: {
  title: string;
  country: string;
  meta: string;
  bank: string;
}) {
  const displayTitle = truncate(opts.title, 52);
  const displayCountry = truncate(opts.country, 48);
  const displayMeta = truncate(opts.meta, 48);
  const displayBank = opts.bank ? truncate(opts.bank, 42) : '';
  const fontSize = titleFontSize(displayTitle);

  const children: unknown[] = [
    {
      type: 'div',
      props: {
        style: {
          display: 'flex',
          fontSize: 32,
          fontWeight: 800,
          color: '#0284c7',
          letterSpacing: -0.4,
        },
        children: 'CBDC Tracker',
      },
    },
    {
      type: 'div',
      props: {
        style: {
          display: 'flex',
          justifyContent: 'center',
          textAlign: 'center',
          fontSize,
          fontWeight: 900,
          color: '#0f172a',
          lineHeight: 1.14,
          letterSpacing: -2,
          maxWidth: 980,
        },
        children: displayTitle,
      },
    },
    {
      type: 'div',
      props: {
        style: {
          display: 'flex',
          justifyContent: 'center',
          textAlign: 'center',
          fontSize: 36,
          fontWeight: 700,
          color: '#334155',
          letterSpacing: -0.6,
          maxWidth: 980,
        },
        children: displayCountry,
      },
    },
  ];

  if (displayMeta) {
    children.push({
      type: 'div',
      props: {
        style: {
          display: 'flex',
          fontSize: 28,
          fontWeight: 600,
          color: '#475569',
          letterSpacing: -0.3,
        },
        children: displayMeta,
      },
    });
  }

  if (displayBank) {
    children.push({
      type: 'div',
      props: {
        style: {
          display: 'flex',
          justifyContent: 'center',
          textAlign: 'center',
          fontSize: 24,
          fontWeight: 600,
          color: '#64748b',
          letterSpacing: -0.2,
          maxWidth: 900,
        },
        children: displayBank,
      },
    });
  }

  return {
    type: 'div',
    props: {
      style: {
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Inter',
        backgroundColor: '#f1f5f9',
      },
      children: [
        {
          type: 'div',
          props: {
            style: {
              width: 1120,
              height: 550,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: 18,
              borderRadius: 32,
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
            },
            children,
          },
        },
      ],
    },
  };
}

async function renderPng(element: unknown, font: Buffer): Promise<Buffer> {
  const work = (async () => {
    const svg = await satori(element as Parameters<typeof satori>[0], {
      width: WIDTH,
      height: HEIGHT,
      fonts: [{ name: 'Inter', data: font, weight: 700, style: 'normal' }],
    });
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: WIDTH },
    });
    return compressOgPng(Buffer.from(resvg.render().asPng()));
  })();

  const timeout = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error('og render timeout')), 60_000);
  });
  return Promise.race([work, timeout]);
}

async function mapPool<T>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
}

function pruneStale(liveSlugs: Set<string>, manifest: Manifest): number {
  if (!fs.existsSync(OUT_CBDCS)) return 0;
  let removed = 0;
  for (const file of fs.readdirSync(OUT_CBDCS)) {
    if (!file.endsWith('.png')) continue;
    const slug = file.replace(/\.png$/i, '');
    if (liveSlugs.has(slug)) continue;
    fs.unlinkSync(path.join(OUT_CBDCS, file));
    delete manifest[`cbdc:${slug}`];
    removed += 1;
  }
  return removed;
}

async function main() {
  const limit = parseLimit();
  const font = fs.readFileSync(FONT_PATH);
  const manifest = loadManifest();
  fs.mkdirSync(OUT_CBDCS, { recursive: true });

  let programmes = getCbdcsSync();
  if (limit) programmes = programmes.slice(0, limit);

  const liveSlugs = new Set(getCbdcsSync().map((cbdc) => cbdc.slug));
  const pruned = limit ? 0 : pruneStale(liveSlugs, manifest);

  console.log(
    `[precompute-cbdc-og] start programmes=${programmes.length} ifMissing=${IF_MISSING} concurrency=${CONCURRENCY}`,
  );

  let written = 0;
  let skipped = 0;
  const t0 = Date.now();

  await mapPool(programmes, CONCURRENCY, async (cbdc) => {
    const slug = cbdc.slug;
    const title = getCbdcDisplayCurrency(cbdc);
    const meta = statusTypeLine(cbdc);
    const bank = bankLine(cbdc, title);
    const key = `cbdc:${slug}`;
    const fingerprint = sha(`${VERSION}|${title}|${cbdc.country}|${meta}|${bank}`);
    const outFile = path.join(OUT_CBDCS, `${slug}.png`);

    if (IF_MISSING && fs.existsSync(outFile) && manifest[key] === fingerprint) {
      skipped += 1;
      return;
    }
    if (!IF_MISSING && manifest[key] === fingerprint && fs.existsSync(outFile)) {
      skipped += 1;
      return;
    }

    const png = await renderPng(
      cbdcCardElement({
        title,
        country: cbdc.country,
        meta,
        bank,
      }),
      font,
    );
    fs.writeFileSync(outFile, png);
    manifest[key] = fingerprint;
    written += 1;
  });

  saveManifest(manifest);
  console.log(
    `[precompute-cbdc-og] wrote=${written} skipped=${skipped} pruned=${pruned} in ${((Date.now() - t0) / 1000).toFixed(1)}s → public/og/cbdcs/`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
