'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { InvestorCard } from '@/components/investor-card';
import { ListingEmptyState, ListingToolbar } from '@/components/listing-toolbar';
import type { InvestorSummary } from '@/lib/investors';
import type { CompanyLogoMap } from '@/lib/job-logo-map';

const INITIAL_COUNT = 48;
const LOAD_MORE_COUNT = 30;

interface InvestorsBoardProps {
  initialInvestors: InvestorSummary[];
  investorLogos?: CompanyLogoMap;
}

export function InvestorsBoard({ initialInvestors, investorLogos = {} }: InvestorsBoardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState('all');
  const [visibleCount, setVisibleCount] = useState(INITIAL_COUNT);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const typeOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const inv of initialInvestors) {
      const t = inv.investorType?.trim();
      if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value]) => ({ value, label: value }));
  }, [initialInvestors]);

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return initialInvestors.filter((inv) => {
      if (selectedType !== 'all' && inv.investorType !== selectedType) return false;
      if (!q) return true;
      return (
        inv.name.toLowerCase().includes(q) ||
        inv.shortDescription.toLowerCase().includes(q) ||
        inv.investorType.toLowerCase().includes(q) ||
        inv.location.toLowerCase().includes(q) ||
        inv.slug.toLowerCase().includes(q)
      );
    });
  }, [initialInvestors, searchQuery, selectedType]);

  const visibleInvestors = useMemo(() => {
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
        searchPlaceholder="Search investors"
        searchAriaLabel="Search investors"
        selects={[
          {
            value: selectedType,
            onChange: (value) => {
              setSelectedType(value);
              setVisibleCount(INITIAL_COUNT);
            },
            label: 'Investor type',
            placeholder: 'All types',
            options: typeOptions,
          },
        ]}
        resultCount={hasActiveFilter ? filtered.length : null}
      />

      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0">
        {visibleInvestors.map((investor) => {
          const logo = investorLogos[investor.slug];
          return (
            <InvestorCard
              key={investor.slug}
              investor={investor}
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
            Loading more investors...
          </div>
        </div>
      )}

      {filtered.length === 0 && (
        <ListingEmptyState
          title="No investors found"
          description="Try a different investor name, type, or location."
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
