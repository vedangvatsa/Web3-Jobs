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
  { name: 'San Francisco', coords: [-122.4, 37.8], r: 8 },
  { name: 'New York', coords: [-74.0, 40.7], r: 9 },
  { name: 'Austin', coords: [-97.7, 30.3], r: 5 },
  { name: 'Toronto', coords: [-79.4, 43.7], r: 5 },
  { name: 'Vancouver', coords: [-123.1, 49.3], r: 6 },
  { name: 'São Paulo', coords: [-46.6, -23.5], r: 9 },
  { name: 'Buenos Aires', coords: [-58.4, -34.6], r: 5 },
  { name: 'London', coords: [-0.1, 51.5], r: 7 },
  { name: 'Dublin', coords: [-6.3, 53.3], r: 5 },
  { name: 'Amsterdam', coords: [4.9, 52.4], r: 6 },
  { name: 'Berlin', coords: [13.4, 52.5], r: 5 },
  { name: 'Paris', coords: [2.3, 48.9], r: 6 },
  { name: 'Milan', coords: [9.2, 45.5], r: 5 },
  { name: 'Istanbul', coords: [29.0, 41.0], r: 5 },
  { name: 'Lagos', coords: [3.4, 6.5], r: 6 },
  { name: 'Johannesburg', coords: [28.0, -26.2], r: 6 },
  { name: 'Dubai', coords: [55.3, 25.2], r: 5 },
  { name: 'Mumbai', coords: [72.9, 19.1], r: 8 },
  { name: 'New Delhi', coords: [77.2, 28.6], r: 9 },
  { name: 'Bengaluru', coords: [77.6, 13.0], r: 6 },
  { name: 'Singapore', coords: [103.8, 1.35], r: 9 },
  { name: 'Hong Kong', coords: [114.2, 22.3], r: 7 },
  { name: 'Beijing', coords: [116.4, 39.9], r: 6 },
  { name: 'Seoul', coords: [127.0, 37.6], r: 6 },
  { name: 'Tokyo', coords: [139.7, 35.7], r: 6 },
  { name: 'Sydney', coords: [151.2, -33.9], r: 6 },
  { name: 'Melbourne', coords: [144.9, -37.8], r: 5 },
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
          viewBox="0 0 780 380"
          className="h-52 w-full sm:h-64"
          role="img"
          aria-label="Global audience map color-coded from low to high traffic"
        >
          <g className="stroke-background" strokeWidth="0.5">
            {countries.map((c) => (
              <path
                key={c.key}
                d={c.d}
                fill={c.fill ?? '#dbeafe'}
              />
            ))}
          </g>
          <g>
            {bubbles.map((b) => (
              <circle
                key={b.name}
                cx={b.x}
                cy={b.y}
                r={b.r}
                fill="#2563eb"
                fillOpacity={0.65}
                stroke="#ffffff"
                strokeWidth="0.8"
              />
            ))}
          </g>
        </svg>
        <div className="flex items-center justify-end gap-2 border-t bg-background/70 px-3 py-1.5 text-[11px] text-muted-foreground">
          <span>Low</span>
          <div className="h-2 w-24 rounded-full bg-gradient-to-r from-[#dbeafe] via-[#3b82f6] to-[#1e3a8a]" />
          <span>High</span>
        </div>
      </div>

      <div className="rounded-md border bg-muted/20 px-3 py-2.5">
        <p className="text-xs font-medium text-muted-foreground">Top 10 Countries / Regions</p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
          {TOP_COUNTRIES.map((country) => (
            <span
              key={country.name}
              className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2 py-0.5 text-muted-foreground"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: country.color }}
              />
              {country.name}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
