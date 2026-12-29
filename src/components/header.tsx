import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { ResponsiveImage } from './responsive-image';
import { getImageVariants } from '@/lib/responsive-images-server';
import Script from 'next/script';
import type { SiteNavigationElement, WithContext } from 'schema-dts';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu';
import { Users, Building2 } from 'lucide-react';
import { MobileNav } from './mobile-nav';
import { PostNavCta } from './post-nav-cta';
import { NavResourceDropdownLinks } from './nav-resource-dropdown-links';
import {
  MAIN_NAV_LINKS,
  SITELINK_NAVIGATION_ITEMS,
  EMPLOYEE_RESOURCES,
  EMPLOYER_RESOURCES,
} from '@/lib/nav-config';

export function Header() {
  const logoVariants = getImageVariants('/logo/HashtagWeb3.png');
  const siteUrl = 'https://hashtagweb3.com';
  const navigationSchema: WithContext<SiteNavigationElement> = {
    '@context': 'https://schema.org',
    '@type': 'SiteNavigationElement',
    name: 'Main Navigation',
    about: 'Primary navigation and sitelinks for Hashtag Web3',
    hasPart: SITELINK_NAVIGATION_ITEMS.map((link) => ({
      '@type': 'WebPage',
      name: link.label,
      description: link.description,
      url: link.href.startsWith('http') ? link.href : `${siteUrl}${link.href}`,
    })),
  };

  return (
    <header className="sticky top-0 z-30 w-full bg-background">
      <Script
        id="site-navigation-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(navigationSchema) }}
      />
      <div className="site-container flex h-14 items-center justify-between gap-2 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-6">
        <Link href="/" prefetch={false} className="flex min-h-11 shrink-0 items-center justify-self-start rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" aria-label="Hashtag Web3 Homepage">
          <ResponsiveImage
            src="/logo/HashtagWeb3.png"
            variants={logoVariants}
            sizes="72px"
            alt="Hashtag Web3 Logo"
            width={144}
            height={48}
            className="h-6 w-[72px] object-contain dark:invert"
            loading="eager"
            fetchPriority="high"
          />
        </Link>

        <nav
          className="hidden items-center justify-self-center gap-6 whitespace-nowrap text-sm font-medium lg:flex"
          aria-label="Main Navigation"
        >
          {MAIN_NAV_LINKS.map((link) => (
            <Link
              key={link.label}
               href={link.href}
               prefetch={false}
              className="inline-flex min-h-11 items-center rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {link.label}
            </Link>
          ))}

          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              className="flex min-h-11 items-center gap-1 rounded-sm text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              aria-label="Toggle resources menu"
            >
              Resources <ChevronDown className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" aria-label="Resources Dropdown">
              <NavResourceDropdownLinks />
              <DropdownMenuSeparator />
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  For Employees
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-56">
                  {EMPLOYEE_RESOURCES.map((link) => {
                    const IconComponent = link.icon;
                    return (
                      <DropdownMenuItem key={link.label} asChild>
                        <Link href={link.href} prefetch={false} className="flex items-center gap-2">
                          {IconComponent && <IconComponent className="h-4 w-4 text-muted-foreground" />}
                          {link.label}
                        </Link>
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  For Employers
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-56">
                  {EMPLOYER_RESOURCES.map((link) => {
                    const IconComponent = link.icon;
                    return (
                      <DropdownMenuItem key={link.label} asChild>
                        <Link href={link.href} prefetch={false} className="flex items-center gap-2">
                          {IconComponent && <IconComponent className="h-4 w-4 text-muted-foreground" />}
                          {link.label}
                        </Link>
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        <div className="flex shrink-0 items-center justify-end justify-self-end gap-2">
          <div className="flex h-11 w-36 shrink-0 items-center" data-header-action-slot>
            <PostNavCta />
          </div>
          <div className="lg:hidden">
            <MobileNav logoVariants={logoVariants} />
          </div>
        </div>
      </div>
      <div className="w-full bg-primary text-primary-foreground/85">
        <div className="site-container flex min-h-9 flex-col items-center justify-between gap-1 py-1.5 text-xs sm:flex-row sm:text-sm">
          <a
            href="https://cvin.bio?utm_source=hashtagweb3&utm_medium=header_banner&utm_campaign=sponsor_slot_1"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-primary-foreground"
          >
            <span className="font-semibold text-primary-foreground">Sponsored:</span>{' '}
            CVinBio - Turn your CV into a Website →
          </a>
          <Link
            href="/community#advertise"
            prefetch={false}
            className="transition-colors hover:text-primary-foreground"
          >
            <span className="font-semibold text-primary-foreground">Advertise here:</span>{' '}
            Reach 200k+ Web3 builders →
          </Link>
        </div>
      </div>
    </header>
  );
}
