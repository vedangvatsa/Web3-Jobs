'use client';

import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { CompanyLogo } from '@/components/company-logo';
import type { InvestorSummary } from '@/lib/investors';
import type { ResponsiveImagePlan } from '@/lib/responsive-images';

export function InvestorCard({
  investor,
  logoUrl,
  faviconUrl,
  imageVariants,
}: {
  investor: InvestorSummary;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  imageVariants?: ResponsiveImagePlan;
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
              <CompanyLogo
                logoSrc={logoUrl ?? null}
                faviconUrl={faviconUrl ?? null}
                imageVariants={imageVariants}
                imageSize={40}
                name={investor.name}
                size="max-h-full max-w-full object-contain"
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
