import type { CbdcProfile } from '@/types';

export type CbdcMapGroup = {
  key: string;
  label: string;
  country: string;
  cbdcs: CbdcProfile[];
  coordinates: [number, number];
};

const COUNTRY_COORDINATES: Record<string, [number, number]> = {
  'united arab emirates': [23.4241, 53.8478],
  'uae': [23.4241, 53.8478],
  'singapore': [1.3521, 103.8198],
  'russian federation': [61.524, 105.3188],
  'russia': [61.524, 105.3188],
  'india': [20.5937, 78.9629],
  'honduras': [15.2, -86.2419],
  'euro area': [50.8503, 4.3517],
  'european union': [50.8503, 4.3517],
  'sweden': [60.1282, 18.6435],
  'south korea': [35.9078, 127.7669],
  'korea': [35.9078, 127.7669],
  'new zealand': [-40.9006, 174.886],
  'morocco': [31.7917, -7.0926],
  'australia': [-25.2744, 133.7751],
  'brazil': [-14.235, -51.9253],
  'china': [35.8617, 104.1954],
  'japan': [36.2048, 138.2529],
  'united states': [37.0902, -95.7129],
  'united states of america': [37.0902, -95.7129],
  'united kingdom': [55.3781, -3.436],
  'canada': [56.1304, -106.3468],
  'switzerland': [46.8182, 8.2275],
  'nigeria': [9.082, 8.6753],
  'bahamas': [25.0343, -77.3963],
  'jamaica': [18.1096, -77.2975],
  'south africa': [-30.5595, 22.9375],
  'saudi arabia': [23.8859, 45.0792],
  'turkey': [38.9637, 35.2433],
  'norway': [60.472, 8.4689],
  'israel': [31.0461, 34.8516],
  'thailand': [15.87, 100.9925],
  'hong kong': [22.3193, 114.1694],
  'macau': [22.1987, 113.5439],
  'indonesia': [-0.7893, 113.9213],
  'malaysia': [4.2105, 101.9758],
  'philippines': [12.8797, 121.774],
  'vietnam': [14.0583, 108.2772],
  'cambodia': [12.5657, 104.991],
  'laos': [19.8563, 102.4955],
  'ghana': [7.9465, -1.0232],
  'kenya': [-0.0236, 37.9062],
  'rwanda': [-1.9403, 29.8739],
  'uganda': [1.3733, 32.2903],
  'tanzania': [-6.369, 34.8888],
  'zambia': [-13.1339, 27.8493],
  'zimbabwe': [-19.0154, 29.1549],
  'egypt': [26.8206, 30.8025],
  'mexico': [23.6345, -102.5528],
  'colombia': [4.5709, -74.2973],
  'chile': [-35.6751, -71.543],
  'peru': [-9.19, -75.0152],
  'argentina': [-38.4161, -63.6167],
  'armenia': [40.0691, 45.0382],
  'azerbaijan': [40.1431, 47.5769],
  'costa rica': [9.7489, -83.7534],
  'guatemala': [15.7835, -90.2308],
  'paraguay': [-23.4425, -58.4438],
  'tunisia': [33.8869, 9.5375],
  'uruguay': [-32.5228, -55.7658],
  'kazakhstan': [48.0196, 66.9237],
  'ukraine': [48.3794, 31.1656],
  'georgia': [42.3154, 43.3569],
  'pakistan': [30.3753, 69.3451],
  'taiwan': [23.6978, 120.9605],
  'bangladesh': [23.685, 90.3563],
  'sri lanka': [7.8731, 80.7718],
  'nepal': [28.3949, 84.124],
  'bhutan': [27.5142, 90.4336],
  'palau': [7.515, 134.5825],
  'republic of palau': [7.515, 134.5825],
  'fiji': [-17.7134, 178.065],
  'solomon islands': [-9.6457, 160.1562],
  'vanuatu': [-15.3767, 166.9592],
  'tonga': [-21.1789, -175.1982],
  'samoa': [-13.759, -172.1046],
  'papua new guinea': [-6.3149, 143.9555],
  'iran': [32.4279, 53.688],
  'iraq': [33.2232, 43.6793],
  'jordan': [30.5852, 36.2384],
  'lebanon': [33.8547, 35.8623],
  'kuwait': [29.3117, 47.4818],
  'qatar': [25.3548, 51.1839],
  'bahrain': [26.0667, 50.5577],
  'oman': [21.5126, 55.9233],
  'mauritius': [-20.3484, 57.5522],
  'namibia': [-22.9576, 18.4904],
  'botswana': [-22.3285, 24.6849],
  'eswatini': [-26.5225, 31.4659],
  'lesotho': [-29.6099, 28.2336],
  'bermuda': [32.3078, -64.7505],
  'aruba': [12.5211, -69.9683],
  'curacao': [12.1696, -68.99],
  'barbados': [13.1939, -59.5432],
  'trinidad and tobago': [10.6918, -61.2225],
  'belize': [17.1899, -88.4976],
  'haiti': [18.9712, -72.2852],
  'dominican republic': [18.7357, -70.1627],
  'bolivia': [-16.2902, -63.5887],
  'ecuador': [-1.8312, -78.1834],
  'venezuela': [6.4238, -66.5897],
  'iceland': [64.9631, -19.0208],
  'denmark': [56.2639, 9.5018],
  'poland': [51.9194, 19.1451],
  'czech republic': [49.8175, 15.473],
  'czechia': [49.8175, 15.473],
  'hungary': [47.1625, 19.5033],
  'romania': [45.9432, 24.9668],
  'bulgaria': [42.7339, 25.4858],
  'serbia': [44.0165, 21.0059],
  'montenegro': [42.7087, 19.3744],
  'bosnia and herzegovina': [43.9159, 17.6791],
  'north macedonia': [41.6086, 21.7453],
  'albania': [41.1533, 20.1683],
  'belarus': [53.7098, 27.9534],
  'moldova': [47.4116, 28.3699],
  'uzbekistan': [41.3775, 64.5853],
  'kyrgyzstan': [41.2044, 74.7661],
  'mongolia': [46.8625, 103.8467],
  'myanmar': [21.9162, 95.956],
  'madagascar': [-18.7669, 46.8691],
  'mozambique': [-18.6657, 35.5296],
  'angola': [-11.2027, 17.8739],
  'cameroon': [7.3697, 12.3547],
  'ethiopia': [9.145, 40.4897],
  'senegal': [14.4974, -14.4524],
  'benin': [9.3077, 2.3158],
  'cuba': [21.5218, -77.7812],
  'nicaragua': [12.8654, -85.2072],
  'maldives': [3.2028, 73.2207],
  'timor-leste': [-8.8742, 125.7275],
  'liberia': [6.4281, -9.4295],
  'sudan': [12.8628, 30.2176],
  'yemen': [15.5527, 48.5164],
  'mauritania': [21.0079, -10.9408],
  'malawi': [-13.2543, 34.3015],
  'palestine': [31.9522, 35.2332],
  'finland': [61.9241, 25.7482],
  'algeria': [28.0339, 1.6596],
  'austria': [47.5162, 14.5501],
  'belgium': [50.5039, 4.4699],
  'france': [46.2276, 2.2137],
  'germany': [51.1657, 10.4515],
  'italy': [41.8719, 12.5674],
  'spain': [40.4637, -3.7492],
  'netherlands': [52.1326, 5.2913],
  'portugal': [39.3999, -8.2245],
  'greece': [39.0742, 21.8243],
  'ireland': [53.1424, -7.6921],
};

export function getCountryCoordinates(countryName: string): [number, number] | null {
  if (!countryName) return null;
  const name = countryName.trim().toLowerCase();
  if (COUNTRY_COORDINATES[name]) return COUNTRY_COORDINATES[name];
  if (name.includes(',')) {
    const first = name.split(',')[0].trim();
    if (COUNTRY_COORDINATES[first]) return COUNTRY_COORDINATES[first];
  }
  if (name.includes('caribbean')) return [17.1899, -61.78];
  if (name.includes('central africa')) return [3.848, 11.5021];
  if (name.includes('western african')) return [14.4974, -14.4524];
  if (name.includes('euro')) return [50.8503, 4.3517];
  return null;
}

/** Map pin label: first jurisdiction when catalog stores "A, B, …" for cross-border work. */
export function getMapPrimaryCountry(countryField: string): string {
  const trimmed = countryField.trim();
  if (!trimmed.includes(',')) return trimmed;
  return trimmed.split(',')[0].trim();
}

/** Every jurisdiction that should surface this CBDC on the map (cross-border rows list each partner). */
export function expandMapJurisdictions(countryField: string): string[] {
  const trimmed = countryField.trim();
  if (!trimmed) return [];
  if (!trimmed.includes(',')) return [trimmed];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of trimmed.split(',')) {
    const name = part.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

function addCbdcToMapGroup(
  groups: Map<string, CbdcMapGroup>,
  mapCountry: string,
  coords: [number, number],
  cbdc: CbdcProfile,
) {
  const key = `${coords[0].toFixed(2)},${coords[1].toFixed(2)}`;
  const existing = groups.get(key);
  if (existing) {
    if (existing.cbdcs.some((row) => row.slug === cbdc.slug)) return;
    existing.cbdcs.push(cbdc);
    return;
  }
  groups.set(key, {
    key,
    label: `${mapCountry} (${cbdc.digitalCurrency})`,
    country: mapCountry,
    cbdcs: [cbdc],
    coordinates: coords,
  });
}

export function groupCbdcsForMap(cbdcs: CbdcProfile[]): CbdcMapGroup[] {
  const groups = new Map<string, CbdcMapGroup>();

  for (const cbdc of cbdcs) {
    for (const jurisdiction of expandMapJurisdictions(cbdc.country)) {
      const coords = getCountryCoordinates(jurisdiction);
      if (!coords) continue;
      const mapCountry = getMapPrimaryCountry(jurisdiction);
      addCbdcToMapGroup(groups, mapCountry, coords, cbdc);
    }
  }

  for (const group of groups.values()) {
    group.cbdcs.sort((a, b) => a.digitalCurrency.localeCompare(b.digitalCurrency));
  }

  return Array.from(groups.values()).sort(
    (a, b) => b.cbdcs.length - a.cbdcs.length || a.country.localeCompare(b.country),
  );
}
