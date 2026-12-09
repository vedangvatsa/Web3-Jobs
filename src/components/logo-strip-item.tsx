'use client';

import { useState } from 'react';
import { ResponsiveImage } from './responsive-image';
import type { ResponsiveImagePlan } from '@/lib/responsive-images';
import type { LogoItem } from './logo-strip';

function logoInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  }
  return (name.trim().charAt(0) || '?').toUpperCase();
}

export function LogoStripItem({
  logo,
  variants,
}: {
  logo: LogoItem;
  variants?: ResponsiveImagePlan;
}) {
  const maxHeight = logo.maxHeight ?? 24;
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/50 bg-muted/50 text-[10px] font-semibold text-muted-foreground select-none"
        title={logo.name}
      >
        {logoInitials(logo.name)}
        <span className="sr-only">{logo.name}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center h-8 px-1">
      <ResponsiveImage
        src={logo.src}
        variants={variants}
        sizes="120px"
        alt={logo.alt ?? `Logo of ${logo.name}`}
        width={120}
        height={maxHeight}
        className="object-contain w-auto"
        style={{ maxHeight }}
        loading="lazy"
        onError={() => setFailed(true)}
      />
      <span className="sr-only">{logo.name}</span>
    </div>
  );
}