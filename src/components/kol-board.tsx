'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { KolCard } from '@/components/kol-card';
import { ListingEmptyState, ListingToolbar } from '@/components/listing-toolbar';
import type { KolSummary } from '@/lib/kol';
import type { CompanyLogoMap } from '@/lib/job-logo-map';

const INITIAL_COUNT = 48;
const LOAD_MORE_COUNT = 30;

interface KolBoardProps {
  initialKols: KolSummary[];
  kolLogos?: CompanyLogoMap;
}

export function KolBoard({ initialKols, kolLogos = {} }: KolBoardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState('all');
  const [visibleCount, setVisibleCount] = useState(INITIAL_COUNT);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const typeOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const kol of initialKols) {
      for (const part of kol.kolType.split(',')) {
        const t = part.trim();
        if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value]) => ({ value, label: value }));
  }, [initialKols]);

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return initialKols.filter((kol) => {
      if (selectedType !== 'all') {
        const types = kol.kolType.split(',').map((t) => t.trim());
        if (!types.includes(selectedType)) return false;
      }
      if (!q) return true;
      return (
        kol.name.toLowerCase().includes(q) ||
        kol.shortDescription.toLowerCase().includes(q) ||
        kol.kolType.toLowerCase().includes(q) ||
        kol.location.toLowerCase().includes(q) ||
        kol.slug.toLowerCase().includes(q) ||
        kol.xHandle.toLowerCase().includes(q)
      );
    });
  }, [initialKols, searchQuery, selectedType]);

  const visibleKols = useMemo(() => {
    return filtered.slice(0, visibleCount);
  }, [filtered, visibleCount]);

  const hasMore = visibleCount < filtered.length;
  const hasActiveFilter = Boolean(searchQuery.trim() || selectedType !== 'all');

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMore) {
          setVisibleCount((prev) => Math.min(prev + LOAD_MORE_COUNT, filtered.length));
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, filtered.length]);

  return (
    <div>
      <ListingToolbar
        searchValue={searchQuery}
        onSearchChange={(value) => {
          setSearchQuery(value);
          setVisibleCount(INITIAL_COUNT);
        }}
        searchPlaceholder="Search KOLs"
        searchAriaLabel="Search KOLs"
        selects={[
          {
            value: selectedType,
            onChange: (value) => {
              setSelectedType(value);
              setVisibleCount(INITIAL_COUNT);
            },
            label: 'Focus area',
            placeholder: 'All areas',
            options: typeOptions,
          },
        ]}
        resultCount={hasActiveFilter ? filtered.length : null}
      />

      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0">
        {visibleKols.map((kol) => {
          const logo = kolLogos[kol.slug];
          return (
            <KolCard
              key={kol.slug}
              kol={kol}
              logoUrl={logo?.logo}
              faviconUrl={logo?.favicon}
              imageVariants={logo?.imageVariants}
            />
          );
        })}
      </div>

      {hasMore && (
        <div ref={sentinelRef} className="flex justify-center py-8" aria-hidden="true">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <div className="h-4 w-4 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
            Loading more KOLs...
          </div>
        </div>
      )}

      {filtered.length === 0 && (
        <ListingEmptyState
          title="No KOLs found"
          description="Try a different name, X handle, focus area, or location."
          onClear={
            hasActiveFilter
              ? () => {
                  setSearchQuery('');
                  setSelectedType('all');
                }
              : undefined
          }
          clearLabel="Clear filters"
        />
      )}
    </div>
  );
}