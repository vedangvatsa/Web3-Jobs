'use client';

import { useEffect, useState } from 'react';

function slugLogoCandidates(slug: string): string[] {
  const lower = slug.toLowerCase();
  const bases = slug === lower ? [slug] : [slug, lower];
  return bases.flatMap((s) => [
    `/logo/companies/${s}.png`,
    `/logo/job/${s}.png`,
    `/logo/partners/${s}.png`,
  ]);
}

/**
 * Company logo for directory listing cards (plain <img>, slug fallbacks).
 */
export function CompanyListLogo({
  slug,
  name,
  src,
  faviconUrl,
  size = 40,
  className = '',
}: {
  slug: string;
  name: string;
  src?: string | null;
  faviconUrl?: string | null;
  size?: number;
  className?: string;
}) {
  const candidates = slugLogoCandidates(slug);
  const primary = src?.trim() || candidates[0] || null;
  const [activeSrc, setActiveSrc] = useState<string | null>(primary);
  const [candidateIdx, setCandidateIdx] = useState(0);

  useEffect(() => {
    setActiveSrc(primary);
    setCandidateIdx(0);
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
        const nextIdx = candidateIdx + 1;
        if (nextIdx < candidates.length) {
          setCandidateIdx(nextIdx);
          setActiveSrc(candidates[nextIdx]!);
          return;
        }
        setActiveSrc(null);
      }}
    />
  );
}