'use client';

import Link from 'next/link';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { RESOURCE_LINKS } from '@/lib/nav-config';

/** Client-rendered resource links so the desktop Resources menu matches nav-config (avoids RSC/Radix hydration dropping items). */
export function NavResourceDropdownLinks() {
  return (
    <>
      {RESOURCE_LINKS.map((link) => {
        const IconComponent = link.icon;
        return (
          <DropdownMenuItem key={link.href} asChild>
            <Link href={link.href} prefetch={false} className="flex items-center gap-2">
              {IconComponent && <IconComponent className="h-4 w-4 text-muted-foreground" />}
              {link.label}
            </Link>
          </DropdownMenuItem>
        );
      })}
    </>
  );
}