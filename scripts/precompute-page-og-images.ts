/**
 * Static page OG cards (1200×630) — same card design as job/event OG images,
 * but a single big heading line instead of the two-line company/title layout.
 * Writes public/og/pages/{slug}.png + manifest `page:{slug}` keys.
 * Usage: npx tsx scripts/precompute-page-og-images.ts [--if-missing]
 */
import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';
import satori from 'satori';
import sharp from 'sharp';
import { Resvg } from '@resvg/resvg-js';
import { compressOgPng } from './lib/og-png-compress';
import { hiringReportStats } from '../src/lib/hiring-report-stats';
import { nomadRoutes, nomadPageInfo } from '../src/lib/nomads/metadata';

const ROOT = process.cwd();
const OUT_PAGES = path.join(ROOT, 'public', 'og', 'pages');
const MANIFEST_PATH = path.join(ROOT, 'public', 'og', 'manifest.json');
const FONT_PATH = path.join(ROOT, 'scripts', 'social', 'fonts', 'Inter-Bold.ttf');
const WIDTH = 1200;
const HEIGHT = 630;
const VERSION = 'og-page-v4';
const IF_MISSING = process.argv.includes('--if-missing');

type Manifest = Record<string, string>;

/** slug + single big heading shown on the card. */
const PAGE_CARDS: Array<{ slug: string; heading: string }> = [
  { slug: 'cbdcs', heading: 'Global CBDC Tracker 2026' },
  { slug: 'dashboard', heading: 'Web3 On-Chain Intelligence' },
  { slug: 'hackathons', heading: 'Web3 Hackathons & Grants' },
  { slug: 'grants', heading: 'Grants & Credits 2026' },
  { slug: 'popups', heading: 'Startup Societies' },
  { slug: 'events', heading: 'Web3 Events Calendar 2026' },
  { slug: 'community', heading: 'Web3 Community' },
  { slug: 'glossary', heading: 'Web3 Glossary' },
  { slug: 'contact', heading: 'Contact Us' },
  { slug: 'about', heading: 'About Us' },
  { slug: 'privacy', heading: 'Privacy Policy' },
  { slug: 'developers', heading: 'Developer Portal' },
  { slug: 'interview-questions', heading: 'Interview Questions' },
  { slug: 'web3-hiring-report', heading: `Web3 Hiring Report ${hiringReportStats.year}` },
  { slug: 'top100', heading: 'Top 100 Web3 Employers' },
  { slug: 'kol', heading: 'Top Web3 KOLs & Influencers' },
  { slug: 'learn', heading: 'Learn Web3' },
  ...nomadRoutes().map(({ path }) => ({ slug: path.slice(1), heading: nomadPageInfo(path)!.title })),
];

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

function truncate(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 3)}...`;
}

function headingFontSize(longestLine: string): number {
  if (longestLine.length > 36) return 64;
  if (longestLine.length > 26) return 76;
  if (longestLine.length > 18) return 88;
  return 104;
}

/** Stable two-line titles so Satori flex centering stays visually balanced. */
function headingLines(heading: string): string[] {
  const display = truncate(heading, 48);
  const yearTail = display.match(/^(.+?)\s+(20\d{2})$/);
  if (yearTail) return [yearTail[1].trim(), yearTail[2]];
  if (display.length <= 28) return [display];
  const mid = Math.floor(display.length / 2);
  const splitAt = display.lastIndexOf(' ', mid);
  if (splitAt > 12) {
    return [display.slice(0, splitAt).trim(), display.slice(splitAt + 1).trim()];
  }
  return [display];
}

function pageCardElement(heading: string) {
  const lines = headingLines(heading);
  const fontSize = headingFontSize(lines.reduce((a, b) => (a.length >= b.length ? a : b), ''));
  const lineChildren = lines.map((line) => ({
    type: 'div',
    props: {
      style: {
        display: 'flex',
        justifyContent: 'center',
        textAlign: 'center',
        fontSize,
        fontWeight: 900,
        color: '#0f172a',
        lineHeight: 1.12,
        letterSpacing: -2,
        width: '100%',
      },
      children: line,
    },
  }));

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
              position: 'relative',
              borderRadius: 32,
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
            },
            children: [
              {
                type: 'div',
                props: {
                  style: {
                    position: 'absolute',
                    top: 0,
                    left: 64,
                    right: 64,
                    bottom: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 12,
                    textAlign: 'center',
                  },
                  children: lineChildren,
                },
              },
            ],
          },
        },
      ],
    },
  };
}

async function main() {
  const font = fs.readFileSync(FONT_PATH);
  fs.mkdirSync(OUT_PAGES, { recursive: true });
  const manifest = loadManifest();
  let written = 0;
  let skipped = 0;
  for (const { slug, heading } of PAGE_CARDS) {
    const key = `page:${slug}`;
    const fingerprint = sha(`${VERSION}|${heading}`);
    const outFile = path.join(OUT_PAGES, `${slug}.png`);
    if (IF_MISSING && fs.existsSync(outFile) && manifest[key] === fingerprint) {
      skipped += 1;
      continue;
    }
    if (!IF_MISSING && manifest[key] === fingerprint && fs.existsSync(outFile)) {
      skipped += 1;
      continue;
    }
    const svg = await satori(pageCardElement(heading) as Parameters<typeof satori>[0], {
      width: WIDTH,
      height: HEIGHT,
      fonts: [{ name: 'Inter', data: font, weight: 700, style: 'normal' }],
    });
    const png = await sharp(Buffer.from(new Resvg(svg).render().asPng())).png().toBuffer();
    const compressed = await compressOgPng(png);
    fs.writeFileSync(outFile, compressed);
    manifest[key] = fingerprint;
    written += 1;
    console.log(`[page-og] wrote ${slug}.png (${compressed.length} bytes)`);
  }
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest), 'utf8');
  console.log(`[page-og] done wrote=${written} skipped=${skipped}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
