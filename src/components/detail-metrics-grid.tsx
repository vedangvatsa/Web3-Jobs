export type DetailMetric = { label: string; value: string; detail?: string };

export function DetailMetricsGrid({ metrics }: { metrics: DetailMetric[] }) {
  if (metrics.length === 0) return null;

  return (
    <dl className="grid grid-cols-3 gap-2 sm:gap-2.5 lg:grid-cols-[repeat(auto-fit,minmax(6.75rem,1fr))]">
      {metrics.map((m) => (
        <div
          key={m.label}
          className="min-w-0 rounded-md border border-border/70 bg-card px-2 py-2 sm:px-2.5 sm:py-2.5"
        >
          <dt className="text-[10px] font-medium leading-snug text-muted-foreground sm:text-[11px]">{m.label}</dt>
          <dd className="mt-0.5 text-sm font-semibold tabular-nums leading-tight text-foreground sm:text-base">
            {m.value}
          </dd>
          {m.detail ? (
            <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">{m.detail}</p>
          ) : null}
        </div>
      ))}
    </dl>
  );
}