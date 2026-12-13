#!/usr/bin/env tsx
/** Write the CBDC scoped llms.txt and keep the site LLM indexes in sync. */
import fs from 'node:fs';
import path from 'node:path';
import { getCbdcsSync } from '../src/lib/cbdcs';
import { getCbdcDisplayCurrency } from '../src/lib/cbdc-display';

const ROOT = process.cwd();
const SITE = 'https://hashtagweb3.com';
const TRACKER_RE = /- \[Global CBDC Tracker\]\(https:\/\/hashtagweb3\.com\/cbdcs\):[^\n]*/;
const SCOPED_RE = /- \[CBDC Tracker Scoped Index\]\(https:\/\/hashtagweb3\.com\/cbdcs\/llms\.txt\):[^\n]*/;
const LEARN_SCOPED = '- [Learn Scoped Index](https://hashtagweb3.com/learn/llms.txt): 7 Web3 courses with 66 lessons.';

function oneLine(text: string, max = 140): string {
  const t = text.replace(/\s+/g, ' ').replace(/[—–]/g, ', ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > 60 ? cut.slice(0, sp) : cut).replace(/[.,;:]$/, '')}.`;
}

function programmeLines(): string[] {
  return getCbdcsSync()
    .slice()
    .sort((a, b) => getCbdcDisplayCurrency(a).localeCompare(getCbdcDisplayCurrency(b)))
    .map((cbdc) => {
      const name = getCbdcDisplayCurrency(cbdc);
      const desc = (cbdc.description || '').trim();
      const summary = desc.length >= 40
        ? oneLine(desc)
        : oneLine(
            `${name} (${cbdc.status}) is led by ${cbdc.centralBank}. ${cbdc.type} programme in ${cbdc.country}.`
          );
      return `- [${name}](${SITE}/${cbdc.slug}): ${cbdc.country}. ${cbdc.status}. ${cbdc.type}. ${summary}`;
    });
}

function trackerLine(count: number): string {
  return `- [Global CBDC Tracker](${SITE}/cbdcs): ${count} central-bank digital currency programmes with researched pages, official source links, and a world map.`;
}

function scopedLine(count: number): string {
  return `- [CBDC Tracker Scoped Index](${SITE}/cbdcs/llms.txt): ${count} programme pages by country and status.`;
}

function patchIndex(text: string, count: number): string {
  let next = text.replace(TRACKER_RE, trackerLine(count));
  if (SCOPED_RE.test(next)) {
    next = next.replace(SCOPED_RE, scopedLine(count));
  } else if (next.includes(LEARN_SCOPED)) {
    next = next.replace(LEARN_SCOPED, `${LEARN_SCOPED}\n${scopedLine(count)}`);
  }
  return next;
}

function writeScoped(lines: string[], count: number): void {
  const body = `# Hashtag Web3 — CBDC Tracker Scoped Context

> Directory of ${count} central-bank digital currency programmes. Each page is researched copy with dated official sources. This is not a wallet and not an application form.

## Index

- [Global CBDC Tracker](${SITE}/cbdcs): Map and filters for launched, pilot, proof of concept, research, paused, and cancelled programmes.
- [Site LLM index](${SITE}/llms.txt)
- [XML sitemap](${SITE}/sitemap.xml)

## Programme pages

${lines.join('\n')}
`;
  const out = path.join(ROOT, 'public/cbdcs/llms.txt');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, body);
  console.log(`[generate-cbdc-llms] Wrote ${count} programmes -> ${out}`);
}

function upsertFull(lines: string[], count: number): void {
  const fullPath = path.join(ROOT, 'public/llms-full.txt');
  let text = patchIndex(fs.readFileSync(fullPath, 'utf8'), count);
  const heading = '## CBDC Programme Pages';
  const about = '## About Hashtag Web3';
  const section = `${heading}

Programme detail pages from the Hashtag Web3 CBDC tracker. Scoped index: ${SITE}/cbdcs/llms.txt.

${lines.join('\n')}

`;
  const aboutAt = text.indexOf(about);
  if (aboutAt < 0) {
    throw new Error('llms-full.txt is missing the About Hashtag Web3 heading');
  }
  const start = text.indexOf(heading);
  text = start >= 0
    ? text.slice(0, start) + section + text.slice(aboutAt)
    : text.slice(0, aboutAt) + section + text.slice(aboutAt);
  fs.writeFileSync(fullPath, text);
  console.log(`[generate-cbdc-llms] Updated programme list in ${fullPath}`);
}

function patchShortIndex(count: number): void {
  const shortPath = path.join(ROOT, 'public/llms.txt');
  fs.writeFileSync(shortPath, patchIndex(fs.readFileSync(shortPath, 'utf8'), count));
  console.log(`[generate-cbdc-llms] Patched tracker lines in ${shortPath}`);
}

function main(): void {
  const count = getCbdcsSync().length;
  const lines = programmeLines();
  writeScoped(lines, count);
  upsertFull(lines, count);
  patchShortIndex(count);
}

main();
