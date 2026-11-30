'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import type { DashboardMetrics } from '@/lib/dashboard';
import { formatDashboardDatasetDate } from '@/lib/dashboard-labels';
import { DashboardSourceNote } from '@/components/dashboard/dashboard-source-note';
import { ExternalLink } from 'lucide-react';

interface DashboardClientProps {
  data: DashboardMetrics;
}

function protocolShareLabel(
  protocols: NonNullable<DashboardMetrics['agenticPayments']>['protocolBreakdown']
): { primary: (typeof protocols)[0]; secondary?: (typeof protocols)[0] } | null {
  if (!protocols?.length) return null;
  const sorted = [...protocols].sort((a, b) => b.share - a.share);
  return { primary: sorted[0], secondary: sorted[1] };
}

export function DashboardClient({ data }: DashboardClientProps) {
  const agenticProtocols = data.agenticPayments
    ? protocolShareLabel(data.agenticPayments.protocolBreakdown)
    : null;
  const formattedDate = formatDashboardDatasetDate(data.updatedAt);

  return (
    <div className="space-y-10">
      <DashboardSourceNote data={data} />
      {/* SECTION 1: MACRO & ON-CHAIN OVERVIEW */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-border/60 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              Macro On-Chain Overview
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Aggregate global stablecoin velocity, real-world assets, agentic micropayments & DeFi liquidity
            </p>
          </div>
          <span className="text-[11px] text-muted-foreground font-mono" title="When dashboard-metrics.json was last written by sync">
            Dataset {formattedDate}
          </span>
        </div>

        {/* 6-Metric Macro KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Card className="border-border/70 bg-card shadow-none">
            <CardContent className="p-3.5">
              <div className="text-[11px] text-muted-foreground mb-1">Stablecoins</div>
              <div className="text-xl font-bold text-foreground tracking-tight">
                {data.overview.totalStablecoinMarketCap.replace(' Billion', 'B')}
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">
                Circulating per DefiLlama at sync
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card shadow-none">
            <CardContent className="p-3.5">
              <div className="text-[11px] text-muted-foreground mb-1">Agentic Volume</div>
              <div className="text-xl font-bold text-foreground tracking-tight">
                {data.agenticPayments?.totalVolume ?? '—'}
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">
                {data.agenticPayments?.totalTransactions
                  ? `${data.agenticPayments.totalTransactions} txns in snapshot`
                  : 'Visa agentic snapshot'}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card shadow-none">
            <CardContent className="p-3.5">
              <div className="text-[11px] text-muted-foreground mb-1">Lending Borrows</div>
              <div className="text-xl font-bold text-foreground tracking-tight">
                {data.stablecoinLending?.totalBorrowed ?? '—'}
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">
                {data.stablecoinLending?.outstandingLoans
                  ? `${data.stablecoinLending.outstandingLoans} outstanding`
                  : 'Visa lending snapshot'}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card shadow-none">
            <CardContent className="p-3.5">
              <div className="text-[11px] text-muted-foreground mb-1">RWA Treasuries</div>
              <div className="text-xl font-bold text-foreground tracking-tight">
                {data.overview.tokenizedTreasuriesMarketCap.replace(' Billion', 'B')}
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">
                Fixed benchmark in sync script
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card shadow-none">
            <CardContent className="p-3.5">
              <div className="text-[11px] text-muted-foreground mb-1">24h DEX Volume</div>
              <div className="text-xl font-bold text-foreground tracking-tight">
                {data.overview.dex24hVolume}
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">
                24h window at last sync
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card shadow-none">
            <CardContent className="p-3.5">
              <div className="text-[11px] text-muted-foreground mb-1">Total DeFi TVL</div>
              <div className="text-xl font-bold text-foreground tracking-tight">
                {data.overview.totalDeFiTvl}
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">
                Chain TVL at last sync
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Stablecoins & Settlement Chains Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Stablecoins Card */}
          <Card className="border-border/70 bg-card shadow-none">
            <CardHeader className="p-4 pb-2 border-b border-border/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-sm font-semibold">Stablecoin Market Share</CardTitle>
                  <a
                    href="https://defillama.com/stablecoins"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-1.5 py-0.5 rounded transition-colors"
                  >
                    DefiLlama <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <span className="text-xs text-muted-foreground font-mono">
                  Total: {data.overview.totalStablecoinMarketCap}
                </span>
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-3 space-y-3.5">
              {/* Visual Segmented Share Bar */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1.5">
                  <span>Market Dominance Breakdown</span>
                  <span>Proportional %</span>
                </div>
                <div className="h-3.5 w-full rounded-md overflow-hidden flex bg-muted/40 shadow-inner">
                  {data.topStablecoins.map((coin) => (
                    <div
                      key={coin.symbol}
                      style={{
                        width: `${Math.max(coin.share, 1.2)}%`,
                        backgroundColor: coin.color || '#10b981',
                      }}
                      title={`${coin.name} (${coin.symbol}): ${coin.share}% (${coin.amount})`}
                      className="h-full border-r border-background/20 last:border-none transition-all hover:opacity-85 cursor-pointer"
                    />
                  ))}
                </div>
              </div>

              {/* Individual Progress Bars for Top Stablecoins */}
              <div className="space-y-2 pt-1">
                {data.topStablecoins.map((coin) => (
                  <div key={coin.symbol} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: coin.color || '#10b981' }}
                        />
                        <span className="font-semibold text-foreground">{coin.symbol}</span>
                        <span className="text-muted-foreground text-[11px] truncate hidden sm:inline">
                          {coin.name} · {coin.chains} chains
                        </span>
                      </div>
                      <div className="text-right shrink-0 font-mono">
                        <span className="font-semibold text-foreground">{coin.amount}</span>
                        <span className="text-muted-foreground text-[11px] ml-2 font-sans font-bold">
                          {coin.share}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full bg-muted/50 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(coin.share, 1.5)}%`,
                          backgroundColor: coin.color || '#10b981',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Settlement Chains Card */}
          <Card className="border-border/70 bg-card shadow-none">
            <CardHeader className="p-4 pb-2 border-b border-border/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-sm font-semibold">Top Settlement Blockchains</CardTitle>
                  <a
                    href="https://defillama.com/chains"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-1.5 py-0.5 rounded transition-colors"
                  >
                    DefiLlama <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <span className="text-xs text-muted-foreground">Stablecoin Velocity</span>
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-3 space-y-3.5">
              {/* Visual Segmented Share Bar */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1.5">
                  <span>Chain Settlement Share</span>
                  <span>Proportional %</span>
                </div>
                <div className="h-3.5 w-full rounded-md overflow-hidden flex bg-muted/40 shadow-inner">
                  {data.topSettlementChains.map((chain) => (
                    <div
                      key={chain.name}
                      style={{
                        width: `${Math.max(chain.share, 1.2)}%`,
                        backgroundColor: chain.color || '#6366f1',
                      }}
                      title={`${chain.name}: ${chain.share}% (${chain.amount})`}
                      className="h-full border-r border-background/20 last:border-none transition-all hover:opacity-85 cursor-pointer"
                    />
                  ))}
                </div>
              </div>

              {/* Individual Progress Bars for Settlement Chains */}
              <div className="space-y-2 pt-1">
                {data.topSettlementChains.map((chain) => (
                  <div key={chain.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: chain.color || '#6366f1' }}
                        />
                        <span className="font-semibold text-foreground truncate">{chain.name}</span>
                      </div>
                      <div className="text-right shrink-0 font-mono">
                        <span className="font-semibold text-foreground">{chain.amount}</span>
                        <span className="text-muted-foreground text-[11px] ml-2 font-sans font-bold">
                          {chain.share}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full bg-muted/50 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(chain.share, 1.5)}%`,
                          backgroundColor: chain.color || '#6366f1',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tokenized Treasuries (RWA) Table */}
        <Card className="border-border/70 bg-card shadow-none">
          <CardHeader className="p-4 pb-2 border-b border-border/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CardTitle className="text-sm font-semibold">
                  Tokenized US Treasuries & Yield (RWA.xyz)
                </CardTitle>
                <a
                  href="https://app.rwa.xyz/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-1.5 py-0.5 rounded transition-colors"
                >
                  RWA.xyz <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border/40 text-muted-foreground text-[10px] uppercase tracking-wider font-semibold">
                    <th className="py-2">Asset</th>
                    <th className="py-2">Manager / Issuer</th>
                    <th className="py-2 text-right">AUM / TVL</th>
                    <th className="py-2 text-right">APY</th>
                    <th className="py-2 text-right">Market Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/20 font-medium">
                  {data.tokenizedTreasuries.map((rwa) => (
                    <tr key={`${rwa.name}-${rwa.symbol}`} className="hover:bg-muted/30 transition-colors">
                      <td className="py-2.5 text-foreground font-semibold">
                        <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-bold text-primary mr-2">
                          {rwa.symbol}
                        </span>
                        {rwa.name}
                      </td>
                      <td className="py-2.5 text-muted-foreground text-[11px]">{rwa.issuer}</td>
                      <td className="py-2.5 text-right text-foreground font-semibold font-mono">{rwa.tvl}</td>
                      <td className="py-2.5 text-right text-emerald-600 dark:text-emerald-400 font-semibold font-mono">
                        {rwa.yieldApy ?? '—'}
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <span className="text-muted-foreground font-mono">{rwa.share}%</span>
                          <div className="w-12 h-1.5 bg-muted/60 rounded-full overflow-hidden hidden sm:block">
                            <div
                              className="h-full bg-amber-500 rounded-full"
                              style={{ width: `${Math.min(rwa.share * 2, 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* SECTION 2: AGENTIC PAYMENTS & AUTONOMOUS AGENTS */}
      {data.agenticPayments && (
        <section className="space-y-4 pt-4 border-t border-border/50">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-border/60 pb-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                Agentic Payments & Autonomous Workloads
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Visa Onchain Analytics snapshot in the dashboard sync. Machine-to-machine payment rails and HTTP 402 API monetization.
              </p>
            </div>
            <a
              href="https://visaonchainanalytics.com/agentic-payments"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Visa Onchain Analytics <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Agentic KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Total Volume</div>
                <div className="text-xl font-bold text-foreground font-mono leading-tight">{data.agenticPayments.totalVolume}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Autonomous payments</div>
              </CardContent>
            </Card>
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Organic Volume</div>
                <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-mono leading-tight">{data.agenticPayments.organicVolume}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Filtered utility volume</div>
              </CardContent>
            </Card>
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Median Txn Size</div>
                <div className="text-xl font-bold text-foreground font-mono leading-tight">{data.agenticPayments.medianTxnSize}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Micropayment baseline</div>
              </CardContent>
            </Card>
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Total Transactions</div>
                <div className="text-xl font-bold text-foreground font-mono leading-tight">{data.agenticPayments.totalTransactions}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Machine txns recorded</div>
              </CardContent>
            </Card>
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Buyer Wallets</div>
                <div className="text-xl font-bold text-foreground font-mono leading-tight">{data.agenticPayments.buyerWallets}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Autonomous agents</div>
              </CardContent>
            </Card>
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Merchant Wallets</div>
                <div className="text-xl font-bold text-foreground font-mono leading-tight">{data.agenticPayments.merchantWallets}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Service & API providers</div>
              </CardContent>
            </Card>
          </div>

          {/* Visual Protocol Comparison & Service Categories */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Protocol Market Share Card */}
            <Card className="border-border/70 bg-card shadow-none">
              <CardHeader className="p-4 pb-2 border-b border-border/50">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">Protocol Market Share (x402 vs MPP)</CardTitle>
                  <a
                    href="https://visaonchainanalytics.com/agentic-payments"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-1.5 py-0.5 rounded transition-colors"
                  >
                    Visa Agentic <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-3 space-y-4">
                {/* Visual Comparison Bar */}
                {agenticProtocols ? (
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1.5">
                      <span>Agent Protocol Share</span>
                      <span>
                        {agenticProtocols.primary.protocol} ({agenticProtocols.primary.share}%)
                        {agenticProtocols.secondary
                          ? ` vs ${agenticProtocols.secondary.protocol} (${agenticProtocols.secondary.share}%)`
                          : ''}
                      </span>
                    </div>
                    <div className="h-3.5 w-full rounded-md overflow-hidden flex bg-muted/40 shadow-inner">
                      <div
                        style={{
                          width: `${Math.max(agenticProtocols.primary.share, 1)}%`,
                          backgroundColor: agenticProtocols.primary.color || '#3b82f6',
                        }}
                        title={`${agenticProtocols.primary.protocol}: ${agenticProtocols.primary.share}% (${agenticProtocols.primary.totalVolume})`}
                        className="h-full border-r border-background/20"
                      />
                      {agenticProtocols.secondary ? (
                        <div
                          style={{
                            width: `${Math.max(agenticProtocols.secondary.share, 1)}%`,
                            backgroundColor: agenticProtocols.secondary.color || '#10b981',
                          }}
                          title={`${agenticProtocols.secondary.protocol}: ${agenticProtocols.secondary.share}% (${agenticProtocols.secondary.totalVolume})`}
                          className="h-full"
                        />
                      ) : null}
                    </div>
                  </div>
                ) : null}

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border/40 text-muted-foreground text-[10px] uppercase tracking-wider font-semibold">
                        <th className="py-2">Protocol</th>
                        <th className="py-2 text-right">Volume</th>
                        <th className="py-2 text-right">Transactions</th>
                        <th className="py-2 text-right">Median Txn</th>
                        <th className="py-2 text-right">Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/20 font-medium">
                      {data.agenticPayments.protocolBreakdown.map((p) => (
                        <tr key={p.protocol} className="hover:bg-muted/30 transition-colors">
                          <td className="py-2.5 text-foreground font-semibold">
                            <span className="w-2.5 h-2.5 rounded-full inline-block mr-2" style={{ backgroundColor: p.color || '#3b82f6' }} />
                            {p.protocol}
                          </td>
                          <td className="py-2.5 text-right font-semibold text-foreground font-mono">{p.totalVolume}</td>
                          <td className="py-2.5 text-right text-muted-foreground font-mono">{p.transactions}</td>
                          <td className="py-2.5 text-right text-emerald-600 dark:text-emerald-400 font-semibold font-mono">{p.medianTxn}</td>
                          <td className="py-2.5 text-right text-foreground font-bold font-mono">{p.share}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="text-[11px] text-muted-foreground pt-3 border-t border-border/40 leading-relaxed">
                  <strong>x402 Protocol</strong> powers HTTP 402 payment required primitives for direct API requests, while <strong>MPP (Machine Payments)</strong> handles streaming state channels for sustained inference workloads.
                </p>
              </CardContent>
            </Card>

            {/* Service Categories Breakdown */}
            <Card className="border-border/70 bg-card shadow-none">
              <CardHeader className="p-4 pb-2 border-b border-border/50">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">Agent Consumption by Service Category</CardTitle>
                  <a
                    href="https://visaonchainanalytics.com/agentic-payments"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-1.5 py-0.5 rounded transition-colors"
                  >
                    Visa Labeled <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-3 space-y-4">
                {/* Stacked Proportional Bar */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1.5">
                    <span>Autonomous Resource Utilization</span>
                    <span>Percentage Breakdown</span>
                  </div>
                  <div className="h-3.5 w-full rounded-md overflow-hidden flex bg-muted/40 shadow-inner">
                    {data.agenticPayments.serviceCategories.map((cat) => (
                      <div
                        key={cat.name}
                        style={{
                          width: `${Math.max(cat.share, 1.5)}%`,
                          backgroundColor: cat.color || '#3b82f6',
                        }}
                        title={`${cat.name}: ${cat.share}%`}
                        className="h-full border-r border-background/20 last:border-none transition-all hover:opacity-85"
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {data.agenticPayments.serviceCategories.map((cat) => (
                    <div key={cat.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <div className="flex items-center gap-2 min-w-0 pr-2">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.color || '#3b82f6' }} />
                          <span className="font-semibold text-foreground truncate">{cat.name}</span>
                        </div>
                        <span className="font-bold text-foreground font-mono">{cat.share}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-muted/50 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(cat.share, 2)}%`,
                            backgroundColor: cat.color || '#3b82f6',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      {/* SECTION 3: STABLECOIN LENDING & DEBT MARKETS */}
      {data.stablecoinLending && (
        <section className="space-y-4 pt-4 border-t border-border/50">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-border/60 pb-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                Stablecoin Lending & Institutional Debt
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Empirical loan volume, repayments, outstanding debt & protocol market share across major money markets
              </p>
            </div>
            <a
              href="https://visaonchainanalytics.com/lending"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Visa Lending <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Lending KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Total Borrowed</div>
                <div className="text-xl font-bold text-foreground font-mono leading-tight">{data.stablecoinLending.totalBorrowed}</div>
                <div className="text-[10px] text-muted-foreground mt-1">All-time loan volume</div>
              </CardContent>
            </Card>
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Total Repaid</div>
                <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-mono leading-tight">{data.stablecoinLending.totalRepaid}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Healthy repayment cycle</div>
              </CardContent>
            </Card>
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Outstanding Loans</div>
                <div className="text-xl font-bold text-primary font-mono leading-tight">{data.stablecoinLending.outstandingLoans}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Active borrowed debt</div>
              </CardContent>
            </Card>
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Total Borrows Count</div>
                <div className="text-xl font-bold text-foreground font-mono leading-tight">{data.stablecoinLending.totalBorrowsCount}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Individual loan contracts</div>
              </CardContent>
            </Card>
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Avg Daily Loan Size</div>
                <div className="text-xl font-bold text-foreground font-mono leading-tight">{data.stablecoinLending.avgDailyLoanSize}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Mean loan denomination</div>
              </CardContent>
            </Card>
          </div>

          {/* Protocol Share & Borrowed Coins Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Top Protocols Card */}
            <Card className="border-border/70 bg-card shadow-none">
              <CardHeader className="p-4 pb-2 border-b border-border/50">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">Top Lending Protocols by Loan Volume</CardTitle>
                  <a
                    href="https://visaonchainanalytics.com/lending"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-1.5 py-0.5 rounded transition-colors"
                  >
                    Visa Lending <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-3 space-y-4">
                {/* Visual Lending Market Share Bar */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1.5">
                    <span>Lending Protocol Dominance</span>
                    <span>Loan Volume Share</span>
                  </div>
                  <div className="h-3.5 w-full rounded-md overflow-hidden flex bg-muted/40 shadow-inner">
                    {data.stablecoinLending.topProtocols.map((proto) => (
                      <div
                        key={proto.name}
                        style={{
                          width: `${Math.max(proto.share, 1.5)}%`,
                          backgroundColor: proto.color || '#8b5cf6',
                        }}
                        title={`${proto.name}: ${proto.share}% (${proto.volume})`}
                        className="h-full border-r border-background/20 last:border-none transition-all hover:opacity-85"
                      />
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border/40 text-muted-foreground text-[10px] uppercase tracking-wider font-semibold">
                        <th className="py-2">Protocol</th>
                        <th className="py-2">Chains Supported</th>
                        <th className="py-2 text-right">Loan Volume</th>
                        <th className="py-2 text-right">Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/20 font-medium">
                      {data.stablecoinLending.topProtocols.map((proto) => (
                        <tr key={proto.name} className="hover:bg-muted/30 transition-colors">
                          <td className="py-2.5 text-foreground font-semibold">
                            <span className="w-2.5 h-2.5 rounded-full inline-block mr-2" style={{ backgroundColor: proto.color || '#8b5cf6' }} />
                            {proto.name}
                          </td>
                          <td className="py-2.5 text-muted-foreground text-[11px]">{proto.chains}</td>
                          <td className="py-2.5 text-right text-foreground font-semibold font-mono">{proto.volume}</td>
                          <td className="py-2.5 text-right font-bold text-foreground font-mono">{proto.share}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Top Stablecoins Borrowed Card */}
            <Card className="border-border/70 bg-card shadow-none">
              <CardHeader className="p-4 pb-2 border-b border-border/50">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">Most Borrowed Stablecoins</CardTitle>
                  <a
                    href="https://visaonchainanalytics.com/lending"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-1.5 py-0.5 rounded transition-colors"
                  >
                    Visa Lending <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-3 space-y-4">
                {/* Visual Segmented Bar */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1.5">
                    <span>Borrow Asset Allocation</span>
                    <span>Percentage Share</span>
                  </div>
                  <div className="h-3.5 w-full rounded-md overflow-hidden flex bg-muted/40 shadow-inner">
                    {data.stablecoinLending.topStablecoinsBorrowed.map((coin) => (
                      <div
                        key={coin.symbol}
                        style={{
                          width: `${Math.max(coin.share, 2)}%`,
                          backgroundColor: coin.color || '#2775ca',
                        }}
                        title={`${coin.symbol}: ${coin.share}% (${coin.volume})`}
                        className="h-full border-r border-background/20 last:border-none transition-all hover:opacity-85"
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {data.stablecoinLending.topStablecoinsBorrowed.map((coin) => (
                    <div key={coin.symbol} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: coin.color || '#2775ca' }} />
                          <span className="font-bold text-foreground">{coin.symbol}</span>
                        </div>
                        <div className="text-right font-mono">
                          <span className="font-semibold text-foreground mr-2">{coin.volume}</span>
                          <span className="text-muted-foreground font-bold">{coin.share}%</span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full bg-muted/50 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(coin.share, 2)}%`,
                            backgroundColor: coin.color || '#2775ca',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-[11px] text-muted-foreground pt-3 border-t border-border/40 leading-relaxed">
                  <strong>USDC</strong> dominates institutional lending collateral and leverage on Aave and Compound, while <strong>USDT</strong> dominates BSC and peer-to-peer liquidity markets.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      {/* SECTION 4: SIGNAL VS NOISE / TRANSACTIONS */}
      {data.transactionsSignal && (
        <section className="space-y-4 pt-4 border-t border-border/50">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-border/60 pb-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                Signal vs Noise: Organic Payment Activity
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Isolating true merchant and consumer payments from automated wash trading and flash arbitrage loops
              </p>
            </div>
            <a
              href="https://visaonchainanalytics.com/transactions"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Visa Transactions <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Transactions Comparison Header */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Gross Unadjusted Volume</div>
                <div className="text-xl font-bold text-muted-foreground font-mono leading-tight">{data.transactionsSignal.totalGrossVolume}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Includes bot & wash trading</div>
              </CardContent>
            </Card>
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Adjusted Organic Volume</div>
                <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-mono leading-tight">{data.transactionsSignal.adjustedVolume}</div>
                <div className="text-[10px] text-muted-foreground mt-1">True economic transfer</div>
              </CardContent>
            </Card>
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Retail Payments (&lt;$250)</div>
                <div className="text-xl font-bold text-foreground font-mono leading-tight">{data.transactionsSignal.retailAdjustedVolume}</div>
                <div className="text-[10px] text-muted-foreground mt-1">{data.transactionsSignal.retailAdjustedCount} retail txns</div>
              </CardContent>
            </Card>
            <Card className="border-border/70 bg-card shadow-none">
              <CardContent className="p-3.5">
                <div className="text-[11px] text-muted-foreground mb-1">Sub-$100 Transfer Share</div>
                <div className="text-xl font-bold text-foreground font-mono leading-tight">{data.transactionsSignal.sub100DollarTransferRatio}</div>
                <div className="text-[10px] text-muted-foreground mt-1">29.39B micropayments</div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Top Organic Pairs */}
            <Card className="border-border/70 bg-card shadow-none lg:col-span-2">
              <CardHeader className="p-4 pb-2 border-b border-border/50">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-semibold">Top Organic Settlement Pairs (Adjusted All-Time)</CardTitle>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Filtered by Visa address clustering heuristics</p>
                  </div>
                  <a
                    href="https://visaonchainanalytics.com/transactions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-1.5 py-0.5 rounded transition-colors"
                  >
                    Visa Transactions <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-3 space-y-4">
                {/* Visual Segmented Bar */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1.5">
                    <span>Organic Asset-Chain Pair Volume Share</span>
                    <span>Adjusted %</span>
                  </div>
                  <div className="h-3.5 w-full rounded-md overflow-hidden flex bg-muted/40 shadow-inner">
                    {data.transactionsSignal.topPairsAdjusted.map((pair) => (
                      <div
                        key={pair.pair}
                        style={{
                          width: `${Math.max(pair.share, 2)}%`,
                          backgroundColor: pair.color || '#3b82f6',
                        }}
                        title={`${pair.pair}: ${pair.share}% (${pair.volume})`}
                        className="h-full border-r border-background/20 last:border-none transition-all hover:opacity-85"
                      />
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border/40 text-muted-foreground text-[10px] uppercase tracking-wider font-semibold">
                        <th className="py-2">Asset & Blockchain Pair</th>
                        <th className="py-2 text-right">Adjusted Volume</th>
                        <th className="py-2 text-right">Transactions</th>
                        <th className="py-2 text-right">Market Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/20 font-medium">
                      {data.transactionsSignal.topPairsAdjusted.map((pair) => (
                        <tr key={pair.pair} className="hover:bg-muted/30 transition-colors">
                          <td className="py-2.5 text-foreground font-semibold">
                            <span className="w-2.5 h-2.5 rounded-full inline-block mr-2" style={{ backgroundColor: pair.color || '#3b82f6' }} />
                            {pair.pair}
                          </td>
                          <td className="py-2.5 text-right font-semibold text-foreground font-mono">{pair.volume}</td>
                          <td className="py-2.5 text-right text-muted-foreground font-mono">{pair.txns}</td>
                          <td className="py-2.5 text-right font-bold text-foreground font-mono">{pair.share}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Noise vs Signal Gauge Card */}
            <Card className="border-border/70 bg-card shadow-none flex flex-col justify-between">
              <div>
                <CardHeader className="p-4 pb-2 border-b border-border/50">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold">Visa Bot & Noise Filter</CardTitle>
                    <a
                      href="https://visaonchainanalytics.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-1.5 py-0.5 rounded transition-colors"
                    >
                      Visa <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-3 space-y-3">
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Filters programmatic MEV loops, flash-loans and exchange rebalancing to isolate genuine end-user payments.
                  </p>

                  {/* Noise vs Signal Gauge Bar */}
                  <div className="space-y-1.5 p-3 rounded-lg bg-muted/30 border border-border/40">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Bot Noise vs Organic Signal</span>
                      <span className="font-bold text-foreground">97.6% filtered</span>
                    </div>
                    <div className="h-2.5 w-full bg-emerald-500/20 rounded-full overflow-hidden flex">
                      <div className="h-full bg-muted-foreground/30" style={{ width: '97.6%' }} title="Automated & bot volume (97.6%)" />
                      <div className="h-full bg-emerald-500" style={{ width: '2.4%' }} title="Organic user settlement (2.4%)" />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-0.5">
                      <span className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50" />
                        Wash / Bot Loops (97.6%)
                      </span>
                      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Organic Signal (2.4%)
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between p-2 rounded bg-muted/20 border border-border/30">
                      <span className="text-muted-foreground">Adjusted 30d Volume:</span>
                      <span className="font-bold text-foreground font-mono">{data.overview.visaAdjustedVolume30d}</span>
                    </div>
                    <div className="flex items-center justify-between p-2 rounded bg-muted/20 border border-border/30">
                      <span className="text-muted-foreground">All-Time Organic Volume:</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                        {data.transactionsSignal?.adjustedVolume ??
                          data.overview.cumulativeAdjustedVolume ??
                          '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-2 rounded bg-muted/20 border border-border/30">
                      <span className="text-muted-foreground">Active Payment Wallets:</span>
                      <span className="font-bold text-foreground font-mono">{data.overview.activePaymentAddresses30d}</span>
                    </div>
                  </div>
                </CardContent>
              </div>

              <div className="p-4 pt-0">
                <div className="pt-3 border-t border-border/40 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Visa Onchain Analytics Heuristics</span>
                  <span className="text-muted-foreground font-mono text-[10px]">
                    Visa snapshot · {formattedDate}
                  </span>
                </div>
              </div>
            </Card>
          </div>
        </section>
      )}

      {/* SECTION 5: MARKETS, DEXS, FEES & SECURITY */}
      <section className="space-y-4 pt-4 border-t border-border/50">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-border/60 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              DEX Trading Volumes, Protocol Fees & Security
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              DEX volumes and protocol fees from DefiLlama at sync, plus recent exploits from the DefiLlama hacks feed
            </p>
          </div>
          <a
            href="https://defillama.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            DefiLlama Security & Markets <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* DEXs */}
          <Card className="border-border/70 bg-card shadow-none">
            <CardHeader className="p-4 pb-2 border-b border-border/50">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <CardTitle className="text-sm font-semibold">Top DEXs (24h Volume)</CardTitle>
                  <a
                    href="https://defillama.com/dexs"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-1.5 py-0.5 rounded transition-colors"
                  >
                    DefiLlama <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <span className="shrink-0 text-[11px] text-muted-foreground font-mono whitespace-nowrap tabular-nums">
                  24h · {data.overview.dex24hVolume}
                </span>
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-2">
              <div className="divide-y divide-border/20 text-xs font-medium">
                {data.topDexs?.map((dex) => (
                  <div key={dex.name} className="py-2.5 flex items-center justify-between hover:bg-muted/20 px-1 rounded transition-colors">
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-foreground truncate">{dex.name}</div>
                      <div className="text-[10px] text-muted-foreground truncate">{dex.chains.join(', ') || 'Multi-chain'}</div>
                    </div>
                    <div className="text-right shrink-0 font-mono">
                      <div className="font-semibold text-foreground">{dex.volume24h}</div>
                      {dex.change_1d !== undefined && dex.change_1d !== null && (
                        <div className={`text-[10px] font-medium tabular-nums ${dex.change_1d >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                          {dex.change_1d >= 0 ? '+' : ''}{dex.change_1d.toFixed(1)}%
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Fees */}
          <Card className="border-border/70 bg-card shadow-none">
            <CardHeader className="p-4 pb-2 border-b border-border/50">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <CardTitle className="text-sm font-semibold">Top Protocol Fees (24h)</CardTitle>
                  <a
                    href="https://defillama.com/fees"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-1.5 py-0.5 rounded transition-colors"
                  >
                    DefiLlama <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <span className="shrink-0 text-[11px] text-muted-foreground font-mono whitespace-nowrap tabular-nums">
                  24h · {data.overview.fees24h}
                </span>
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-2">
              <div className="divide-y divide-border/20 text-xs font-medium">
                {data.topFeeGenerators?.map((fee) => (
                  <div key={fee.name} className="py-2.5 flex items-center justify-between hover:bg-muted/20 px-1 rounded transition-colors">
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-foreground truncate">{fee.name}</div>
                      <div className="text-[10px] text-muted-foreground truncate">{fee.category}</div>
                    </div>
                    <div className="text-right shrink-0 font-mono">
                      <div className="font-semibold text-foreground">{fee.fee24h}</div>
                      {fee.change_1d !== undefined && fee.change_1d !== null && (
                        <div className={`text-[10px] font-medium tabular-nums ${fee.change_1d >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                          {fee.change_1d >= 0 ? '+' : ''}{fee.change_1d.toFixed(1)}%
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* DeFi Sectors */}
          <Card className="border-border/70 bg-card shadow-none">
            <CardHeader className="p-4 pb-2 border-b border-border/50">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <CardTitle className="text-sm font-semibold">DeFi Sectors by Capital</CardTitle>
                  <a
                    href="https://defillama.com/categories"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted px-1.5 py-0.5 rounded transition-colors"
                  >
                    DefiLlama <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <span className="shrink-0 text-[11px] text-muted-foreground whitespace-nowrap">
                  TVL share
                </span>
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-3 space-y-3">
              <div className="h-2.5 w-full rounded-md overflow-hidden flex bg-muted/40 shadow-inner">
                {data.topSectors?.map((s) => (
                  <div
                    key={s.name}
                    style={{
                      width: `${Math.max(s.share, 2)}%`,
                      backgroundColor: s.color || '#3b82f6',
                    }}
                    title={`${s.name}: ${s.share}% (${s.tvl})`}
                    className="h-full border-r border-background/20 last:border-none"
                  />
                ))}
              </div>

              <div className="divide-y divide-border/20 text-xs font-medium">
                {data.topSectors?.map((s) => (
                  <div key={s.name} className="py-2 flex items-center justify-between hover:bg-muted/20 px-1 rounded transition-colors">
                    <div className="flex items-center gap-2 min-w-0 pr-2">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color || '#3b82f6' }} />
                      <span className="font-semibold text-foreground truncate">{s.name}</span>
                    </div>
                    <div className="text-right shrink-0 font-mono">
                      <span className="font-semibold text-foreground">{s.tvl}</span>
                      <span className="text-muted-foreground text-[11px] ml-1.5 font-sans font-bold">{s.share}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Exploits Table */}
        <Card className="border-border/70 bg-card shadow-none">
          <CardHeader className="p-4 pb-2 border-b border-border/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CardTitle className="text-sm font-semibold">Recent Web3 Security Exploits (DefiLlama Security)</CardTitle>
                <a
                  href="https://defillama.com/hacks"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-[10px] font-medium text-rose-500 hover:text-rose-600 bg-rose-500/10 hover:bg-rose-500/20 px-1.5 py-0.5 rounded transition-colors"
                >
                  DefiLlama Hacks <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border/40 text-muted-foreground text-[10px] uppercase tracking-wider font-semibold">
                    <th className="py-2">Target Protocol</th>
                    <th className="py-2">Incident Date</th>
                    <th className="py-2">Attack Vector</th>
                    <th className="py-2 text-right">Funds Lost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/20 font-medium">
                  {data.recentHacks?.map((hack, idx) => (
                    <tr key={`${hack.name}-${idx}`} className="hover:bg-muted/30 transition-colors">
                      <td className="py-2.5 text-foreground font-semibold">{hack.name}</td>
                      <td className="py-2.5 text-muted-foreground text-[11px] font-mono">{hack.date}</td>
                      <td className="py-2.5 text-muted-foreground text-[11px]">
                        <span className="rounded bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-medium text-rose-600 dark:text-rose-400">
                          {hack.technique}
                        </span>
                      </td>
                      <td className="py-2.5 text-right text-rose-600 dark:text-rose-400 font-semibold font-mono tabular-nums">{hack.amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
