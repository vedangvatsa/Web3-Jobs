'use client';

import { useMemo } from 'react';
// @ts-expect-error untyped d3-geo
import { geoNaturalEarth1, geoPath } from 'd3-geo';
// @ts-expect-error untyped topojson-client
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';

const COUNTRY_COLORS: Record<string, string> = {
  '840': '#1e3a8a', // United States (Highest)
  '702': '#1d4ed8', // Singapore (Very High)
  '156': '#2563eb', // China (High)
  '344': '#2563eb', // Hong Kong (High)
  '356': '#3b82f6', // India (Medium-High)
  '826': '#60a5fa', // United Kingdom (Medium)
  '372': '#60a5fa', // Ireland (Medium)
  '566': '#93c5fd', // Nigeria (Growing)
  '528': '#93c5fd', // Netherlands (Growing)
  '036': '#93c5fd', // Australia (Growing)
};

const TOP_COUNTRIES = [
  { name: 'United States', color: '#1e3a8a' },
  { name: 'Singapore', color: '#1d4ed8' },
  { name: 'China', color: '#2563eb' },
  { name: 'Hong Kong', color: '#2563eb' },
  { name: 'India', color: '#3b82f6' },
  { name: 'United Kingdom', color: '#60a5fa' },
  { name: 'Ireland', color: '#60a5fa' },
  { name: 'Nigeria', color: '#93c5fd' },
  { name: 'Netherlands', color: '#93c5fd' },
  { name: 'Australia', color: '#93c5fd' },
];

const CITY_BUBBLES: Array<{ name: string; coords: [number, number]; r: number }> = [
  // North America
  { name: 'San Francisco', coords: [-122.4, 37.8], r: 8.5 },
  { name: 'Los Angeles', coords: [-118.2, 34.1], r: 6 },
  { name: 'Seattle', coords: [-122.3, 47.6], r: 5 },
  { name: 'Denver', coords: [-105.0, 39.7], r: 5 },
  { name: 'Austin', coords: [-97.7, 30.3], r: 5.5 },
  { name: 'Chicago', coords: [-87.6, 41.9], r: 5.5 },
  { name: 'New York', coords: [-74.0, 40.7], r: 9 },
  { name: 'Boston', coords: [-71.1, 42.4], r: 5 },
  { name: 'Miami', coords: [-80.2, 25.8], r: 6.5 },
  { name: 'Toronto', coords: [-79.4, 43.7], r: 5.5 },
  { name: 'Montreal', coords: [-73.6, 45.5], r: 4.5 },
  { name: 'Vancouver', coords: [-123.1, 49.3], r: 5.5 },
  { name: 'Mexico City', coords: [-99.1, 19.4], r: 5 },

  // Latin America
  { name: 'Bogotá', coords: [-74.1, 4.7], r: 4.5 },
  { name: 'Medellín', coords: [-75.6, 6.2], r: 4 },
  { name: 'Cali', coords: [-76.5, 3.4], r: 3 },
  { name: 'Caracas', coords: [-66.9, 10.5], r: 3.5 },
  { name: 'Quito', coords: [-78.5, -0.2], r: 3 },
  { name: 'Lima', coords: [-77.0, -12.0], r: 4 },
  { name: 'La Paz', coords: [-68.1, -16.5], r: 2.5 },
  { name: 'Asunción', coords: [-57.6, -25.3], r: 2.5 },
  { name: 'Brasília', coords: [-47.9, -15.8], r: 4 },
  { name: 'Salvador', coords: [-38.5, -13.0], r: 3.5 },
  { name: 'Fortaleza', coords: [-38.5, -3.7], r: 3 },
  { name: 'Belo Horizonte', coords: [-43.9, -19.9], r: 4 },
  { name: 'São Paulo', coords: [-46.6, -23.5], r: 8.5 },
  { name: 'Rio de Janeiro', coords: [-43.2, -22.9], r: 5 },
  { name: 'Porto Alegre', coords: [-51.2, -30.0], r: 3.5 },
  { name: 'Buenos Aires', coords: [-58.4, -34.6], r: 6 },
  { name: 'Córdoba', coords: [-64.2, -31.4], r: 3 },
  { name: 'Santiago', coords: [-70.7, -33.4], r: 4.5 },

  // Europe
  { name: 'London', coords: [-0.1, 51.5], r: 7.5 },
  { name: 'Dublin', coords: [-6.3, 53.3], r: 5.5 },
  { name: 'Lisbon', coords: [-9.1, 38.7], r: 5.5 },
  { name: 'Madrid', coords: [-3.7, 40.4], r: 4.5 },
  { name: 'Barcelona', coords: [2.2, 41.4], r: 5 },
  { name: 'Paris', coords: [2.3, 48.9], r: 6 },
  { name: 'Amsterdam', coords: [4.9, 52.4], r: 6 },
  { name: 'Brussels', coords: [4.4, 50.8], r: 4 },
  { name: 'Zurich', coords: [8.5, 47.4], r: 5.5 },
  { name: 'Zug', coords: [8.5, 47.2], r: 4.5 },
  { name: 'Berlin', coords: [13.4, 52.5], r: 6 },
  { name: 'Munich', coords: [11.6, 48.1], r: 4.5 },
  { name: 'Milan', coords: [9.2, 45.5], r: 5 },
  { name: 'Rome', coords: [12.5, 41.9], r: 4 },
  { name: 'Warsaw', coords: [21.0, 52.2], r: 4.5 },
  { name: 'Prague', coords: [14.4, 50.1], r: 4.5 },
  { name: 'Stockholm', coords: [18.1, 59.3], r: 4.5 },
  { name: 'Athens', coords: [23.7, 38.0], r: 4 },
  { name: 'Istanbul', coords: [29.0, 41.0], r: 5.5 },

  // Middle East & Africa
  { name: 'Dubai', coords: [55.3, 25.2], r: 7 },
  { name: 'Abu Dhabi', coords: [54.4, 24.5], r: 5 },
  { name: 'Riyadh', coords: [46.7, 24.7], r: 4.5 },
  { name: 'Tel Aviv', coords: [34.8, 32.1], r: 5 },
  { name: 'Cairo', coords: [31.2, 30.0], r: 4.5 },
  { name: 'Tunis', coords: [10.2, 36.8], r: 3 },
  { name: 'Algiers', coords: [3.1, 36.8], r: 3 },
  { name: 'Dakar', coords: [-17.4, 14.7], r: 3 },
  { name: 'Abidjan', coords: [-4.0, 5.3], r: 3 },
  { name: 'Lagos', coords: [3.4, 6.5], r: 6.5 },
  { name: 'Douala', coords: [9.7, 4.0], r: 2.5 },
  { name: 'Kinshasa', coords: [15.3, -4.3], r: 3.5 },
  { name: 'Luanda', coords: [13.2, -8.8], r: 3 },
  { name: 'Kampala', coords: [32.6, 0.3], r: 3 },
  { name: 'Nairobi', coords: [36.8, -1.3], r: 5 },
  { name: 'Dar es Salaam', coords: [39.3, -6.8], r: 3 },
  { name: 'Lusaka', coords: [28.3, -15.4], r: 2.5 },
  { name: 'Harare', coords: [31.0, -17.8], r: 3 },
  { name: 'Cape Town', coords: [18.4, -33.9], r: 5 },
  { name: 'Johannesburg', coords: [28.0, -26.2], r: 6 },
  { name: 'Durban', coords: [31.0, -29.9], r: 3.5 },

  // Russia & CIS
  { name: 'Moscow', coords: [37.6, 55.8], r: 6 },
  { name: 'Saint Petersburg', coords: [30.3, 59.9], r: 4.5 },
  { name: 'Kazan', coords: [49.1, 55.8], r: 3 },
  { name: 'Yekaterinburg', coords: [60.6, 56.8], r: 3.5 },
  { name: 'Novosibirsk', coords: [82.9, 55.0], r: 3.5 },
  { name: 'Krasnoyarsk', coords: [92.9, 56.0], r: 2.5 },
  { name: 'Irkutsk', coords: [104.3, 52.3], r: 2.5 },
  { name: 'Vladivostok', coords: [131.9, 43.1], r: 3 },

  // Asia
  { name: 'Mumbai', coords: [72.9, 19.1], r: 7.5 },
  { name: 'New Delhi', coords: [77.2, 28.6], r: 8 },
  { name: 'Bengaluru', coords: [77.6, 13.0], r: 7 },
  { name: 'Hyderabad', coords: [78.5, 17.4], r: 5 },
  { name: 'Singapore', coords: [103.8, 1.35], r: 9.5 },
  { name: 'Bangkok', coords: [100.5, 13.8], r: 5.5 },
  { name: 'Ho Chi Minh City', coords: [106.7, 10.8], r: 5.5 },
  { name: 'Kuala Lumpur', coords: [101.7, 3.1], r: 4.5 },
  { name: 'Jakarta', coords: [106.8, -6.2], r: 5 },
  { name: 'Manila', coords: [121.0, 14.6], r: 5 },
  { name: 'Hong Kong', coords: [114.2, 22.3], r: 8 },
  { name: 'Shenzhen', coords: [114.1, 22.5], r: 6.5 },
  { name: 'Shanghai', coords: [121.5, 31.2], r: 7 },
  { name: 'Beijing', coords: [116.4, 39.9], r: 6.5 },
  { name: 'Taipei', coords: [121.6, 25.0], r: 5.5 },
  { name: 'Seoul', coords: [127.0, 37.6], r: 6.5 },
  { name: 'Tokyo', coords: [139.7, 35.7], r: 6.5 },

  // Oceania
  { name: 'Sydney', coords: [151.2, -33.9], r: 6 },
  { name: 'Melbourne', coords: [144.9, -37.8], r: 5 },
  { name: 'Brisbane', coords: [153.0, -27.5], r: 3.5 },
  { name: 'Perth', coords: [115.9, -31.9], r: 3 },
  { name: 'Auckland', coords: [174.8, -36.8], r: 4 },

  // Additional global hubs for worldwide density
  { name: 'Phoenix', coords: [-112.1, 33.4], r: 3.5 },
  { name: 'Dallas', coords: [-96.8, 32.8], r: 4 },
  { name: 'Atlanta', coords: [-84.4, 33.7], r: 4 },
  { name: 'Washington DC', coords: [-77.0, 38.9], r: 4 },
  { name: 'Calgary', coords: [-114.1, 51.0], r: 3 },
  { name: 'Panama City', coords: [-79.5, 9.0], r: 3 },
  { name: 'Montevideo', coords: [-56.2, -34.9], r: 3 },
  { name: 'Porto', coords: [-8.6, 41.2], r: 3 },
  { name: 'Vienna', coords: [16.4, 48.2], r: 3.5 },
  { name: 'Budapest', coords: [19.0, 47.5], r: 3 },
  { name: 'Bucharest', coords: [26.1, 44.4], r: 3 },
  { name: 'Kyiv', coords: [30.5, 50.5], r: 3.5 },
  { name: 'Tallinn', coords: [24.7, 59.4], r: 3.5 },
  { name: 'Helsinki', coords: [24.9, 60.2], r: 3 },
  { name: 'Oslo', coords: [10.8, 59.9], r: 3 },
  { name: 'Copenhagen', coords: [12.6, 55.7], r: 3.5 },
  { name: 'Accra', coords: [-0.2, 5.6], r: 3.5 },
  { name: 'Abuja', coords: [7.5, 9.1], r: 3.5 },
  { name: 'Kigali', coords: [30.1, -1.9], r: 3 },
  { name: 'Addis Ababa', coords: [38.7, 9.0], r: 3 },
  { name: 'Casablanca', coords: [-7.6, 33.6], r: 3 },
  { name: 'Doha', coords: [51.5, 25.3], r: 3.5 },
  { name: 'Almaty', coords: [76.9, 43.2], r: 3 },
  { name: 'Tashkent', coords: [69.2, 41.3], r: 2.5 },
  { name: 'Karachi', coords: [67.0, 24.9], r: 3.5 },
  { name: 'Pune', coords: [73.9, 18.5], r: 4 },
  { name: 'Indore', coords: [75.9, 22.7], r: 3 },
  { name: 'Lucknow', coords: [80.9, 26.8], r: 3 },
  { name: 'Jaipur', coords: [75.8, 26.9], r: 3 },
  { name: 'Ahmedabad', coords: [72.6, 23.0], r: 3.5 },
  { name: 'Kochi', coords: [76.3, 10.0], r: 3 },
  { name: 'Chandigarh', coords: [76.8, 30.7], r: 3 },
  { name: 'Chennai', coords: [80.3, 13.1], r: 3.5 },
  { name: 'Dhaka', coords: [90.4, 23.8], r: 3 },
  { name: 'Hanoi', coords: [105.8, 21.0], r: 4 },
  { name: 'Chiang Mai', coords: [99.0, 18.8], r: 3.5 },
  { name: 'Bali', coords: [115.2, -8.7], r: 4 },
  { name: 'Cebu', coords: [123.9, 10.3], r: 3 },
  { name: 'Chengdu', coords: [104.1, 30.7], r: 4 },
  { name: 'Hangzhou', coords: [120.2, 30.3], r: 4.5 },
  { name: 'Osaka', coords: [135.5, 34.7], r: 4 },
  // Additional Web3 hubs worldwide
  { name: 'San Diego', coords: [-117.2, 32.7], r: 3.5 },
  { name: 'Portland', coords: [-122.7, 45.5], r: 3.5 },
  { name: 'Salt Lake City', coords: [-111.9, 40.8], r: 3 },
  { name: 'Minneapolis', coords: [-93.3, 45.0], r: 3 },
  { name: 'Detroit', coords: [-83.0, 42.3], r: 3 },
  { name: 'Philadelphia', coords: [-75.2, 40.0], r: 3.5 },
  { name: 'Raleigh', coords: [-78.6, 35.8], r: 3 },
  { name: 'Waterloo', coords: [-80.5, 43.5], r: 3.5 },
  { name: 'San Juan', coords: [-66.1, 18.5], r: 3.5 },
  { name: 'San José', coords: [-84.1, 9.9], r: 3 },
  { name: 'Frankfurt', coords: [8.7, 50.1], r: 4.5 },
  { name: 'Hamburg', coords: [10.0, 53.6], r: 3.5 },
  { name: 'Geneva', coords: [6.1, 46.2], r: 4 },
  { name: 'Lausanne', coords: [6.6, 46.5], r: 3.5 },
  { name: 'Lugano', coords: [9.0, 46.0], r: 3.5 },
  { name: 'Belgrade', coords: [20.5, 44.8], r: 3.5 },
  { name: 'Sofia', coords: [23.3, 42.7], r: 3 },
  { name: 'Tbilisi', coords: [44.8, 41.7], r: 3.5 },
  { name: 'Yerevan', coords: [44.5, 40.2], r: 3 },
  { name: 'Marrakech', coords: [-8.0, 31.6], r: 3 },
  { name: 'Fukuoka', coords: [130.4, 33.6], r: 3 },
  { name: 'Da Nang', coords: [108.2, 16.1], r: 3.5 },
  { name: 'Phnom Penh', coords: [104.9, 11.6], r: 3 },
  { name: 'Wellington', coords: [174.8, -41.3], r: 3 },
  { name: 'Nashville', coords: [-86.8, 36.2], r: 3 },
  { name: 'Columbus', coords: [-83.0, 40.0], r: 3 },
  { name: 'Charlotte', coords: [-80.8, 35.2], r: 3 },
  { name: 'Tampa', coords: [-82.5, 28.0], r: 3 },
  { name: 'Monterrey', coords: [-100.3, 25.7], r: 3 },
  { name: 'Guadalajara', coords: [-103.3, 20.7], r: 3 },
  { name: 'Recife', coords: [-34.9, -8.0], r: 3 },
  { name: 'Curitiba', coords: [-49.3, -25.4], r: 3 },
  { name: 'Rosario', coords: [-60.6, -32.9], r: 2.5 },
  { name: 'Manchester', coords: [-2.2, 53.5], r: 3.5 },
  { name: 'Edinburgh', coords: [-3.2, 55.9], r: 3 },
  { name: 'Lyon', coords: [4.8, 45.8], r: 3 },
  { name: 'Rotterdam', coords: [4.5, 51.9], r: 3.5 },
  { name: 'Valencia', coords: [-0.4, 39.5], r: 3 },
  { name: 'Kraków', coords: [19.9, 50.1], r: 3 },
  { name: 'Ibadan', coords: [3.9, 7.4], r: 3 },
  { name: 'Enugu', coords: [7.5, 6.5], r: 2.5 },
  { name: 'Mombasa', coords: [39.7, -4.0], r: 2.5 },
  { name: 'Pretoria', coords: [28.2, -25.7], r: 3 },
  { name: 'Surabaya', coords: [112.8, -7.3], r: 3 },
  { name: 'Bandung', coords: [107.6, -6.9], r: 3 },
  { name: 'Nanjing', coords: [118.8, 32.1], r: 3.5 },
  { name: 'Wuhan', coords: [114.3, 30.6], r: 3.5 },
];

export function CommunityGeographyMap() {
  const { countries, bubbles } = useMemo(() => {
    const projection = geoNaturalEarth1().scale(148).translate([390, 200]);
    const pathGenerator = geoPath(projection);
    const geo = feature(
      worldAtlas as unknown as Parameters<typeof feature>[0],
      (worldAtlas as unknown as { objects: { countries: Parameters<typeof feature>[1] } }).objects.countries
    ) as unknown as { features: Array<{ id?: string; geometry: GeoJSON.Geometry; properties: Record<string, unknown> }> };

    const countryPaths = geo.features
      .filter((f) => f.id !== '010')
      .map((f, i) => {
        const id = String(f.id ?? i).padStart(3, '0');
        return {
          key: id + '-' + i,
          d: pathGenerator(f as unknown as GeoJSON.Feature) ?? '',
          fill: COUNTRY_COLORS[id],
        };
      });

    const cityPoints = CITY_BUBBLES.map((city) => {
      const pos = projection(city.coords) ?? [0, 0];
      return { ...city, x: pos[0], y: pos[1] };
    });

    return { countries: countryPaths, bubbles: cityPoints };
  }, []);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-muted/25">
        <svg
          viewBox="85 15 690 340"
          className="h-auto w-full"
          role="img"
          aria-label="Global audience map across major Web3 hubs"
        >
          <g className="fill-muted-foreground/20 stroke-background" strokeWidth="0.5">
            {countries.map((c) => (
              <path key={c.key} d={c.d} />
            ))}
          </g>
          <g>
            {bubbles.map((b) => (
              <circle
                key={b.name}
                cx={b.x}
                cy={b.y}
                r={b.r * 1.45}
                fill="#2563eb"
                fillOpacity={0.65}
                stroke="#ffffff"
                strokeWidth="0.8"
              />
            ))}
          </g>
        </svg>
      </div>

      <div className="rounded-md border bg-muted/20 px-3 py-2.5">
        <p className="text-xs font-medium text-muted-foreground">Top 10 Countries / Regions</p>
        <div className="mt-2 grid grid-cols-2 gap-1.5 text-center text-xs sm:grid-cols-5">
          {TOP_COUNTRIES.map((country) => (
            <span
              key={country.name}
              className="truncate rounded-md border bg-background px-2 py-1 text-muted-foreground"
            >
              {country.name}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
