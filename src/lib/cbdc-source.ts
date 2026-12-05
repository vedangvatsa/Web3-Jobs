/**
 * CBDC Source Resolver
 * Analyzes CBDC announcement/source links to provide truthful, contextual button labels,
 * target host disclosures, and source categorization.
 */

const KNOWN_CENTRAL_BANK_DOMAINS: Record<string, string> = {
  'mas.gov.sg': 'Monetary Authority of Singapore (MAS)',
  'rbi.org.in': 'Reserve Bank of India (RBI)',
  'ecb.europa.eu': 'European Central Bank (ECB)',
  'bis.org': 'Bank for International Settlements (BIS)',
  'imf.org': 'International Monetary Fund (IMF)',
  'hkma.gov.hk': 'Hong Kong Monetary Authority (HKMA)',
  'rba.gov.au': 'Reserve Bank of Australia (RBA)',
  'boj.or.jp': 'Bank of Japan',
  'bok.or.kr': 'Bank of Korea',
  'riksbank.se': 'Sveriges Riksbank',
  'nationalbanken.dk': 'Danmarks Nationalbank',
  'banque-france.fr': 'Banque de France',
  'bankofengland.co.uk': 'Bank of England',
  'federalreserve.gov': 'Federal Reserve',
  'bankofcanada.ca': 'Bank of Canada',
  'bcb.gov.br': 'Banco Central do Brasil',
  'normativos.bcb.gov.br': 'Banco Central do Brasil',
  'centralbank.ae': 'Central Bank of the UAE',
  'cbr.ru': 'Bank of Russia',
  'snb.ch': 'Swiss National Bank',
  'efd.admin.ch': 'Swiss Federal Department of Finance',
  'norges-bank.no': 'Norges Bank',
  'bkam.ma': 'Bank Al-Maghrib',
  'bsp.gov.ph': 'Bangko Sentral ng Pilipinas',
  'cbn.gov.ng': 'Central Bank of Nigeria',
  'bi.go.id': 'Bank Indonesia',
  'bot.or.th': 'Bank of Thailand',
  'bnm.gov.my': 'Bank Negara Malaysia',
  'sama.gov.sa': 'Saudi Central Bank (SAMA)',
  'amf.org.ae': 'Arab Monetary Fund',
  'amcm.gov.mo': 'Monetary Authority of Macao',
  'bceao.int': 'Central Bank of West African States (BCEAO)',
  'eccb-centralbank.org': 'Eastern Caribbean Central Bank',
  'bankpng.gov.pg': 'Bank of Papua New Guinea',
  'resbank.co.za': 'South African Reserve Bank',
  'boi.org.il': 'Bank of Israel',
  'tcmb.gov.tr': 'Central Bank of the Republic of Turkey',
  'bnr.rw': 'National Bank of Rwanda',
  'centralbank.go.ke': 'Central Bank of Kenya',
  'bcentral.cl': 'Banco Central de Chile',
  'bcb.gob.bo': 'Banco Central de Bolivia',
  'bcp.gov.py': 'Banco Central del Paraguay',
  'bccr.fi.cr': 'Banco Central de Costa Rica',
  'bna.ao': 'Banco Nacional de Angola',
  'nbg.gov.ge': 'National Bank of Georgia',
  'nbp.pl': 'Narodowy Bank Polski',
  'cnb.cz': 'Czech National Bank',
  'mnb.hu': 'Magyar Nemzeti Bank',
  'oenb.at': 'Oesterreichische Nationalbank',
  'nbs.rs': 'National Bank of Serbia',
  'cbl.org.lr': 'Central Bank of Liberia',
  'palaugov.pw': 'Republic of Palau Government',
  'bom.mu': 'Bank of Mauritius',
  'bot.go.tz': 'Bank of Tanzania',
  'nrb.org.np': 'Nepal Rastra Bank',
  'bankofalbania.org': 'Bank of Albania',
  'bankofbotswana.bw': 'Bank of Botswana',
  'cb.is': 'Central Bank of Iceland',
  'cbaruba.org': 'Centrale Bank van Aruba',
  'centralbank.org.bb': 'Central Bank of Barbados',
  'centralbank.org.sz': 'Central Bank of Eswatini',
  'nbe.gov.et': 'National Bank of Ethiopia',
  'cbu.uz': 'Central Bank of Uzbekistan',
  'cbc.gov.tw': 'Central Bank of the Republic of China (Taiwan)',
  'mongolbank.mn': 'Bank of Mongolia',
  'bct.gov.tn': 'Banque Centrale de Tunisie',
  'payments.ca': 'Payments Canada',
  'swift.com': 'SWIFT',
  'unescap.org': 'United Nations ESCAP',
  'dci.mit.edu': 'MIT Digital Currency Initiative',
  'ledgerinsights.com': 'Ledger Insights',
  'thepaypers.com': 'The Paypers',
  'cointelegraph.com': 'Cointelegraph',
  'coindesk.com': 'CoinDesk',
  'bloomberg.com': 'Bloomberg',
  'reuters.com': 'Reuters',
  'asia.nikkei.com': 'Nikkei Asia',
  'soramitsu.co.jp': 'Soramitsu',
  'jri.co.jp': 'Japan Research Institute',
};

/** First parseable https URL from catalog link fields (may contain notes or multiple URLs). */
export function firstCbdcHttpsUrl(...candidates: (string | undefined)[]): string | undefined {
  for (const raw of candidates) {
    if (!raw) continue;
    for (const token of raw.split(/\s+/)) {
      const trimmed = token.trim();
      if (!trimmed) continue;
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:') return parsed.toString();
      } catch {
        continue;
      }
    }
  }
  return undefined;
}

export function hasCbdcHttpsSource(announcementLink?: string, whitepaperLink?: string): boolean {
  return Boolean(firstCbdcHttpsUrl(announcementLink, whitepaperLink));
}

export type CbdcSourceMeta = {
  host: string;
  sourceName: string;
  isGovOrCentralBank: boolean;
  isPdf: boolean;
  isArchive: boolean;
  /** Label for the top primary action button */
  headerActionText: string;
  /** Label for the Key Facts section action button */
  keyFactsActionText: string;
  /** Subtitle note under the Key Facts button explaining destination */
  destinationNote: string;
};

export function resolveCbdcSource(
  url?: string | null,
  fallbackBank?: string
): CbdcSourceMeta {
  if (!url) {
    return {
      host: '',
      sourceName: fallbackBank || 'Official Source',
      isGovOrCentralBank: false,
      isPdf: false,
      isArchive: false,
      headerActionText: 'Source Document',
      keyFactsActionText: 'View Source Details',
      destinationNote: '',
    };
  }

  try {
    const parsed = new URL(url);
    let host = parsed.hostname.replace(/^www\./, '');
    let pathname = parsed.pathname;
    let isArchive = false;

    if (host === 'web.archive.org') {
      isArchive = true;
      const match = pathname.match(/^\/web\/\d+(?:[a-z_]+)?\/(https?:\/\/[^\/]+(?:[^\s]*))/i);
      if (match && match[1]) {
        try {
          const originalParsed = new URL(match[1]);
          host = originalParsed.hostname.replace(/^www\./, '');
          pathname = originalParsed.pathname;
        } catch {
          // keep host as web.archive.org
        }
      }
    }

    const isPdf = pathname.toLowerCase().endsWith('.pdf');
    const knownName = KNOWN_CENTRAL_BANK_DOMAINS[host];
    const isGovOrCentralBank =
      Boolean(knownName) ||
      host.endsWith('.gov') ||
      host.endsWith('.gov.sg') ||
      host.endsWith('.gov.za') ||
      host.endsWith('.gov.br') ||
      host.endsWith('.gov.au') ||
      host.endsWith('.gov.hk') ||
      host.endsWith('.int') ||
      host.includes('centralbank') ||
      host.includes('bankof');

    const sourceName = knownName || host;

    let headerActionText: string;
    let keyFactsActionText: string;

    if (isGovOrCentralBank) {
      if (isPdf) {
        headerActionText = 'Official Whitepaper';
        keyFactsActionText = 'Read Whitepaper (PDF)';
      } else {
        headerActionText = 'Details';
        keyFactsActionText = 'View Details';
      }
    } else {
      if (isPdf) {
        headerActionText = 'Research Report';
        keyFactsActionText = 'Read Research Report (PDF)';
      } else {
        headerActionText = 'Source Coverage';
        keyFactsActionText = 'Read Coverage Article';
      }
    }

    const destinationNote = isArchive
      ? `Archived from ${sourceName}`
      : `Opens on ${sourceName}`;

    return {
      host,
      sourceName,
      isGovOrCentralBank,
      isPdf,
      isArchive,
      headerActionText,
      keyFactsActionText,
      destinationNote,
    };
  } catch {
    return {
      host: '',
      sourceName: fallbackBank || 'External Source',
      isGovOrCentralBank: false,
      isPdf: false,
      isArchive: false,
      headerActionText: 'External Source',
      keyFactsActionText: 'Visit Source',
      destinationNote: '',
    };
  }
}
