#!/usr/bin/env node
/**
 * Copy a DigiCert/Entrust CMC or VMC PEM into public/.well-known/bimi/mark.pem for Firebase hosting.
 * The file is gitignored (*.pem). Deploy after running this.
 *
 * Usage:
 *   node scripts/publish-bimi-mark-cert.mjs ~/Downloads/hashtagweb3-bimi.pem
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const destDir = path.join(root, 'public', '.well-known', 'bimi');
const destFile = path.join(destDir, 'mark.pem');

const src = process.argv[2];
if (!src) {
  console.error('Usage: node scripts/publish-bimi-mark-cert.mjs <path-to-cmc-or-vmc.pem>');
  process.exit(1);
}

const abs = path.resolve(src);
if (!fs.existsSync(abs)) {
  console.error(`File not found: ${abs}`);
  process.exit(1);
}

const pem = fs.readFileSync(abs, 'utf8');
if (!pem.includes('BEGIN CERTIFICATE')) {
  console.error('Expected a PEM certificate file from your BIMI mark CA.');
  process.exit(1);
}

fs.mkdirSync(destDir, { recursive: true });
fs.writeFileSync(destFile, pem.trim() + '\n', { mode: 0o644 });

const url = 'https://hashtagweb3.com/.well-known/bimi/mark.pem';
console.log(`Wrote ${destFile}`);
console.log(`After deploy, BIMI a= URL: ${url}`);
console.log(
  'Update DNS: BIMI_MARK_CERT_URL=' +
    url +
    ' node scripts/sync-hi-hashtagweb3-email-dns.mjs --apply',
);