'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import L from 'leaflet';
import { CircleMarker, MapContainer, Popup, useMap } from 'react-leaflet';
import type { CbdcProfile } from '@/types';
import { groupCbdcsForMap, type CbdcMapGroup } from '@/lib/cbdc-map-locations';
import { VectorBasemap } from '@/components/nomads/vector-basemap';

const worldBounds = L.latLngBounds([[-85, -180], [85, 180]]);

function fitMapToGroups(map: L.Map, groups: CbdcMapGroup[], selected: CbdcMapGroup | null) {
  map.invalidateSize({ pan: false, animate: false });
  if (selected) {
    map.setView(selected.coordinates, 6, { animate: false });
  } else if (groups.length) {
    map.fitBounds(groups.map((group) => group.coordinates), {
      padding: [32, 32],
      maxZoom: 4,
      animate: false,
    });
  }
  map.panInsideBounds(worldBounds, { animate: false });
}

/** Leaflet keeps a #ddd backdrop visible until tiles fill the pane; remeasure after layout. */
function MapViewport({ groups, selected }: { groups: CbdcMapGroup[]; selected: CbdcMapGroup | null }) {
  const map = useMap();

  useEffect(() => {
    const run = () => fitMapToGroups(map, groups, selected);
    const frame = requestAnimationFrame(() => requestAnimationFrame(run));
    return () => cancelAnimationFrame(frame);
  }, [groups, map, selected]);

  useEffect(() => {
    const shell = map.getContainer().parentElement;
    if (!shell) return;
    let width = shell.clientWidth;
    let height = shell.clientHeight;
    const resize = () => {
      if (shell.clientWidth === width && shell.clientHeight === height) return;
      width = shell.clientWidth;
      height = shell.clientHeight;
      if (!width || !height) return;
      fitMapToGroups(map, groups, selected);
    };
    const observer = new ResizeObserver(() => resize());
    observer.observe(shell);
    resize();
    return () => observer.disconnect();
  }, [groups, map, selected]);

  return null;
}

export function CbdcMap({ cbdcs }: { cbdcs: CbdcProfile[] }) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const groups = useMemo(() => groupCbdcsForMap(cbdcs), [cbdcs]);
  const selected = groups.find((group) => group.key === selectedKey) || null;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="relative isolate z-0 h-[520px] overflow-hidden rounded-xl border [&_.leaflet-container]:!size-full [&_.leaflet-container]:bg-sky-100 [&_.leaflet-control-attribution]:hidden">
        <MapContainer
          center={[20, 0]}
          zoom={2}
          minZoom={2}
          className="!size-full"
          scrollWheelZoom
          zoomAnimation={false}
          fadeAnimation={false}
          worldCopyJump={false}
          maxBounds={worldBounds}
          maxBoundsViscosity={1}
        >
          <VectorBasemap />
          <MapViewport groups={groups} selected={selected} />
          {groups.map((group) => (
            <CircleMarker
              key={group.key}
              center={group.coordinates}
              radius={Math.min(18, Math.max(7, 5 + Math.log2(group.cbdcs.length + 1) * 3))}
              pathOptions={{
                color: selected?.key === group.key ? '#c2410c' : '#0284c7',
                fillColor: selected?.key === group.key ? '#ea580c' : '#0284c7',
                fillOpacity: 0.75,
              }}
              eventHandlers={{ click: () => setSelectedKey(group.key) }}
            >
              <Popup>
                <div className="min-w-48 space-y-2">
                  <strong className="text-sm font-semibold text-foreground">{group.country}</strong>
                  <p className="text-xs text-muted-foreground">
                    {group.cbdcs.length} project{group.cbdcs.length === 1 ? '' : 's'}
                  </p>
                  <div className="max-h-44 space-y-1 overflow-y-auto">
                    {group.cbdcs.map((c) => (
                      <Link
                        key={c.id}
                        href={`/${c.slug}`}
                        className="block text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline"
                        title={c.country}
                      >
                        <span className="block truncate">
                          {c.digitalCurrency} ({c.status})
                        </span>
                        {c.country.includes(',') ? (
                          <span className="block truncate text-[10px] font-normal text-muted-foreground">
                            with {c.country}
                          </span>
                        ) : null}
                      </Link>
                    ))}
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
        <a
          href="https://carto.com/attributions"
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-1 right-1 z-10 rounded bg-background/85 px-1.5 py-0.5 text-[10px] text-muted-foreground shadow-xs"
        >
          © CARTO · OpenStreetMap
        </a>
      </div>

      <aside className="h-[520px] rounded-xl border bg-card p-3 flex flex-col">
        {selected ? (
          <div className="space-y-3 flex flex-col h-full">
            <button
              onClick={() => setSelectedKey(null)}
              className="text-xs font-medium text-primary hover:underline text-left cursor-pointer"
            >
              ← All countries
            </button>
            <div>
              <h2 className="font-semibold text-foreground text-sm">{selected.country}</h2>
              <p className="text-xs text-muted-foreground">
                {selected.cbdcs.length} CBDC project{selected.cbdcs.length === 1 ? '' : 's'}
              </p>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto pr-1">
              {selected.cbdcs.map((c) => (
                <Link
                  key={c.id}
                  href={`/${c.slug}`}
                  className="block rounded-md border p-2 text-xs hover:bg-muted transition-colors space-y-1"
                >
                  <span className="font-medium text-foreground block truncate">
                    {c.digitalCurrency}
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground truncate">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">{c.status}</span>
                    <span>·</span>
                    <span>{c.type}</span>
                  </div>
                  {c.country.includes(',') ? (
                    <p className="text-[10px] text-muted-foreground line-clamp-2">Joint: {c.country}</p>
                  ) : null}
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3 flex flex-col h-full">
            <div>
              <h2 className="font-semibold text-foreground text-sm">CBDC Countries</h2>
              <p className="text-xs text-muted-foreground">
                {groups.length} jurisdictions tracked on map
              </p>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto pr-1">
              {groups.map((group) => (
                <button
                  key={group.key}
                  onClick={() => setSelectedKey(group.key)}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted transition-colors cursor-pointer"
                >
                  <span className="truncate text-foreground font-medium">{group.country}</span>
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground tabular-nums">
                    {group.cbdcs.length}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
