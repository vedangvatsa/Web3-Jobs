/** Shared copy for /dashboard — no implied real-time streaming. */

export function formatDashboardDatasetDate(updatedAt?: string): string {
  if (!updatedAt) return 'Unknown';
  try {
    const d = new Date(updatedAt);
    if (Number.isNaN(d.getTime())) return updatedAt.split('T')[0];
    return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  } catch {
    return updatedAt.split('T')[0];
  }
}

export const DASHBOARD_BADGE = {
  defillama: 'DefiLlama',
  visaSnapshot: 'Visa snapshot',
  rwaBenchmark: 'Benchmark',
  defillamaFeed: 'DefiLlama feed',
} as const;

export const DASHBOARD_FRESHNESS_NOTE =
  'Figures are imported when the on-chain dashboard sync runs and ship with the next site build. They are not streamed on each page load. Visa and RWA treasury tables are fixed snapshots inside the sync script until that script is updated.';