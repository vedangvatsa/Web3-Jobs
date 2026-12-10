'use client';

import { useEffect, useState } from 'react';
import { investorLocalFaviconPublicPath } from '@/lib/investor-public-paths';

/**
 * Small investor logo for directory cards.
 * Uses a plain <img> (not ResponsiveImage) so 40px logos do not depend on
 * responsive srcSet hydration or a large investorLogos RSC payload.
 */
export function InvestorAvatar({
  slug,
  name,
  src,
  faviconUrl,
  size = 40,
  className = '',
}: {
  slug: string;
  name: string;
  /** Optional override; defaults to `/logo/investors/{slug}.png`. */
  src?: string | null;
  faviconUrl?: string | null;
  size?: number;
  className?: string;
}) {
  const canonical = investorLocalFaviconPublicPath(slug);
  const primary = src?.trim() || canonical;
  const [activeSrc, setActiveSrc] = useState<string | null>(primary);

  useEffect(() => {
    setActiveSrc(primary);
  }, [primary]);

  if (!activeSrc) {
    const initial = (name || slug).trim().charAt(0).toUpperCase() || '?';
    return (
      <div
        className={`flex items-center justify-center rounded-lg border border-border/50 bg-muted/50 font-semibold text-muted-foreground select-none ${className}`}
        style={{ width: size, height: size }}
        aria-hidden
      >
        <span className="text-sm">{initial}</span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={`${name} logo`}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={`max-h-full max-w-full object-contain ${className}`}
      style={{ width: size, height: size }}
      onError={() => {
        const fallback = faviconUrl?.trim();
        if (fallback && fallback !== activeSrc) {
          setActiveSrc(fallback);
          return;
        }
        // Only guess the local investor path when the server did not supply a logo URL.
        if (!src?.trim() && activeSrc !== canonical) {
          setActiveSrc(canonical);
          return;
        }
        setActiveSrc(null);
      }}
    />
  );
}