'use client';

import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { KolAvatar } from '@/components/kol-avatar';
import type { KolSummary } from '@/lib/kol';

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
}: {
  kol: KolSummary;
  /** Optional; cards always fall back to `/logo/kols/{slug}.png` on the client. */
  logoUrl?: string | null;
}) {
  const subtitle = kolCardSubtitle(kol);

  return (
    <Link href={`/${kol.slug}`} prefetch={false} className="block h-full min-w-0">
      <Card className="flex h-full min-w-0 flex-col border-border/70 bg-card shadow-none hover:border-foreground/25 transition-colors">
        <CardHeader className="px-4 pb-3 pt-4 min-w-0">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 flex items-center justify-center overflow-hidden">
              <KolAvatar slug={kol.slug} name={kol.name} src={logoUrl ?? null} size={40} className="h-10 w-10" />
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