'use client';

import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { CompanyLogo } from '@/components/company-logo';
import type { KolSummary } from '@/lib/kol';
import type { ResponsiveImagePlan } from '@/lib/responsive-images';

const SHORT_DESC_MAX = 72;

function kolCardSubtitle(kol: KolSummary): string {
  const primaryType = kol.kolType ? kol.kolType.split(',')[0].trim() : '';
  if (primaryType) return primaryType;

  let excerpt = kol.shortDescription.trim().replace(/@[\w_]+/g, '').replace(/\s+/g, ' ').trim();
  if (!excerpt) return '';

  const colonIdx = excerpt.indexOf(': ');
  if (colonIdx !== -1) {
    excerpt = excerpt.slice(colonIdx + 2).trim();
  }
  excerpt = excerpt.replace(/[.!?]+$/, '').trim();
  if (excerpt.length > SHORT_DESC_MAX) {
    excerpt = `${excerpt.slice(0, SHORT_DESC_MAX - 1).trimEnd()}…`;
  }
  return excerpt;
}

export function KolCard({
  kol,
  logoUrl,
  faviconUrl,
  imageVariants,
}: {
  kol: KolSummary;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  imageVariants?: ResponsiveImagePlan;
}) {
  const subtitle = kolCardSubtitle(kol);

  return (
    <Link href={`/${kol.slug}`} prefetch={false} className="block h-full min-w-0">
      <Card className="flex h-full min-w-0 flex-col border-border/70 bg-card shadow-none hover:border-foreground/25 transition-colors">
        <CardHeader className="px-4 pb-3 pt-4 min-w-0">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 flex items-center justify-center bg-transparent overflow-hidden rounded-full">
              <CompanyLogo
                logoSrc={logoUrl ?? null}
                faviconUrl={faviconUrl ?? null}
                imageVariants={imageVariants}
                imageSize={40}
                name={kol.name}
                size="max-h-full max-w-full object-cover rounded-full"
              />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-base leading-snug font-semibold line-clamp-2" title={kol.name}>
                {kol.name}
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