'use client';

import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { CompanyListLogo } from '@/components/company-list-logo';
import type { CompanySummary } from '@/types';

export function CompanyCard({
  company,
  logoUrl,
  faviconUrl,
  subtitle,
}: {
  company: CompanySummary;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  subtitle?: string;
}) {
  return (
    <Link href={`/${company.slug}`} prefetch={false} className="block h-full min-w-0">
      <Card className="flex h-full min-w-0 flex-col border-border/70 bg-card shadow-none hover:border-foreground/25 transition-colors">
        <CardHeader className="px-4 pb-3 pt-4 min-w-0">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 flex items-center justify-center bg-transparent overflow-hidden">
              <CompanyListLogo
                slug={company.slug}
                name={company.name}
                src={logoUrl ?? null}
                faviconUrl={faviconUrl ?? null}
                size={40}
                className="h-10 w-10"
              />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-base leading-snug font-semibold line-clamp-2" title={company.name}>
                {company.name}
              </CardTitle>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {subtitle || `${company.jobCount} open ${company.jobCount === 1 ? 'role' : 'roles'}`}
              </p>
            </div>
          </div>
        </CardHeader>
      </Card>
    </Link>
  );
}
