'use client';

import type { CbdcProfile } from '@/types';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';

const COUNTRY_ISO: Record<string, string> = {
  'united arab emirates': 'AE', 'singapore': 'SG', 'russian federation': 'RU', 'russia': 'RU',
  'india': 'IN', 'honduras': 'HN', 'euro area': 'EU', 'european union': 'EU', 'united states': 'US',
  'united states of america': 'US', 'united kingdom': 'GB', 'china': 'CN', 'japan': 'JP',
  'brazil': 'BR', 'canada': 'CA', 'australia': 'AU', 'switzerland': 'CH', 'nigeria': 'NG',
  'bahamas': 'BS', 'jamaica': 'JM', 'south africa': 'ZA', 'saudi arabia': 'SA', 'south korea': 'KR',
  'korea': 'KR', 'turkey': 'TR', 'sweden': 'SE', 'norway': 'NO', 'israel': 'IL', 'thailand': 'TH',
  'hong kong': 'HK', 'macau': 'MO', 'indonesia': 'ID', 'malaysia': 'MY', 'philippines': 'PH',
  'vietnam': 'VN', 'cambodia': 'KH', 'laos': 'LA', 'ghana': 'GH', 'kenya': 'KE', 'rwanda': 'RW',
  'uganda': 'UG', 'tanzania': 'TZ', 'zambia': 'ZM', 'zimbabwe': 'ZW', 'egypt': 'EG', 'morocco': 'MA',
  'tunisia': 'TN', 'mexico': 'MX', 'chile': 'CL', 'colombia': 'CO', 'peru': 'PE', 'argentina': 'AR',
  'uruguay': 'UY', 'paraguay': 'PY', 'panama': 'PA', 'costa rica': 'CR', 'guatemala': 'GT',
  'kazakhstan': 'KZ', 'ukraine': 'UA', 'georgia': 'GE', 'azerbaijan': 'AZ', 'armenia': 'AM',
  'pakistan': 'PK', 'bangladesh': 'BD', 'sri lanka': 'LK', 'nepal': 'NP', 'bhutan': 'BT',
  'new zealand': 'NZ', 'fiji': 'FJ', 'solomon islands': 'SB', 'vanuatu': 'VU', 'palau': 'PW',
  'republic of palau': 'PW', 'tonga': 'TO', 'samoa': 'WS', 'iran': 'IR', 'iraq': 'IQ',
  'jordan': 'JO', 'lebanon': 'LB', 'kuwait': 'KW', 'qatar': 'QA', 'bahrain': 'BH', 'oman': 'OM',
  'mauritius': 'MU', 'namibia': 'NA', 'botswana': 'BW', 'eswatini': 'SZ', 'lesotho': 'LS',
  'papua new guinea': 'PG', 'bermuda': 'BM', 'aruba': 'AW', 'curacao': 'CW', 'barbados': 'BB',
  'trinidad and tobago': 'TT', 'belize': 'BZ', 'haiti': 'HT', 'dominican republic': 'DO',
  'bolivia': 'BO', 'ecuador': 'EC', 'venezuela': 'VE', 'iceland': 'IS', 'denmark': 'DK',
  'poland': 'PL', 'czech republic': 'CZ', 'czechia': 'CZ', 'hungary': 'HU', 'romania': 'RO',
  'bulgaria': 'BG', 'serbia': 'RS', 'montenegro': 'ME', 'bosnia and herzegovina': 'BA',
  'north macedonia': 'MK', 'albania': 'AL', 'belarus': 'BY', 'moldova': 'MD', 'uzbekistan': 'UZ',
  'kyrgyzstan': 'KG', 'mongolia': 'MN', 'myanmar': 'MM', 'madagascar': 'MG', 'mozambique': 'MZ',
  'angola': 'AO', 'cameroon': 'CM', 'ethiopia': 'ET', 'senegal': 'SN', 'benin': 'BJ',
  'cuba': 'CU', 'nicaragua': 'NI', 'maldives': 'MV', 'timor-leste': 'TL', 'liberia': 'LR',
  'sudan': 'SD', 'yemen': 'YE', 'mauritania': 'MR', 'malawi': 'MW', 'taiwan': 'TW',
  'algeria': 'DZ', 'palestine': 'PS', 'finland': 'FI'
};

function getCountryFlag(countryName: string): string {
  if (!countryName) return '🏛️';
  const name = countryName.trim().toLowerCase();
  if (COUNTRY_ISO[name]) {
    const code = COUNTRY_ISO[name];
    return String.fromCodePoint(127397 + code.charCodeAt(0), 127397 + code.charCodeAt(1));
  }
  if (name.includes(',')) {
    const first = name.split(',')[0].trim();
    if (COUNTRY_ISO[first]) {
      const code = COUNTRY_ISO[first];
      return String.fromCodePoint(127397 + code.charCodeAt(0), 127397 + code.charCodeAt(1));
    }
  }
  if (name.includes('caribbean')) return '🏝️';
  if (name.includes('african') || name.includes('africa')) return '🌍';
  if (name.includes('euro')) return '🇪🇺';
  return '🏛️';
}

function getStatusColor(status: string): string {
  switch (status.toLowerCase()) {
    case 'launched':
      return 'text-emerald-600 dark:text-emerald-400 font-semibold';
    case 'pilot':
      return 'text-amber-600 dark:text-amber-400 font-medium';
    case 'proof of concept':
      return 'text-blue-600 dark:text-blue-400 font-medium';
    case 'cancelled':
      return 'text-rose-600 dark:text-rose-400 font-medium';
    default:
      return 'text-muted-foreground font-medium';
  }
}

export function CbdcCard({ cbdc }: { cbdc: CbdcProfile }) {
  const flag = getCountryFlag(cbdc.country);
  const statusColor = getStatusColor(cbdc.status);

  return (
    <Link
      href={`/cbdcs/${cbdc.slug}`}
      prefetch={false}
      className="block h-full min-w-0"
    >
      <Card className="flex h-full min-w-0 flex-col border-border/70 bg-card shadow-none hover:border-foreground/25">
        <CardHeader className="px-4 pb-3 pt-4 min-w-0">
          <div className="flex min-w-0 items-start gap-3">
            <div className="h-10 w-10 shrink-0 flex items-center justify-center bg-muted/40 rounded-md text-xl select-none">
              <span aria-hidden="true">{flag}</span>
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle
                className="text-base leading-snug font-semibold line-clamp-2"
                title={`${cbdc.digitalCurrency} (${cbdc.country})`}
              >
                {cbdc.digitalCurrency}
              </CardTitle>
              <p className="text-xs text-muted-foreground truncate mt-0.5" title={`${cbdc.centralBank} · ${cbdc.country}`}>
                {cbdc.country} · {cbdc.centralBank}
              </p>
              <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground truncate">
                <span className={`shrink-0 ${statusColor}`}>
                  {cbdc.status}
                </span>
                <span className="text-muted-foreground/60 shrink-0">•</span>
                <span className="truncate">{cbdc.type}</span>
                {cbdc.dlt && (
                  <>
                    <span className="text-muted-foreground/60 shrink-0">•</span>
                    <span className="truncate">{cbdc.dlt}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </CardHeader>
      </Card>
    </Link>
  );
}
