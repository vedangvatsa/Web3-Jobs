import type { DashboardMetrics } from '@/lib/dashboard';
import { DASHBOARD_FRESHNESS_NOTE, formatDashboardDatasetDate } from '@/lib/dashboard-labels';

export function DashboardSourceNote({ data }: { data: DashboardMetrics }) {
  const datasetAt = formatDashboardDatasetDate(data.updatedAt);

  return (
    <div className="rounded-lg border border-border/60 bg-muted/25 px-4 py-3 text-xs text-muted-foreground leading-relaxed">
      <p className="font-medium text-foreground text-sm mb-1">Data freshness</p>
      <p>
        Dataset as of <span className="font-mono text-foreground">{datasetAt}</span>. {DASHBOARD_FRESHNESS_NOTE}
      </p>
      {data.sources?.length ? (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 list-none p-0">
          {data.sources.map((s) => (
            <li key={s.url}>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground/80 underline-offset-2 hover:underline"
              >
                {s.name}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}