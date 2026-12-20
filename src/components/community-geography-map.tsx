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

export function CommunityGeographyMap() {
  const countries = useMemo(() => {
    const projection = geoNaturalEarth1().scale(148).translate([390, 200]);
    const pathGenerator = geoPath(projection);
    const geo = feature(
      worldAtlas as unknown as Parameters<typeof feature>[0],
      (worldAtlas as unknown as { objects: { countries: Parameters<typeof feature>[1] } }).objects.countries
    ) as unknown as { features: Array<{ id?: string; geometry: GeoJSON.Geometry; properties: Record<string, unknown> }> };

    return geo.features
      .filter((f) => f.id !== '010')
      .map((f, i) => {
        const id = String(f.id ?? i).padStart(3, '0');
        return {
          key: id + '-' + i,
          d: pathGenerator(f as unknown as GeoJSON.Feature) ?? '',
          fill: COUNTRY_COLORS[id],
        };
      });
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
                fill={c.fill ?? 'currentColor'}
                className={c.fill ? undefined : 'text-muted-foreground/20'}
              />
            ))}
          </g>
        </svg>
        <div className="flex items-center justify-end gap-2 border-t bg-background/70 px-3 py-1.5 text-[11px] text-muted-foreground">
          <span>Low</span>
          <div className="h-2 w-24 rounded-full bg-gradient-to-r from-[#93c5fd] via-[#3b82f6] to-[#1e3a8a]" />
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
