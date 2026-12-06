'use client';

import * as React from 'react';
import type { CbdcProfile } from '@/types';
import { CbdcCard } from './cbdc-card';
import { ListingEmptyState, ListingToolbar } from '@/components/listing-toolbar';
import { LayoutGrid, Map as MapIcon } from 'lucide-react';
import dynamic from 'next/dynamic';

const CbdcMap = dynamic(
  () => import('@/components/cbdcs/cbdc-map').then((module) => module.CbdcMap),
  { ssr: false }
);

class CbdcMapErrorBoundary extends React.Component<
  { children: React.ReactNode; onBackToGrid: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('CBDC map render failed:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl border border-dashed p-8 text-center space-y-3">
          <p className="text-sm text-muted-foreground">
            The map could not load. Use grid view or reload the page to try again.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onBackToGrid();
            }}
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground cursor-pointer"
          >
            Back to grid view
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

const PAGE_SIZE = 36;

export function CbdcsBoard({
  initialCbdcs,
  statusOptions,
}: {
  initialCbdcs: CbdcProfile[];
  statusOptions: string[];
  typeOptions?: string[];
  techOptions?: string[];
}) {
  const [inputValue, setInputValue] = React.useState('');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedStatus, setSelectedStatus] = React.useState('All');
  const [viewMode, setViewMode] = React.useState<'grid' | 'map'>('grid');
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE);
  const sentinelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(inputValue.trim().toLowerCase());
      setVisibleCount(PAGE_SIZE);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [inputValue]);

  const filteredCbdcs = React.useMemo(() => {
    return initialCbdcs.filter((c) => {
      if (selectedStatus !== 'All' && c.status.toLowerCase() !== selectedStatus.toLowerCase()) {
        return false;
      }

      if (!searchQuery) {
        return true;
      }

      const countryMatch = c.country.toLowerCase().includes(searchQuery);
      const nameMatch = c.digitalCurrency.toLowerCase().includes(searchQuery);
      const bankMatch = c.centralBank.toLowerCase().includes(searchQuery);
      const goalsMatch = (c.goals ?? '').toLowerCase().includes(searchQuery);
      return countryMatch || nameMatch || bankMatch || goalsMatch;
    });
  }, [initialCbdcs, searchQuery, selectedStatus]);

  const visibleCbdcs = filteredCbdcs.slice(0, visibleCount);
  const hasMore = visibleCount < filteredCbdcs.length;

  React.useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || viewMode === 'map') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredCbdcs.length));
        }
      },
      { rootMargin: '600px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, filteredCbdcs.length, viewMode]);

  const isFiltered = Boolean(searchQuery) || selectedStatus !== 'All';

  const selects = [
    {
      value: selectedStatus === 'All' ? '' : selectedStatus,
      onChange: (val: string) => {
        setSelectedStatus(val || 'All');
        setVisibleCount(PAGE_SIZE);
      },
      label: 'Stage',
      placeholder: 'Stage',
      options: statusOptions
        .filter((s) => s !== 'All')
        .map((s) => ({ value: s, label: s })),
    },
  ];

  return (
    <div className="space-y-6">
      <ListingToolbar
        searchValue={inputValue}
        onSearchChange={setInputValue}
        searchPlaceholder="Search country, currency, or central bank"
        searchAriaLabel="Search CBDCs"
        selects={selects}
        trailing={
          <div className="flex items-center gap-0.5 p-1 bg-muted/60 border border-border/60 rounded-md shrink-0 h-10">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              title="Grid View"
              aria-label="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('map')}
              className={`p-1.5 rounded transition-colors cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              title="Map View"
              aria-label="Map View"
            >
              <MapIcon className="w-4 h-4" />
            </button>
          </div>
        }
      />

      {viewMode === 'map' ? (
        <CbdcMapErrorBoundary onBackToGrid={() => setViewMode('grid')}>
          <CbdcMap cbdcs={filteredCbdcs} />
        </CbdcMapErrorBoundary>
      ) : visibleCbdcs.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCbdcs.map((cbdc) => (
            <CbdcCard key={cbdc.id} cbdc={cbdc} />
          ))}
        </div>
      ) : (
        <ListingEmptyState
          title="No CBDC projects found"
          description={
            isFiltered
              ? 'Try clearing your search query or changing filters to see more results.'
              : 'There are currently no central bank digital currencies matching this view.'
          }
          onClear={
            isFiltered
              ? () => {
                  setInputValue('');
                  setSearchQuery('');
                  setSelectedStatus('All');
                  setVisibleCount(PAGE_SIZE);
                }
              : undefined
          }
        />
      )}

      {viewMode === 'grid' && hasMore && (
        <div ref={sentinelRef} className="py-6 text-center text-sm text-muted-foreground">
          Loading more central bank digital currencies...
        </div>
      )}
    </div>
  );
}
