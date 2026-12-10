#!/usr/bin/env node
/**
 * Update DMARC + BIMI TXT for hi.hashtagweb3.com on Namecheap (hashtagweb3.com zone).
 *
 * Requires API access: https://ap.www.namecheap.com/settings/tools/apiaccess/
 * Whitelist ClientIp to your current public IP.
 *
 * Env:
 *   NAMECHEAP_API_USER, NAMECHEAP_API_KEY, NAMECHEAP_CLIENT_IP
 *   BIMI_MARK_CERT_URL — HTTPS URL to CA-issued PEM (a= tag). Optional until CMC/VMC is issued.
 *
 * Usage:
 *   node scripts/sync-hi-hashtagweb3-email-dns.mjs --dry-run
 *   node scripts/sync-hi-hashtagweb3-email-dns.mjs --apply
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const selfHostedPem = path.join(root, 'public', '.well-known', 'bimi', 'mark.pem');
const DEFAULT_CERT_URL = 'https://hashtagweb3.com/.well-known/bimi/mark.pem';

function loadDotEnvFile(file) {
  if (!file || !fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (process.env[key] !== undefined) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function loadDotEnvFiles() {
  for (const file of [
    process.env.NAMECHEAP_ENV_FILE,
    path.join(root, '.env.local'),
    path.join(root, '.env'),
  ]) {
    loadDotEnvFile(file);
  }
}

loadDotEnvFiles();

async function ensureClientIp() {
  if (process.env.NAMECHEAP_CLIENT_IP?.trim()) return;
  for (const url of ['https://api4.ipify.org', 'https://ifconfig.me/ip']) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      const ip = (await res.text()).trim();
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
        process.env.NAMECHEAP_CLIENT_IP = ip;
        console.log(`Using public IPv4 for Namecheap ClientIp: ${ip}`);
        return;
      }
    } catch {
      /* try next */
    }
  }
}

const SLD = 'hashtagweb3';
const TLD = 'com';
const API_BASE = process.env.NAMECHEAP_API_SANDBOX
  ? 'https://api.sandbox.namecheap.com/xml.response'
  : 'https://api.namecheap.com/xml.response';

const DMARC_HOST = '_dmarc.hi';
const BIMI_HOST = 'default._bimi.hi';

const DMARC_VALUE =
  'v=DMARC1; p=quarantine; pct=100; rua=mailto:alerts@hashtagweb3.com;';
const BIMI_LOGO_URL = 'https://hashtagweb3.com/logo-bimi.svg';

function buildBimiValue(certUrl) {
  let v = `v=BIMI1; l=${BIMI_LOGO_URL};`;
  if (certUrl) {
    v += ` a=${certUrl};`;
  }
  return v;
}

function parseHosts(xml) {
  const hosts = [];
  const re = /<host\s+([^>]+)\/>/gi;
  let m;
  while ((m = re.exec(xml))) {
    const attrs = m[1];
    const get = (name) => {
      const mm = attrs.match(new RegExp(`${name}="([^"]*)"`));
      return mm ? mm[1] : '';
    };
    hosts.push({
      name: get('Name'),
      type: get('Type'),
      address: get('Address'),
      ttl: get('TTL') || '1800',
      mxPref: get('MXPref') || '10',
    });
  }
  return hosts;
}

function extractEmailType(xml) {
  const m = xml.match(/DomainDNSGetHostsResult[^>]*EmailType="([^"]*)"/);
  return m ? m[1] : '';
}

async function namecheapRequest(command, extra = {}) {
  const apiUser = process.env.NAMECHEAP_API_USER;
  const apiKey = process.env.NAMECHEAP_API_KEY;
  const clientIp = process.env.NAMECHEAP_CLIENT_IP;
  if (!apiUser || !apiKey || !clientIp) {
    throw new Error(
      'Set NAMECHEAP_API_USER, NAMECHEAP_API_KEY, and NAMECHEAP_CLIENT_IP (whitelisted in Namecheap API settings).',
    );
  }

  const params = new URLSearchParams({
    ApiUser: apiUser,
    ApiKey: apiKey,
    UserName: apiUser,
    ClientIp: clientIp,
    Command: command,
    ...extra,
  });

  const res = await fetch(API_BASE, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const xml = await res.text();
  if (!xml.includes('Status="OK"')) {
    const err = xml.match(/<Error[^>]*>([^<]*)<\/Error>/);
    const msg = err?.[1] || 'Namecheap API error';
    if (/invalid request ip/i.test(msg)) {
      throw new Error(
        `${msg} — whitelist ${clientIp} at https://ap.www.namecheap.com/settings/tools/apiaccess/ then re-run --apply`,
      );
    }
    throw new Error(msg);
  }
  return xml;
}

function upsertTxt(hosts, hostName, value) {
  let found = false;
  const next = hosts.map((h) => {
    if (h.name === hostName && h.type === 'TXT') {
      found = true;
      return { ...h, address: value };
    }
    return h;
  });
  if (!found) {
    next.push({
      name: hostName,
      type: 'TXT',
      address: value,
      ttl: '1800',
      mxPref: '10',
    });
  }
  return next;
}

function hostsToSetParams(hosts, emailType) {
  const fields = { SLD, TLD };
  if (emailType) fields.EmailType = emailType;
  hosts.forEach((h, i) => {
    const n = i + 1;
    fields[`HostName${n}`] = h.name;
    fields[`RecordType${n}`] = h.type;
    fields[`Address${n}`] = h.address;
    fields[`TTL${n}`] = h.ttl || '1800';
    if (h.type === 'MX') fields[`MXPref${n}`] = h.mxPref || '10';
  });
  return fields;
}

function resolveCertUrl() {
  if (process.env.BIMI_SKIP_MARK_CERT === '1') return '';
  if (process.env.BIMI_MARK_CERT_URL) return process.env.BIMI_MARK_CERT_URL.trim();
  if (fs.existsSync(selfHostedPem)) return DEFAULT_CERT_URL;
  return '';
}

function printPlanned(bimiValue) {
  console.log('Planned DNS (zone hashtagweb3.com):');
  console.log(`  Host ${DMARC_HOST} TXT  ${DMARC_VALUE}`);
  console.log(`  Host ${BIMI_HOST} TXT  ${bimiValue}`);
}

async function main() {
  const apply = process.argv.includes('--apply');
  const dryRun = process.argv.includes('--dry-run') || !apply;
  const certUrl = resolveCertUrl();
  const bimiValue = buildBimiValue(certUrl);

  printPlanned(bimiValue);

  if (!certUrl) {
    console.log(
      '\nBIMI a= not set (no CMC/VMC PEM yet). DMARC will still update.\n' +
        'After your CA issues the mark certificate:\n' +
        '  node scripts/publish-bimi-mark-cert.mjs path/to/cmc.pem\n' +
        '  firebase deploy (or your normal App Hosting rollout)\n' +
        '  node scripts/sync-hi-hashtagweb3-email-dns.mjs --apply\n' +
        'Or set BIMI_MARK_CERT_URL to the CA-hosted PEM URL from DigiCert.',
    );
  }

  if (dryRun && !process.argv.includes('--apply')) {
    console.log('\nDry run only. Re-run with --apply to push to Namecheap.');
    return;
  }

  await ensureClientIp();

  const xml = await namecheapRequest('namecheap.domains.dns.getHosts', { SLD, TLD });
  const emailType = extractEmailType(xml);
  let hosts = parseHosts(xml);
  if (!hosts.length) {
    throw new Error('No hosts returned; refusing to setHosts on empty zone.');
  }

  hosts = upsertTxt(hosts, DMARC_HOST, DMARC_VALUE);
  hosts = upsertTxt(hosts, BIMI_HOST, bimiValue);

  await namecheapRequest('namecheap.domains.dns.setHosts', hostsToSetParams(hosts, emailType));
  console.log('\nNamecheap setHosts succeeded. Allow up to 48h for Gmail BIMI cache.');

  const verify = await namecheapRequest('namecheap.domains.dns.getHosts', { SLD, TLD });
  for (const h of parseHosts(verify)) {
    if (
      (h.name === DMARC_HOST || h.name === BIMI_HOST) &&
      h.type === 'TXT'
    ) {
      console.log(`Verified ${h.name}: ${h.address}`);
    }
  }
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});