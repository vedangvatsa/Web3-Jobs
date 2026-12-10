'use client';

import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { InvestorAvatar } from '@/components/investor-avatar';
import type { InvestorSummary } from '@/lib/investors';

export function InvestorCard({
  investor,
  logoUrl,
  faviconUrl,
}: {
  investor: InvestorSummary;
  logoUrl?: string | null;
  faviconUrl?: string | null;
}) {
  const investmentLabel = `${investor.investmentCount} ${investor.investmentCount === 1 ? 'investment' : 'investments'}`;
  const primaryType = investor.investorType ? investor.investorType.split(',')[0].trim() : '';
  const subtitle = primaryType ? `${investmentLabel} · ${primaryType}` : investmentLabel;

  return (
    <Link href={`/${investor.slug}`} prefetch={false} className="block h-full min-w-0">
      <Card className="flex h-full min-w-0 flex-col border-border/70 bg-card shadow-none hover:border-foreground/25 transition-colors">
        <CardHeader className="px-4 pb-3 pt-4 min-w-0">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 flex items-center justify-center bg-transparent overflow-hidden">
              <InvestorAvatar
                slug={investor.slug}
                name={investor.name}
                src={logoUrl ?? null}
                faviconUrl={faviconUrl ?? null}
                size={40}
                className="h-10 w-10"
              />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-base leading-snug font-semibold line-clamp-2" title={investor.name}>
                {investor.name}
              </CardTitle>
              <p className="text-xs text-muted-foreground truncate mt-0.5" title={subtitle}>
                {subtitle}
              </p>
            </div>
          </div>
        </CardHeader>
      </Card>
    </Link>
  );
}
