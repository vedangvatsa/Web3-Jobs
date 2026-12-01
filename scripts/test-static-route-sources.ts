/**
 * Fail before `next build` if a dynamic page would prerender a catalog.
 *
 * The 30 Nov Firebase deploy died in postbuild: `/cbdcs/[slug]` prebuilt
 * every CBDC profile and the static route count hit 315 against a budget of 300.
 * CBDC pages stay on `/[slug]` with on-demand ISR. Legacy `/cbdcs/:slug` is a
 * redirect in next.config.mjs, not a page.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { learnRoutes } from '../src/lib/learn-routes';

const APP = path.join(process.cwd(), 'src/app');
const ALLOWED_DYNAMIC_PAGES = new Set([
  'src/app/[slug]/page.tsx',
  'src/app/glossary/[category]/page.tsx',
  'src/app/job-listing-cache/[epoch]/[[...path]]/page.tsx',
]);
const FORBIDDEN_PARAM_SOURCES = [
  'getCbdcs',
  'getAllCbdcSlugs',
  'cbdc-catalog',
  'getJobs',
  'getEvents',
  'jobs-runtime',
  'getAllArticles',
];

function walkPages(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkPages(full, out);
    else if (entry.name === 'page.tsx') out.push(full);
  }
  return out;
}

function rel(file: string): string {
  return path.relative(process.cwd(), file).split(path.sep).join('/');
}

function staticParamsBody(source: string, file: string): string {
  const start = source.indexOf('generateStaticParams');
  assert.ok(start >= 0, `${file} must declare generateStaticParams`);
  const nextExport = source.indexOf('\nexport ', start + 'generateStaticParams'.length);
  return source.slice(start, nextExport === -1 ? source.length : nextExport);
}

const pages = walkPages(APP).map(rel);
const dynamicPages = pages.filter(file => file.includes('['));
assert.deepEqual(
  dynamicPages.sort(),
  [...ALLOWED_DYNAMIC_PAGES].sort(),
  'A new dynamic page.tsx must stay off generateStaticParams catalogs. CBDC, jobs, events, and articles render on demand.',
);
assert.equal(fs.existsSync(path.join(APP, 'cbdcs/[slug]/page.tsx')), false, 'Do not restore src/app/cbdcs/[slug]/page.tsx');

const slugParams = staticParamsBody(fs.readFileSync(path.join(process.cwd(), 'src/app/[slug]/page.tsx'), 'utf8'), 'src/app/[slug]/page.tsx');
assert.match(slugParams, /learnRoutes\.map/, '/[slug] may prebuild only learnRoutes');
const glossaryParams = staticParamsBody(
  fs.readFileSync(path.join(process.cwd(), 'src/app/glossary/[category]/page.tsx'), 'utf8'),
  'src/app/glossary/[category]/page.tsx',
);
assert.match(glossaryParams, /getAllCategorySlugs/, 'Glossary categories are the only glossary prerender set');
const cacheParams = staticParamsBody(
  fs.readFileSync(path.join(process.cwd(), 'src/app/job-listing-cache/[epoch]/[[...path]]/page.tsx'), 'utf8'),
  'src/app/job-listing-cache/[epoch]/[[...path]]/page.tsx',
);
for (const scope of ['/', '/jobs', '/companies', '/community']) {
  assert.ok(cacheParams.includes(`'${scope}'`), `Job listing cache must prebuild only ${scope}`);
}

for (const file of dynamicPages) {
  const body = staticParamsBody(fs.readFileSync(path.join(process.cwd(), file), 'utf8'), file);
  for (const token of FORBIDDEN_PARAM_SOURCES) {
    assert.equal(body.includes(token), false, `${file} generateStaticParams must not reference ${token}`);
  }
}

// Firebase App Hosting replaces next.config.mjs with a wrapper that imports
// next.config.original.mjs before prebuild. Check both so the redirect guard
// does not fail the deploy on the generated file.
function nextConfigSource(root: string): string {
  return ['next.config.mjs', 'next.config.original.mjs']
    .map(name => {
      const file = path.join(root, name);
      return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    })
    .join('\n');
}
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'fah-config-'));
fs.writeFileSync(path.join(fixture, 'next.config.mjs'), "import originalConfig from './next.config.original.mjs';\nexport default originalConfig;\n");
fs.writeFileSync(path.join(fixture, 'next.config.original.mjs'), "{ source: '/cbdcs/:slug', destination: '/:slug', permanent: true }\n");
assert.match(nextConfigSource(fixture), /\/cbdcs\/:slug/, 'App Hosting wrapper must still see the redirect in next.config.original.mjs');
fs.rmSync(fixture, { recursive: true });
assert.match(nextConfigSource(process.cwd()), /\/cbdcs\/:slug/, 'Legacy /cbdcs/:slug must redirect instead of prerendering');

const staticPages = pages.length - dynamicPages.length;
const estimated = staticPages + learnRoutes.length + 10 + 4;
assert.ok(
  estimated <= 260,
  `Estimated prebuilt pages ${estimated} leaves too little room under the 300-route postbuild budget`,
);

console.log(`Static route sources OK: ${staticPages} static pages + ${learnRoutes.length} learn routes (estimate ${estimated}, budget 300).`);
