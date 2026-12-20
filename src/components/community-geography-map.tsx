'use client';

import { useMemo } from 'react';
// @ts-expect-error untyped d3-geo
import { geoNaturalEarth1, geoPath } from 'd3-geo';
// @ts-expect-error untyped topojson-client
import { feature } from 'topojson-client';
// @ts-expect-error untyped world-atlas json
import worldAtlas from 'world-atlas/countries-110m.json';

const REGIONS = [
  { name: 'Asia', pct: 50, coords: [100, 32] as [number, number], r: 18 },
  { name: 'North America', pct: 32, coords: [-100, 42] as [number, number], r: 14 },
  { name: 'Europe', pct: 8, coords: [15, 50] as [number, number], r: 9 },
  { name: 'Africa & Oceania', pct: 10, coords: [20, 5] as [number, number], r: 10 },
];

export function CommunityGeographyMap() {
  const { countries, projectedRegions } = useMemo(() => {
    const projection = geoNaturalEarth1().scale(148).translate([390, 200]);
    const pathGenerator = geoPath(projection);
    const geo = feature(
      worldAtlas as unknown as Parameters<typeof feature>[0],
      (worldAtlas as unknown as { objects: { countries: Parameters<typeof feature>[1] } }).objects.countries
    ) as unknown as { features: Array<{ id?: string; geometry: GeoJSON.Geometry; properties: Record<string, unknown> }> };

    const countryPaths = geo.features
      .filter((f) => f.id !== '010') // exclude Antarctica
      .map((f, i) => ({
        key: f.id ?? i,
        d: pathGenerator(f as unknown as GeoJSON.Feature) ?? '',
      }));

    const points = REGIONS.map((reg) => {
      const pos = projection(reg.coords) ?? [0, 0];
      return { ...reg, x: pos[0], y: pos[1] };
    });

    return { countries: countryPaths, projectedRegions: points };
  }, []);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-muted/25">
        <svg
          viewBox="0 0 780 380"
          className="h-52 w-full sm:h-64"
          role="img"
          aria-label="Global audience map by continent: Asia 50%, North America 32%, Europe 8%, Africa and Oceania 10%"
        >
          <g className="fill-muted-foreground/20 stroke-background" strokeWidth="0.5">
            {countries.map((c) => (
              <path key={c.key} d={c.d} />
            ))}
          </g>
          {projectedRegions.map((reg) => (
            <g key={reg.name} transform={`translate(${reg.x}, ${reg.y})`}>
              <circle r={reg.r + 6} className="fill-primary/15" />
              <circle r={reg.r * 0.45} className="fill-primary" />
              <text
                y={-(reg.r + 10)}
                textAnchor="middle"
                className="fill-foreground text-[11px] font-semibold"
              >
                {reg.name} ({reg.pct}%)
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {REGIONS.map((reg) => (
          <div key={reg.name} className="rounded-md border bg-background px-3 py-2">
            <p className="text-xs text-muted-foreground">{reg.name}</p>
            <p className="text-base font-bold">{reg.pct}%</p>
            {reg.name === 'Asia' && (
              <p className="mt-0.5 text-[11px] text-muted-foreground">SG 26% · CN/HK 18% · IN 6%</p>
            )}
          </div>
        ))}
      </div>

      <div className="rounded-md border bg-muted/20 px-3 py-2.5">
        <p className="text-xs font-medium text-muted-foreground">Top 10 Countries</p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
          {[
            '1. United States (31.6%)',
            '2. Singapore (26.2%)',
            '3. China (9.7%)',
            '4. Hong Kong (8.6%)',
            '5. India (5.7%)',
            '6. United Kingdom (1.6%)',
            '7. Ireland (1.5%)',
            '8. Nigeria (1.3%)',
            '9. Netherlands (1.2%)',
            '10. Australia (1.2%)',
          ].map((country) => (
            <span
              key={country}
              className="rounded-md border bg-background px-2 py-0.5 text-muted-foreground"
            >
              {country}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
