/**
 * Dynamic OG PNGs (1200×630) for jobs/companies — not part of `npm run build`.
 * Run after jobs refresh: `npm run precompute:og-images` (or `precompute:og`).
 * CI: refresh-jobs-cache + deploy cache restore; `--if-missing` skips only when PNG exists
 * and manifest fingerprint still matches job title/company/logo.
 * Served from /public/og/** as static CDN assets — no Serverless /api/og.
 */
import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';
import satori from 'satori';
import sharp from 'sharp';
import { Resvg } from '@resvg/resvg-js';
import { compressOgPng } from './lib/og-png-compress';
import { getAllJobsWithSlugs } from '../src/lib/job-guides';
import { getCompanies, getCompanyBySlug } from '../src/lib/companies';
import { REJECTED_ATS_BOARDS } from '../src/lib/job-source-policy';
import { getCompanySlug } from '../src/lib/job-slugs';
import { resolveCompanyLogo } from '../src/lib/company-logo';
import legacyArchiveJson from '../content/legacy-slugs-archive.json';
import type { Job } from '../src/types';

const ROOT = process.cwd();
const OUT_JOBS = path.join(ROOT, 'public', 'og', 'jobs');
const OUT_COMPANIES = path.join(ROOT, 'public', 'og', 'companies');
const MANIFEST_PATH = path.join(ROOT, 'public', 'og', 'manifest.json');
const FONT_PATH = path.join(ROOT, 'scripts', 'social', 'fonts', 'Inter-Bold.ttf');
const WIDTH = 1200;
const HEIGHT = 630;
const VERSION = 'og-v8-center';
const CONCURRENCY = Math.max(
  1,
  Math.min(32, Number(process.env.OG_CONCURRENCY) || (process.env.CI ? 6 : 12)),
);
const LOG_EVERY = process.env.CI ? 50 : 200;
const WITH_LOGOS = process.argv.includes('--logos');
const VERIFIED_BRANDING = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/company-branding.json'), 'utf8')) as Record<string, { logo?: string }>;
const IF_MISSING = process.argv.includes('--if-missing');
const SKIP_COMPANIES = process.argv.includes('--skip-companies');
const COMPANIES_ONLY = process.argv.includes('--companies-only');
const ONLY_MISALIGNED = process.argv.includes('--only-misaligned');

const OG_BG = { r: 241, g: 245, b: 249 };

type Manifest = Record<string, string>;

function parseLimit(): number | null {
  const idx = process.argv.indexOf('--limit');
  if (idx < 0) return null;
  const n = Number(process.argv[idx + 1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function parseOffset(): number {
  const idx = process.argv.indexOf('--offset');
  if (idx < 0) return 0;
  const n = Number(process.argv[idx + 1]);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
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
  if (title.length > 55) return 60;
  if (title.length > 35) return 72;
  if (title.length > 20) return 86;
  return 100;
}

function fileToDataUrl(absPath: string): string | null {
  try {
    if (!fs.existsSync(absPath)) return null;
    const buf = fs.readFileSync(absPath);
    if (buf.byteLength === 0 || buf.byteLength > 500_000) return null;
    const ext = path.extname(absPath).toLowerCase();
    const mime =
      ext === '.jpg' || ext === '.jpeg'
        ? 'image/jpeg'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/png';
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

function logoDataUrlForCompany(companyName: string): string | null {
  const logoPath = resolveCompanyLogo(getCompanySlug(companyName));
  if (!logoPath) return null;
  // PNG/JPEG only — webp data URLs can hang satori/resvg.
  const pngCandidate = logoPath.replace(/\.(webp|svg)$/i, '.png');
  for (const rel of [pngCandidate, logoPath]) {
    if (!/\.(png|jpe?g)$/i.test(rel)) continue;
    const data = fileToDataUrl(path.join(ROOT, 'public', rel.replace(/^\//, '')));
    if (data) return data;
  }
  return null;
}

function jobCardElement(opts: {
  title: string;
  company: string;
  logoDataUrl: string | null;
}) {
  const displayTitle = truncate(opts.title, 70);
  const displayCompany = truncate(opts.company || 'Web3 Company', 40);
  const fontSize = titleFontSize(displayTitle);

  const logoBlock = opts.logoDataUrl
    ? {
        type: 'div',
        props: {
          style: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 96,
            height: 96,
            borderRadius: 24,
            backgroundColor: '#ffffff',
            border: '1.5px solid #e2e8f0',
            padding: 12,
          },
          children: [
            {
              type: 'img',
              props: {
                src: opts.logoDataUrl,
                width: 72,
                height: 72,
                style: { borderRadius: 16 },
              },
            },
          ],
        },
      }
    : null;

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
              gap: 32,
              borderRadius: 32,
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
            },
            children: [
              ...(logoBlock ? [logoBlock] : []),
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 16,
                  },
                  children: [
                    {
                      type: 'div',
                      props: {
                        style: {
                          display: 'flex',
                          fontSize: 48,
                          fontWeight: 800,
                          color: '#0284c7',
                          letterSpacing: -0.5,
                        },
                        children: displayCompany,
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          display: 'flex',
                          fontSize: 48,
                          fontWeight: 500,
                          color: '#475569',
                          letterSpacing: -0.5,
                        },
                        children: 'is hiring for',
                      },
                    },
                  ],
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    fontSize,
                    fontWeight: 900,
                    color: '#0f172a',
                    lineHeight: 1.14,
                    letterSpacing: -2,
                    maxWidth: 1020,
                    padding: '0 20px',
                  },
                  children: displayTitle,
                },
              },
            ],
          },
        },
      ],
    },
  };
}

function companyTitleFontSize(name: string): number {
  const len = name.length;
  if (len <= 12) return 96;
  if (len <= 20) return 84;
  if (len <= 32) return 68;
  return 54;
}

function companyCardElement(opts: { name: string; jobCount?: number; logoDataUrl: string | null }) {
  const name = truncate(opts.name, 48);
  const fontSize = companyTitleFontSize(name);

  const logoBlock = opts.logoDataUrl
    ? {
        type: 'div',
        props: {
          style: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 152,
            height: 152,
            borderRadius: 34,
            backgroundColor: '#ffffff',
            border: '1.5px solid #e2e8f0',
            padding: 18,
          },
          children: [
            {
              type: 'img',
              props: {
                src: opts.logoDataUrl,
                width: 116,
                height: 116,
                style: { borderRadius: 22 },
              },
            },
          ],
        },
      }
    : null;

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
              gap: 36,
              borderRadius: 32,
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
            },
            children: [
              ...(logoBlock ? [logoBlock] : []),
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    fontSize,
                    fontWeight: 900,
                    color: '#0f172a',
                    lineHeight: 1.08,
                    letterSpacing: -2.5,
                    maxWidth: 1000,
                    padding: '0 24px',
                  },
                  children: name,
                },
              },
            ],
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
    const raw = Buffer.from(resvg.render().asPng());
    // Flat cards target ~7–15KB palette PNG; unpalettized resvg RGBA is ~60–90KB.
    return compressOgPng(raw);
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

async function jobOgMargins(file: string): Promise<{ left: number; right: number; top: number; bottom: number }> {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * channels;
      if (
        Math.abs(data[i] - OG_BG.r) < 12 &&
        Math.abs(data[i + 1] - OG_BG.g) < 12 &&
        Math.abs(data[i + 2] - OG_BG.b) < 12
      ) {
        continue;
      }
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return {
    left: minX,
    right: width - 1 - maxX,
    top: minY,
    bottom: height - 1 - maxY,
  };
}

function isMisalignedJobOg(m: { left: number; right: number; top: number; bottom: number }): boolean {
  return (
    Math.abs(m.left - m.right) > 2 ||
    Math.abs(m.top - m.bottom) > 2 ||
    m.left < 36 ||
    m.left > 44
  );
}

function resolveTitleCompanyForOg(slug: string, manifest: Manifest): { title: string; company: string } | null {
  const runtime = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/jobs-runtime.json'), 'utf8')) as Job[];
  const hit = runtime.find((j) => j.slug === slug);
  if (hit) return { title: hit.title, company: hit.company };

  const legacy = legacyArchiveJson as Record<string, { title?: string; company?: string; newSlug?: string }>;
  if (legacy[slug]?.title) {
    return { title: legacy[slug].title!, company: legacy[slug].company || 'Web3 Company' };
  }
  const ptr = Object.values(legacy).find((r) => r.newSlug === slug);
  if (ptr?.title) return { title: ptr.title, company: ptr.company || 'Web3 Company' };

  const fp = manifest[`job:${slug}`];
  if (!fp) return null;
  const candidates: Array<{ title: string; company?: string }> = [
    ...runtime,
    ...Object.values(legacy).filter((r) => r.title),
  ];
  for (const j of candidates) {
    const company = j.company || 'Web3 Company';
    if (
      sha(`og-v7-ig-pad|${j.title}|${company}|`) === fp ||
      sha(`${VERSION}|${j.title}|${company}|`) === fp
    ) {
      return { title: j.title, company };
    }
  }
  return null;
}

async function writeJobOg(
  slug: string,
  job: Pick<Job, 'title' | 'company'>,
  font: Buffer,
  manifest: Manifest,
): Promise<boolean> {
  const key = `job:${slug}`;
  const logoRel = WITH_LOGOS ? resolveCompanyLogo(getCompanySlug(job.company)) || '' : '';
  const fingerprint = sha(`${VERSION}|${job.title}|${job.company}|${logoRel}`);
  const outFile = path.join(OUT_JOBS, `${slug}.png`);
  try {
    const png = await renderPng(
      jobCardElement({
        title: job.title,
        company: job.company,
        logoDataUrl: WITH_LOGOS ? logoDataUrlForCompany(job.company) : null,
      }),
      font,
    );
    fs.writeFileSync(outFile, png);
    manifest[key] = fingerprint;
    return true;
  } catch {
    try {
      const png = await renderPng(
        jobCardElement({ title: job.title, company: job.company, logoDataUrl: null }),
        font,
      );
      fs.writeFileSync(outFile, png);
      manifest[key] = fingerprint;
      return true;
    } catch (err2) {
      console.warn(`[precompute-og-images] skip misaligned job ${slug}:`, (err2 as Error).message);
      return false;
    }
  }
}

async function fixMisalignedJobOgs(font: Buffer, manifest: Manifest): Promise<void> {
  const slugs: string[] = [];
  for (const name of fs.readdirSync(OUT_JOBS)) {
    if (!name.endsWith('.png')) continue;
    const file = path.join(OUT_JOBS, name);
    const m = await jobOgMargins(file);
    if (isMisalignedJobOg(m)) slugs.push(name.replace(/\.png$/, ''));
  }
  if (slugs.length === 0) return;

  console.log(`[precompute-og-images] re-render ${slugs.length} misaligned job OG(s)`);
  let fixed = 0;
  for (const slug of slugs) {
    const meta = resolveTitleCompanyForOg(slug, manifest);
    if (!meta) {
      console.warn(`[precompute-og-images] misaligned ${slug}: no title/company metadata`);
      continue;
    }
    if (await writeJobOg(slug, meta, font, manifest)) {
      const after = await jobOgMargins(path.join(OUT_JOBS, `${slug}.png`));
      if (!isMisalignedJobOg(after)) fixed += 1;
      else console.warn(`[precompute-og-images] still misaligned ${slug}`, after);
    }
  }
  saveManifest(manifest);
  console.log(`[precompute-og-images] misaligned fixed ${fixed}/${slugs.length}`);
}

async function main() {
  const limit = parseLimit();
  const offset = parseOffset();
  const font = fs.readFileSync(FONT_PATH);
  const manifest = loadManifest();
  fs.mkdirSync(OUT_JOBS, { recursive: true });
  fs.mkdirSync(OUT_COMPANIES, { recursive: true });

  if (ONLY_MISALIGNED) {
    await fixMisalignedJobOgs(font, manifest);
    return;
  }

  if (COMPANIES_ONLY) {
    await renderCompanies(font, manifest, limit, 0);
    saveManifest(manifest);
    return;
  }

  let jobs = await getAllJobsWithSlugs();
  if (offset > 0 || limit) {
    jobs = jobs.slice(offset, limit ? offset + limit : undefined);
  }

  const missingJobs = jobs.filter(({ slug }) => !fs.existsSync(path.join(OUT_JOBS, `${slug}.png`))).length;
  console.log(
    `[precompute-og-images] start jobs=${jobs.length} offset=${offset} missing=${missingJobs} logos=${WITH_LOGOS} ifMissing=${IF_MISSING} concurrency=${CONCURRENCY}`,
  );

  let written = 0;
  let skipped = 0;
  const t0 = Date.now();

  let done = 0;
  const heartbeat = setInterval(() => {
    console.log(
      `[precompute-og-images] heartbeat jobs ${done}/${jobs.length} (wrote ${written}, skipped ${skipped}, ${((Date.now() - t0) / 1000).toFixed(0)}s elapsed)`,
    );
  }, 60_000);
  heartbeat.unref?.();

  await mapPool(jobs, CONCURRENCY, async ({ job, slug }) => {
    const key = `job:${slug}`;
    const logoRel = WITH_LOGOS ? resolveCompanyLogo(getCompanySlug(job.company)) || '' : '';
    const fingerprint = sha(`${VERSION}|${job.title}|${job.company}|${logoRel}`);
    const outFile = path.join(OUT_JOBS, `${slug}.png`);

    if (
      IF_MISSING &&
      fs.existsSync(outFile) &&
      manifest[key] === fingerprint
    ) {
      skipped += 1;
      done += 1;
      return;
    }
    if (
      !IF_MISSING &&
      manifest[key] === fingerprint &&
      fs.existsSync(outFile)
    ) {
      skipped += 1;
      done += 1;
      return;
    }

    try {
      const renderStarted = Date.now();
      const png = await renderPng(
        jobCardElement({
          title: job.title,
          company: job.company,
          logoDataUrl: WITH_LOGOS ? logoDataUrlForCompany(job.company) : null,
        }),
        font,
      );
      const renderMs = Date.now() - renderStarted;
      if (renderMs > 10_000) {
        console.warn(`[precompute-og-images] slow render ${slug} ${renderMs}ms`);
      }
      fs.writeFileSync(outFile, png);
      manifest[key] = fingerprint;
      written += 1;
    } catch (err) {
      try {
        const png = await renderPng(
          jobCardElement({ title: job.title, company: job.company, logoDataUrl: null }),
          font,
        );
        fs.writeFileSync(outFile, png);
        manifest[key] = fingerprint;
        written += 1;
      } catch (err2) {
        console.warn(`[precompute-og-images] skip job ${slug}:`, (err2 as Error).message || err);
      }
    }
    done += 1;
    if (done % LOG_EVERY === 0 || done === jobs.length) {
      console.log(`[precompute-og-images] jobs ${done}/${jobs.length} (wrote ${written}, skipped ${skipped})`);
      saveManifest(manifest);
    }
  });

  clearInterval(heartbeat);

  if (!COMPANIES_ONLY) {
    await fixMisalignedJobOgs(font, manifest);
  }

  if (SKIP_COMPANIES) {
    saveManifest(manifest);
    console.log(
      `[precompute-og-images] batch done wrote ${written}, skipped ${skipped}, jobs=${jobs.length} in ${((Date.now() - t0) / 1000).toFixed(1)}s (companies skipped)`,
    );
    return;
  }

  await renderCompanies(font, manifest, limit, written, skipped, jobs.length, t0);
}

async function renderCompanies(
  font: Buffer,
  manifest: Manifest,
  limit: number | null,
  writtenJobs = 0,
  skippedJobs = 0,
  jobCount = 0,
  t0 = Date.now(),
): Promise<void> {
  let written = writtenJobs;
  let skipped = skippedJobs;

  let companies = await getCompanies(true);
  const extraSlugs = new Set([
    ...Object.values(REJECTED_ATS_BOARDS).map(board => getCompanySlug(board.misattributedTo)),
    ...Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'content/company-profiles-runtime.json'), 'utf8')) as Record<string, unknown>),
  ]);
  for (const slug of extraSlugs) {
    if (companies.some(company => company.slug === slug)) continue;
    const company = await getCompanyBySlug(slug);
    if (company) companies.push(company);
  }
  if (limit) companies = companies.slice(0, Math.min(limit, companies.length));

  await mapPool(companies, CONCURRENCY, async (company) => {
    const slug = getCompanySlug(company.name);
    const key = `company:${slug}`;
    const logoRel = resolveCompanyLogo(slug) || '';
    const logoDataUrl = logoDataUrlForCompany(company.name);
    const jobCount = 'jobCount' in company ? Number((company as { jobCount?: number }).jobCount || 0) : 0;
    const assetRel = logoDataUrl ? logoRel.replace(/\.(webp|svg)$/i, '.png') : '';
    const assetFile = assetRel ? path.join(ROOT, 'public', assetRel.replace(/^\//, '')) : '';
    const assetHash = assetFile && fs.existsSync(assetFile) ? sha(fs.readFileSync(assetFile).toString('base64')) : '';
    const fingerprint = sha(`${VERSION}|company-logo-title|${company.name}|${logoRel}${assetHash ? `|${assetHash}` : ''}`);
    const outFile = path.join(OUT_COMPANIES, `${slug}.png`);
    if (IF_MISSING && fs.existsSync(outFile) && manifest[key] === fingerprint) {
      skipped += 1;
      return;
    }
    if (!IF_MISSING && manifest[key] === fingerprint && fs.existsSync(outFile)) {
      skipped += 1;
      return;
    }
    try {
      const png = await renderPng(
        companyCardElement({
          name: company.name,
          jobCount,
          logoDataUrl,
        }),
        font,
      );
      fs.writeFileSync(outFile, png);
      manifest[key] = fingerprint;
      written += 1;
    } catch {
      try {
        const png = await renderPng(
          companyCardElement({ name: company.name, jobCount, logoDataUrl: null }),
          font,
        );
        fs.writeFileSync(outFile, png);
        manifest[key] = fingerprint;
        written += 1;
      } catch (err2) {
        console.warn(`[precompute-og-images] skip company ${slug}:`, (err2 as Error).message);
      }
    }
  });

  saveManifest(manifest);
  console.log(
    `[precompute-og-images] wrote ${written}, skipped ${skipped}, jobs=${jobCount}, companies=${companies.length} in ${((Date.now() - t0) / 1000).toFixed(1)}s → public/og/`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
