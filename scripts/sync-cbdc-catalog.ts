import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import type { CbdcProfile } from '../src/types';
import { mergeCbdcRecord, slugify } from './lib/cbdc-catalog-normalize';

const CONTENT_DIR = path.join(process.cwd(), 'content');
const OUT_FILE = path.join(CONTENT_DIR, 'cbdc-catalog.json');

const COUNTRY_MAP: Record<string, { code: string; normalizedName: string }> = {
  'United Arab Emirates': { code: 'AE', normalizedName: 'United Arab Emirates' },
  'United States': { code: 'US', normalizedName: 'United States' },
  'United States of America': { code: 'US', normalizedName: 'United States of America' },
  'United Kingdom': { code: 'GB', normalizedName: 'United Kingdom' },
  'European Union': { code: 'EU', normalizedName: 'European Union' },
  'Euro Area': { code: 'EU', normalizedName: 'Euro Area' },
  China: { code: 'CN', normalizedName: 'China' },
  India: { code: 'IN', normalizedName: 'India' },
  Singapore: { code: 'SG', normalizedName: 'Singapore' },
  Switzerland: { code: 'CH', normalizedName: 'Switzerland' },
  'Hong Kong': { code: 'HK', normalizedName: 'Hong Kong' },
  Japan: { code: 'JP', normalizedName: 'Japan' },
  'South Korea': { code: 'KR', normalizedName: 'South Korea' },
  Bahamas: { code: 'BS', normalizedName: 'Bahamas' },
  Nigeria: { code: 'NG', normalizedName: 'Nigeria' },
  Jamaica: { code: 'JM', normalizedName: 'Jamaica' },
  Brazil: { code: 'BR', normalizedName: 'Brazil' },
  Canada: { code: 'CA', normalizedName: 'Canada' },
  Australia: { code: 'AU', normalizedName: 'Australia' },
  Sweden: { code: 'SE', normalizedName: 'Sweden' },
  Russia: { code: 'RU', normalizedName: 'Russia' },
  'Russian Federation': { code: 'RU', normalizedName: 'Russian Federation' },
  Ghana: { code: 'GH', normalizedName: 'Ghana' },
  'South Africa': { code: 'ZA', normalizedName: 'South Africa' },
  Thailand: { code: 'TH', normalizedName: 'Thailand' },
  Malaysia: { code: 'MY', normalizedName: 'Malaysia' },
  Indonesia: { code: 'ID', normalizedName: 'Indonesia' },
  Philippines: { code: 'PH', normalizedName: 'Philippines' },
  'Saudi Arabia': { code: 'SA', normalizedName: 'Saudi Arabia' },
  Israel: { code: 'IL', normalizedName: 'Israel' },
  Turkey: { code: 'TR', normalizedName: 'Turkey' },
  Kazakhstan: { code: 'KZ', normalizedName: 'Kazakhstan' },
  Georgia: { code: 'GE', normalizedName: 'Georgia' },
  Mexico: { code: 'MX', normalizedName: 'Mexico' },
  France: { code: 'FR', normalizedName: 'France' },
  Germany: { code: 'DE', normalizedName: 'Germany' },
  Italy: { code: 'IT', normalizedName: 'Italy' },
  Spain: { code: 'ES', normalizedName: 'Spain' },
  Dominica: { code: 'DM', normalizedName: 'Dominica' },
  Cambodia: { code: 'KH', normalizedName: 'Cambodia' },
};

function fetchCbdcs(): Promise<Record<string, unknown>[]> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      'https://cbdctracker.org/api/currencies',
      {
        headers: { 'User-Agent': 'HashtagWeb3 CBDC Index/1.0 (+https://hashtagweb3.com)' },
        timeout: 30_000,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on('error', reject);
  });
}

async function main() {
  console.log('Fetching live currencies from cbdctracker.org/api/currencies...');
  const rawCurrencies = await fetchCbdcs();
  console.log(`Fetched ${rawCurrencies.length} currencies from cbdctracker.org`);

  const existing: CbdcProfile[] = fs.existsSync(OUT_FILE)
    ? (JSON.parse(fs.readFileSync(OUT_FILE, 'utf-8')) as CbdcProfile[])
    : [];
  const existingById = new Map(existing.map((row) => [row.id, row]));
  const existingBySlug = new Map(existing.map((row) => [row.slug, row]));

  const seenSlugs = new Set<string>(existing.map((row) => row.slug));

  const catalog: CbdcProfile[] = rawCurrencies.map((item) => {
    const rawCountry = (
      (item.country as string) ||
      (item.countries as { name?: string }[] | undefined)?.[0]?.name ||
      'Global'
    ).trim();
    const mapped = COUNTRY_MAP[rawCountry];
    const countryName = mapped?.normalizedName || rawCountry;
    const countryCode = mapped?.code || '';

    const uid = typeof item.uid === 'string' ? item.uid : '';
    const prev = (uid && existingById.get(uid)) || undefined;

    let record = mergeCbdcRecord(item, countryName, countryCode, prev);

    if (!prev) {
      let slug = record.slug;
      if (!existingBySlug.has(slug) && seenSlugs.has(slug)) {
        const tag = typeof item.tag === 'string' ? item.tag : '';
        const alt = tag ? slugify(tag) : slugify(`${countryName}-${record.digitalCurrency}`);
        slug = alt || `${slug}-cbdc`;
        let counter = 2;
        while (seenSlugs.has(slug)) {
          slug = `${alt || record.slug}-${counter++}`;
        }
      }
      record = { ...record, slug };
    }

    seenSlugs.add(record.slug);
    return record;
  });

  fs.writeFileSync(OUT_FILE, JSON.stringify(catalog, null, 2));
  console.log(`Saved ${catalog.length} normalized CBDC profiles to ${OUT_FILE}`);
}

main().catch((err) => {
  console.error('Failed to sync CBDC catalog:', err);
  process.exit(1);
});