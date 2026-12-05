import { COUNTRY_NAMES, normalizeCountry, type EventListItem } from '@/lib/events';

export type EventMapGroup = {
  key: string;
  label: string;
  events: EventListItem[];
  coordinates: [number, number];
};

/** Country names (and common aliases) → ISO code for map grouping. */
export const EVENT_MAP_COUNTRY_CODES: Record<string, string> = {
  'united arab emirates': 'AE',
  uae: 'AE',
  bolivia: 'BO',
  brazil: 'BR',
  bulgaria: 'BG',
  canada: 'CA',
  'dominican republic': 'DO',
  'el salvador': 'SV',
  finland: 'FI',
  france: 'FR',
  germany: 'DE',
  ghana: 'GH',
  'hong kong': 'HK',
  india: 'IN',
  indonesia: 'ID',
  italy: 'IT',
  japan: 'JP',
  malawi: 'MW',
  portugal: 'PT',
  rwanda: 'RW',
  singapore: 'SG',
  'south africa': 'ZA',
  'south korea': 'KR',
  'republic of korea': 'KR',
  spain: 'ES',
  switzerland: 'CH',
  thailand: 'TH',
  turkey: 'TR',
  türkiye: 'TR',
  turkiye: 'TR',
  'united kingdom': 'GB',
  uk: 'GB',
  'great britain': 'GB',
  britain: 'GB',
  england: 'GB',
  'united states': 'US',
  'united states of america': 'US',
  usa: 'US',
  'u.s.': 'US',
  'u.s.a.': 'US',
  america: 'US',
  mexico: 'MX',
  ethiopia: 'ET',
  honduras: 'HN',
  malaysia: 'MY',
  nigeria: 'NG',
  colombia: 'CO',
  netherlands: 'NL',
  'the netherlands': 'NL',
  holland: 'NL',
  australia: 'AU',
  austria: 'AT',
  nepal: 'NP',
  cyprus: 'CY',
  azerbaijan: 'AZ',
  bahrain: 'BH',
  botswana: 'BW',
  croatia: 'HR',
  georgia: 'GE',
  madagascar: 'MG',
  malta: 'MT',
  qatar: 'QA',
  'puerto rico': 'PR',
  'sri lanka': 'LK',
  latvia: 'LV',
  philippines: 'PH',
  chile: 'CL',
  china: 'CN',
  greece: 'GR',
  norway: 'NO',
  slovenia: 'SI',
  taiwan: 'TW',
  kenya: 'KE',
  vietnam: 'VN',
  poland: 'PL',
  romania: 'RO',
  serbia: 'RS',
  czechia: 'CZ',
  'czech republic': 'CZ',
};

/** Normalized `city|CC` → [lat, lng]. */
export const EVENT_MAP_CITY_COORDINATES: Record<string, [number, number]> = {
  'abu dhabi|AE': [24.45, 54.38],
  'dubai|AE': [25.2, 55.27],
  'cochabamba|BO': [-17.39, -66.16],
  'sao paulo|BR': [-23.55, -46.63],
  'sofia|BG': [42.7, 23.32],
  'toronto|CA': [43.65, -79.38],
  'punta cana|DO': [18.56, -68.37],
  // City centroid, not an event venue pin: Wikidata Q3110.
  'san salvador|SV': [13.697597, -89.191156],
  'helsinki|FI': [60.17, 24.94],
  'biarritz|FR': [43.48, -1.56],
  'cannes|FR': [43.55, 7.02],
  'nanterre|FR': [48.89, 2.21],
  'paris|FR': [48.86, 2.35],
  'berlin|DE': [52.52, 13.41],
  'dortmund|DE': [51.51, 7.47],
  'heilbronn|DE': [49.14, 9.22],
  'accra|GH': [5.56, -0.19],
  'hong kong|HK': [22.32, 114.17],
  'ahmedabad|IN': [23.02, 72.57],
  'bengaluru|IN': [12.97, 77.59],
  'chennai|IN': [13.08, 80.27],
  'bhopal|IN': [23.26, 77.41],
  'chandigarh|IN': [30.73, 76.78],
  'delhi|IN': [28.61, 77.21],
  'goa|IN': [15.49, 73.83],
  'hyderabad|IN': [17.39, 78.49],
  'indore|IN': [22.72, 75.86],
  'jaipur|IN': [26.91, 75.79],
  'lucknow|IN': [26.85, 80.95],
  'mandrem|IN': [15.66, 73.71],
  'mumbai|IN': [19.08, 72.88],
  'nashik|IN': [19.99, 73.79],
  'pune|IN': [18.52, 73.86],
  'surat|IN': [21.17, 72.83],
  'greater noida|IN': [28.47, 77.54],
  'pescara|IT': [42.46, 14.21],
  'milan|IT': [45.46, 9.19],
  'rome|IT': [41.9, 12.5],
  'bunkyo city|JP': [35.71, 139.75],
  'minato city|JP': [35.66, 139.75],
  'nakano city|JP': [35.71, 139.67],
  'tokyo|JP': [35.68, 139.76],
  'chuo city|JP': [35.67, 139.77],
  'blantyre|MW': [-15.79, 35.01],
  'kuala lumpur|MY': [3.14, 101.69],
  'amsterdam|NL': [52.37, 4.9],
  'lagos|NG': [6.52, 3.38],
  'lisbon|PT': [38.72, -9.14],
  'kigali|RW': [-1.94, 30.06],
  'nairobi|KE': [-1.29, 36.82],
  'colombo|LK': [6.93, 79.85],
  'riga|LV': [56.95, 24.11],
  'manila|PH': [14.6, 120.98],
  'geroskipou|CY': [34.76, 32.45],
  'funabashi|JP': [35.69, 139.99],
  'belgrade|RS': [44.81, 20.46],
  'singapore|SG': [1.35, 103.82],
  'cape town|ZA': [-33.92, 18.42],
  'johannesburg|ZA': [-26.2, 28.04],
  'seoul|KR': [37.57, 126.98],
  'auckland|NZ': [-36.85, 174.76],
  'barcelona|ES': [41.39, 2.17],
  'madrid|ES': [40.42, -3.7],
  'lugano|CH': [46, 8.95],
  'geneva|CH': [46.2, 6.15],
  'davos|CH': [46.8, 9.84],
  'opfikon|CH': [47.43, 8.58],
  'st. moritz|CH': [46.5, 9.84],
  'zurich|CH': [47.38, 8.54],
  'doha|QA': [25.29, 51.53],
  'manama|BH': [26.22, 50.58],
  'gaborone|BW': [-24.63, 25.92],
  'attard|MT': [35.89, 14.44],
  'tbilisi|GE': [41.72, 44.83],
  'zagreb|HR': [45.81, 15.98],
  'bangkok|TH': [13.76, 100.5],
  'bristol|GB': [51.45, -2.59],
  'hanoi|VN': [21.03, 105.85],
  'jakarta|ID': [-6.21, 106.85],
  'beyoglu|TR': [41.04, 28.98],
  'istanbul|TR': [41.01, 28.98],
  'vienna|AT': [48.21, 16.37],
  'sydney|AU': [-33.87, 151.21],
  'birmingham|GB': [52.48, -1.9],
  'london|GB': [51.51, -0.13],
  'watford|GB': [51.66, -0.4],
  'kathmandu|NP': [27.72, 85.32],
  'iskandar puteri|MY': [1.42, 103.65],
  'addis ababa|ET': [9.03, 38.74],
  'bogota|CO': [4.71, -74.07],
  'roatan|HN': [16.32, -86.53],
  'mexico city|MX': [19.43, -99.13],
  'alameda|US': [37.77, -122.26],
  'arlington|US': [38.88, -77.1],
  'atherton|US': [37.46, -122.2],
  'belmont|US': [37.52, -122.28],
  'berkeley|US': [37.87, -122.27],
  'burlingame|US': [37.58, -122.35],
  'danville|US': [37.82, -122.0],
  'dublin|US': [37.7, -121.94],
  'fremont|US': [37.55, -121.99],
  'hoboken|US': [40.74, -74.03],
  'jersey city|US': [40.72, -74.04],
  'menlo park|US': [37.45, -122.18],
  'mountain view|US': [37.39, -122.08],
  'newark|US': [40.74, -74.17],
  'oakland|US': [37.8, -122.27],
  'palo alto|US': [37.44, -122.14],
  'queens|US': [40.73, -73.82],
  'redwood city|US': [37.49, -122.23],
  'san carlos|US': [37.51, -122.26],
  'san jose|US': [37.34, -121.89],
  'san mateo|US': [37.56, -122.32],
  'san rafael|US': [37.97, -122.53],
  'santa clara|US': [37.35, -121.96],
  'sausalito|US': [37.86, -122.49],
  'south san francisco|US': [37.65, -122.41],
  'stanford|US': [37.43, -122.17],
  'stamford|US': [41.05, -73.54],
  'sunnyvale|US': [37.37, -122.04],
  'walnut creek|US': [37.91, -122.06],
  'woodside|US': [37.43, -122.25],
  'atlanta|US': [33.75, -84.39],
  'austin|US': [30.27, -97.74],
  'clarksville|US': [36.53, -87.36],
  'fort lauderdale|US': [26.12, -80.14],
  'marne|US': [43.01, -85.79],
  'naples|US': [26.14, -81.79],
  'oak brook|US': [41.83, -87.93],
  'san juan|PR': [18.47, -66.11],
  'sundance|US': [40.39, -111.5],
  'boston|US': [42.36, -71.06],
  'brooklyn|US': [40.68, -73.94],
  'columbus|US': [39.96, -82.99],
  'culver city|US': [34.02, -118.4],
  'davie|US': [26.08, -80.25],
  'denver|US': [39.74, -104.99],
  'fullerton|US': [33.87, -117.92],
  'las vegas|US': [36.17, -115.14],
  'miami|US': [25.76, -80.19],
  'miami beach|US': [25.79, -80.13],
  'new york|US': [40.71, -74.01],
  'san francisco|US': [37.77, -122.42],
  'washington dc|US': [38.91, -77.04],
  'baltimore|US': [39.29, -76.61],
  'falls church|US': [38.88, -77.17],
  'honolulu|US': [21.31, -157.86],
  'phoenix|US': [33.45, -112.07],
  'tempe|US': [33.43, -111.94],
  // City centres from GeoNames (lutangar/cities.json), reviewed 2026-10-01.
  'montreal|CA': [45.50884, -73.58781],
  'port moody|CA': [49.28124, -122.82457],
  'san diego|US': [32.71571, -117.16472],
  'plano|US': [33.01984, -96.69889],
  'portland|US': [45.52345, -122.67621],
  'chicago|US': [41.85003, -87.65005],
  'long beach|US': [33.76696, -118.18923],
  'los angeles|US': [34.05223, -118.24368],
  'paradise|US': [36.09719, -115.14666],
  'durham|US': [35.99403, -78.89862],
  'salt lake city|US': [40.76078, -111.89105],
  'zug|CH': [47.17242, 8.51745],
  'lausanne|CH': [46.516, 6.63282],
  'lancy|CH': [46.18981, 6.11441],
  'rio de janeiro|BR': [-22.90642, -43.18223],
  'florianopolis|BR': [-27.59667, -48.54917],
  'frankfurt am main|DE': [50.11552, 8.68417],
  'munich|DE': [48.13743, 11.57549],
  'brisbane|AU': [-27.46794, 153.02809],
  'melbourne|AU': [-37.814, 144.96332],
  'surry hills|AU': [-33.88374, 151.21282],
  'buenos aires|AR': [-34.61315, -58.37723],
  'jakarta|ID': [-6.21462, 106.84513],
  'bogor|ID': [-6.59444, 106.78917],
  'subang jaya|MY': [3.04384, 101.58062],
  'dublin|IE': [53.33306, -6.24889],
  'kyiv|UA': [50.45466, 30.5238],
  'brussels|BE': [50.85045, 4.34878],
  'medellin|CO': [6.245, -75.57151],
  'tel aviv|IL': [32.08088, 34.78057],
  'shinjuku|JP': [35.69115, 139.70854],
  'chiyoda|JP': [35.68449, 139.75056],
  'shibuya|JP': [35.6589, 139.70665],
  'kyoto|JP': [35.02107, 135.75385],
  'ho chi minh city|VN': [10.82302, 106.62965],
  'ikeja|NG': [6.59651, 3.34205],
  'prague|CZ': [50.08804, 14.42076],
  'taipei|TW': [25.05306, 121.52639],
  // Regional marker, not a venue location: https://en.wikipedia.org/wiki/Narayani_Zone
  'narayani|NP': [27.41667, 85],
  'annecy|FR': [45.90878, 6.12565],
  'arnhem|NL': [51.98, 5.91111],
  'athens|GR': [37.98376, 23.72784],
  'bandung|ID': [-6.92222, 107.60694],
  'bandung barat|ID': [-6.8393, 107.5119],
  'be\'er sheva|IL': [31.25181, 34.7913],
  'bekasi|ID': [-6.2349, 106.9896],
  'cali|CO': [3.43054, -76.5199],
  'cancun|MX': [21.17429, -86.84656],
  'canggu|ID': [-8.65583, 115.13417],
  'el zonte|SV': [13.495, -89.44],
  'faridabad|IN': [28.41124, 77.31316],
  'fort worth|US': [32.72541, -97.32085],
  'haarlem|NL': [52.38084, 4.63683],
  'halfweg|NL': [52.3825, 4.75417],
  'houston|US': [29.76328, -95.36327],
  'irving|US': [32.81402, -96.94889],
  'jakarta barat|ID': [-6.16833, 106.75889],
  'krakow|PL': [50.06143, 19.93658],
  'kuching|MY': [1.55, 110.33333],
  'magelang|ID': [-7.47056, 110.21778],
  'makassar|ID': [-5.14861, 119.43194],
  'malang|ID': [-7.9797, 112.6304],
  'manchester|GB': [53.48095, -2.23743],
  'mississauga|CA': [43.5789, -79.6583],
  'narashino|JP': [35.68184, 140.04152],
  'nashville|US': [36.16589, -86.78444],
  'nassau|BS': [25.05823, -77.34306],
  'newport beach|US': [33.61891, -117.92895],
  'oslo|NO': [59.91273, 10.74609],
  'parandwadi|IN': [18.6978817, 73.6539417],
  'rotterdam|NL': [51.9225, 4.47917],
  'seattle|US': [47.60621, -122.33207],
  'shenzhen|CN': [22.54554, 114.0683],
  'stockholm|SE': [59.32938, 18.06871],
  'tangerang selatan|ID': [-6.28862, 106.71789],
  'vadodara|IN': [22.29941, 73.20812],
  'vancouver|CA': [49.24966, -123.11934],
  'warsaw|PL': [52.22977, 21.01178],
  'yogyakarta|ID': [-7.80139, 110.36472],
  'dallas|US': [32.7767, -96.797],
  'mclean|US': [38.9339, -77.1773],
  'ikorodu|NG': [6.6194, 3.5105],
  'fribourg|CH': [46.8065, 7.162],
  'philadelphia|US': [39.9526, -75.1652],
  'den haag|NL': [52.0705, 4.3007],
};

export const EVENT_MAP_CITY_ALIASES: Record<string, string> = {
  beograd: 'belgrade',
  'hong kong island': 'hong kong',
  'abu dhabi uae': 'abu dhabi',
  'dubai uae': 'dubai',
  'new york city': 'new york',
  'sao paulo': 'sao paulo',
  'washington, dc': 'washington dc',
  'washington d c': 'washington dc',
  'أبو ظبي': 'abu dhabi',
  'delhi ncr': 'delhi',
  gurugram: 'delhi',
  gurgaon: 'delhi',
  'new delhi': 'delhi',
  noida: 'delhi',
  'navi mumbai': 'mumbai',
  'queens county': 'queens',
  gujarat: 'ahmedabad',
  bangalore: 'bengaluru',
  roatán: 'roatan',
  roatan: 'roatan',
  'mexico city': 'mexico city',
  'bogotá': 'bogota',
  bogota: 'bogota',
  sisli: 'istanbul',
  'şişli': 'istanbul',
  "t'bilisi": 'tbilisi',
  'st moritz': 'st. moritz',
  "ħ'attard": 'attard',
  hattard: 'attard',
  'المنامة': 'manama',
  rooftop: 'singapore',
  lisboa: 'lisbon',
  washington: 'washington dc',
  'shinjuku city': 'shinjuku',
  'chiyoda city': 'chiyoda',
  'hlavni mesto praha': 'prague',
  praha: 'prague',
  'krung thep maha nakhon': 'bangkok',
  geneve: 'geneva',
  'xinyi district': 'taipei',
  'brisbane city': 'brisbane',
  roma: 'rome',
  milano: 'milan',
  'kota jakarta barat': 'jakarta barat',
  'kota jakarta pusat': 'jakarta',
  'kota bogor': 'bogor',
  singapura: 'singapore',
  'dublin 2': 'dublin',
  bruxelles: 'brussels',
  'tel aviv-yafo': 'tel aviv',
  munchen: 'munich',
  'thanh pho ho chi minh': 'ho chi minh city',
  wien: 'vienna',
  warszawa: 'warsaw',
  'bandung barat regency': 'bandung barat',
  'jakarta barat (administrative city)': 'jakarta barat',
  farmagudi: 'goa',
  'kecamatan setiabudi': 'jakarta',
  'south melbourne': 'melbourne',
  kadikoy: 'istanbul',
  'kadıkoy': 'istanbul',
  'ciudad de mexico': 'mexico city',
  centre: 'singapore',
  'kecamatan kebayoran baru': 'jakarta',
  '千代田区': 'chiyoda',
  tuzla: 'istanbul',
  ambler: 'philadelphia',
  fatih: 'istanbul',
  barangaroo: 'sydney',
  'kecamatan tanah abang': 'jakarta',
  'kecamatan palmerah': 'jakarta',
  'barcelo bavaro beach': 'punta cana',
  'xinying village': 'taipei',
  'le kremlin-bicetre': 'paris',
  'sumida city': 'tokyo',
  'risch-rotkreuz': 'zug',
  'rancho santa fe': 'san diego',
};

export const EVENT_MAP_CITY_DISPLAY_NAMES: Record<string, string> = {
  delhi: 'Delhi NCR',
  mumbai: 'Mumbai',
  bengaluru: 'Bengaluru',
  'bandung barat': 'Bandung Barat Regency',
  'jakarta barat': 'Jakarta Barat (Administrative City)',
};

const NON_MAP_CITY = /^(global|tba|virtual|online|\?)$/i;

function titleCaseCity(city: string): string {
  return city
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** Canonical city label for UI + map (Navi Mumbai → Mumbai, New Delhi → Delhi NCR). */
export function getEventDisplayCity(city?: string | null, country?: string): string {
  const raw = (city || '').trim();
  if (!raw) return '';
  const normalized = normalizeEventMapCity(raw, getEventMapCountryCode(country) || undefined);
  return EVENT_MAP_CITY_DISPLAY_NAMES[normalized] || titleCaseCity(normalized);
}

export function getEventMapCountryCode(country?: string): string | null {
  const normalized = normalizeCountry(country || '');
  if (!normalized) return null;

  const byName = Object.entries(COUNTRY_NAMES).find(([, name]) => name === normalized);
  if (byName) return byName[0];

  return EVENT_MAP_COUNTRY_CODES[normalized.toLowerCase()] || null;
}

export function normalizeEventMapCity(city: string, countryCode?: string): string {
  const trimmed = city.trim();
  const normalized = trimmed
    .normalize('NFC')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  if (countryCode === 'SG' && normalized === 'complex') return 'singapore';
  const aliased = EVENT_MAP_CITY_ALIASES[normalized] || EVENT_MAP_CITY_ALIASES[trimmed.normalize('NFC')];
  if (aliased) return aliased;

  if (/ظبي/.test(trimmed) && /أبو|ابو|abu/i.test(trimmed)) return 'abu dhabi';
  if (/^دبي$/u.test(trimmed.normalize('NFC'))) return 'dubai';

  return normalized.split(',')[0].trim();
}

export function getEventMapCoordinates(city: string, countryCode: string): [number, number] | null {
  const normalizedCity = normalizeEventMapCity(city, countryCode);
  return EVENT_MAP_CITY_COORDINATES[`${normalizedCity}|${countryCode}`] || null;
}

export function shouldShowEventOnMap(event: Pick<EventListItem, 'city' | 'country'>): boolean {
  if (!event.city || NON_MAP_CITY.test(event.city.trim())) return false;
  const countryCode = getEventMapCountryCode(event.country);
  if (!countryCode) return false;
  return getEventMapCoordinates(event.city, countryCode) !== null;
}

export function groupEventsForMap(events: EventListItem[]): EventMapGroup[] {
  const locations = new Map<string, EventMapGroup>();

  events.forEach((event) => {
    if (!shouldShowEventOnMap(event)) return;
    const countryCode = getEventMapCountryCode(event.country)!;
    const city = normalizeEventMapCity(event.city!, countryCode);
    const coordinates = EVENT_MAP_CITY_COORDINATES[`${city}|${countryCode}`]!;
    const key = `${city}|${countryCode}`;
    const displayCity = EVENT_MAP_CITY_DISPLAY_NAMES[city] || titleCaseCity(city);
    const label = `${displayCity}, ${COUNTRY_NAMES[countryCode] || event.country}`;
    const group = locations.get(key) || { key, label, events: [], coordinates };
    group.events.push(event);
    locations.set(key, group);
  });

  return [...locations.values()].sort(
    (a, b) => b.events.length - a.events.length || a.label.localeCompare(b.label),
  );
}

/** Used by scripts/check-event-map-cities.ts */
export function listUnmappedMapEvents(events: EventListItem[]): {
  missingCoordinates: Array<{ key: string; count: number; rawCities: string[]; sample: string }>;
  missingCountry: Array<{ country: string; city: string; count: number }>;
} {
  const missingCoordinates = new Map<string, { count: number; rawCities: Set<string>; sample: string }>();
  const missingCountry = new Map<string, number>();

  for (const event of events) {
    if (!event.city || NON_MAP_CITY.test(event.city.trim())) continue;
    const countryCode = getEventMapCountryCode(event.country);
    if (!countryCode) {
      const k = `${event.country || '?'}|${event.city}`;
      missingCountry.set(k, (missingCountry.get(k) || 0) + 1);
      continue;
    }
    const city = normalizeEventMapCity(event.city, countryCode);
    const key = `${city}|${countryCode}`;
    if (!EVENT_MAP_CITY_COORDINATES[key]) {
      const cur = missingCoordinates.get(key) || { count: 0, rawCities: new Set<string>(), sample: event.name };
      cur.count += 1;
      cur.rawCities.add(event.city);
      missingCoordinates.set(key, cur);
    }
  }

  return {
    missingCoordinates: [...missingCoordinates.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .map(([key, v]) => ({
        key,
        count: v.count,
        rawCities: [...v.rawCities],
        sample: v.sample,
      })),
    missingCountry: [...missingCountry.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([k, count]) => {
        const [country, city] = k.split('|');
        return { country, city, count };
      }),
  };
}
