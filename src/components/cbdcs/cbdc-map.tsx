'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import L from 'leaflet';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet';
import type { CbdcProfile } from '@/types';
import { groupCbdcsForMap, type CbdcMapGroup } from '@/lib/cbdc-map-locations';

function fitMapToGroups(map: L.Map, groups: CbdcMapGroup[], selected: CbdcMapGroup | null) {
  map.invalidateSize({ pan: false, animate: false });
  if (selected) map.setView(selected.coordinates, 6, { animate: false });
  else if (groups.length) {
    map.fitBounds(
      groups.map((group) => group.coordinates),
      { padding: [32, 32], maxZoom: 4, animate: false },
    );
  }
}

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

  const selectedGroup = useMemo(
    () => groups.find((group) => group.key === selectedKey) ?? null,
    [groups, selectedKey],
  );

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-border/80 bg-muted/20">
      <div className="h-[460px] w-full sm:h-[560px]">
        <MapContainer
          center={[20, 0]}
          zoom={2}
          scrollWheelZoom={false}
          className="h-full w-full bg-muted/30"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            subdomains="abcd"
            maxZoom={19}
          />
          <MapViewport groups={groups} selected={selectedGroup} />
          {groups.map((group) => {
            const count = group.cbdcs.length;
            const radius = Math.min(18, Math.max(8, 6 + count * 2));
            const primary = group.cbdcs[0];

            return (
              <CircleMarker
                key={group.key}
                center={group.coordinates}
                radius={radius}
                pathOptions={{
                  color: '#2563eb',
                  fillColor: '#3b82f6',
                  fillOpacity: 0.8,
                  weight: 2,
                }}
                eventHandlers={{
                  click: () => setSelectedKey(group.key),
                }}
              >
                <Popup className="cbdc-map-popup">
                  <div className="min-w-[190px] max-w-[240px] text-xs">
                    <p className="font-semibold text-foreground text-sm border-b border-border/60 pb-1 mb-1.5">
                      {group.country}
                    </p>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {group.cbdcs.map((c) => (
                        <div key={c.id} className="text-xs">
                          <Link
                            href={`/${c.slug}`}
                            className="font-medium text-primary hover:underline block truncate"
                          >
                            {c.digitalCurrency}
                          </Link>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {c.status} · {c.type}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}
