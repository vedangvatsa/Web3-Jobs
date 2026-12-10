'use client';

import { useEffect, useState } from 'react';
import { kolLocalAvatarPublicPath } from '@/lib/kol-public-paths';

/**
 * Small circular KOL headshot for directory cards.
 * Uses a plain <img> (not ResponsiveImage) so 40px avatars do not depend on
 * responsive srcSet hydration or a megabyte-scale kolLogos RSC payload.
 */
export function KolAvatar({
  slug,
  name,
  src,
  size = 40,
  className = '',
}: {
  slug: string;
  name: string;
  /** Optional override; defaults to `/logo/kols/{slug}.png`. */
  src?: string | null;
  size?: number;
  className?: string;
}) {
  const canonical = kolLocalAvatarPublicPath(slug);
  const primary = src?.trim() || canonical;
  const [activeSrc, setActiveSrc] = useState<string | null>(primary);

  useEffect(() => {
    setActiveSrc(primary);
  }, [primary]);

  if (!activeSrc) {
    const initial = (name || slug).trim().charAt(0).toUpperCase() || '?';
    return (
      <div
        className={`flex items-center justify-center rounded-full border border-border/50 bg-muted/50 font-semibold text-muted-foreground select-none ${className}`}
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
      alt={`${name} profile photo`}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={`rounded-full object-cover bg-muted/30 ${className}`}
      style={{ width: size, height: size }}
      onError={() => {
        if (activeSrc !== canonical) {
          setActiveSrc(canonical);
          return;
        }
        setActiveSrc(null);
      }}
    />
  );
}