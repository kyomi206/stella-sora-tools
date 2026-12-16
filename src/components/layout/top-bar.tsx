'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { PanelLeft, ChevronRight, Sun, Moon } from 'lucide-react';
import { useSidebar } from '@/components/layout/sidebar-context';
import { useTheme } from '@/components/layout/theme-context';
import { cn } from '@/lib/utils';
import communityPresetsData from '@/data/community-presets.json';

interface BreadcrumbItem {
  name: string;
  href: string;
}

interface BreadcrumbConfig {
  category?: string;
  categoryHref?: string;
  items?: BreadcrumbItem[];
  name: string;
}

const ROUTE_BREADCRUMBS: Record<string, BreadcrumbConfig> = {
  '/': {
    name: 'Home',
  },
  '/builder': {
    category: 'Gameplay Tools',
    categoryHref: '/',
    name: 'Preset Visualizer',
  },
  '/builds': {
    category: 'Gameplay Tools',
    categoryHref: '/',
    name: 'Community Builds',
  },
  '/builds/local': {
    category: 'Gameplay Tools',
    categoryHref: '/',
    items: [{ name: 'My Saved Builds', href: '/builds?tab=saved' }],
    name: 'Saved Build',
  },
  '/builder/advanced': {
    category: 'Gameplay Tools',
    categoryHref: '/',
    name: 'Advanced Visualizer',
  },
  '/damage': {
    category: 'Gameplay Tools',
    categoryHref: '/',
    name: 'Damage Calculator',
  },
  '/bond': {
    category: 'Gameplay Tools',
    categoryHref: '/',
    name: 'Affinity Calculator',
  },
  '/calculator': {
    category: 'Gameplay Tools',
    categoryHref: '/',
    name: 'Resource Calculator',
  },
  '/roadmap': {
    category: 'Gameplay Tools',
    categoryHref: '/',
    name: 'Events Roadmap',
  },
  '/trekkers': {
    category: 'Gameplay Tools',
    categoryHref: '/',
    name: 'Trekker Encyclopedia',
  },
  '/discs': {
    category: 'Gameplay Tools',
    categoryHref: '/',
    name: 'Runic Disc Encyclopedia',
  },
  '/credits': {
    name: 'Credits & Attributions',
  },
  '/feedback': {
    name: 'Send Feedback',
  },
  '/admin/builds': {
    name: 'Admin · Build Moderation',
  },
  '/admin/feedback': {
    name: 'Admin · Feedback Inbox',
  },
};

function TopBarContent() {
  const pathname = usePathname();
  const { isCollapsed, isMobileOpen, setIsMobileOpen, toggleCollapsed, toggleMobileOpen } = useSidebar();
  const [isMobile, setIsMobile] = useState(false);
  const { toggleTheme } = useTheme();
  const [isHidden, setIsHidden] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY <= 16) {
        setIsHidden((prev) => (prev ? false : prev));
      } else if (currentY > lastScrollY.current + 6) {
        setIsHidden((prev) => (prev ? prev : true));
      } else if (currentY < lastScrollY.current - 6) {
        setIsHidden((prev) => (prev ? false : prev));
      }
      lastScrollY.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  let currentBreadcrumb = ROUTE_BREADCRUMBS[pathname];

  if (!currentBreadcrumb && pathname.startsWith('/trekkers/')) {
    const rawName = pathname.replace('/trekkers/', '').replace(/\/+$/, '');
    if (rawName) {
      currentBreadcrumb = {
        category: 'Gameplay Tools',
        categoryHref: '/',
        items: [
          { name: 'Trekker Encyclopedia', href: '/trekkers' },
        ],
        name: decodeURIComponent(rawName),
      };
    }
  }

  if (!currentBreadcrumb && pathname.startsWith('/builds/')) {
    const rawId = pathname.replace('/builds/', '').replace(/\/+$/, '');
    if (rawId) {
      const decodedId = decodeURIComponent(rawId);
      const matched = (
        communityPresetsData as unknown as Array<{ id: string; title: string }>
      ).find((preset) => preset.id === decodedId);
      const formattedId = decodedId
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
      currentBreadcrumb = {
        category: 'Gameplay Tools',
        categoryHref: '/',
        items: [{ name: 'Community Builds', href: '/builds' }],
        name: matched?.title || formattedId,
      };
    }
  }

  if (!currentBreadcrumb && pathname.startsWith('/discs/')) {
    const rawSlug = pathname.replace('/discs/', '').replace(/\/+$/, '');
    if (rawSlug) {
      const formattedSlug = decodeURIComponent(rawSlug)
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
      currentBreadcrumb = {
        category: 'Gameplay Tools',
        categoryHref: '/',
        items: [
          { name: 'Runic Disc Encyclopedia', href: '/discs' },
        ],
        name: formattedSlug,
      };
    }
  }

  if (!currentBreadcrumb) {
    currentBreadcrumb = {
      name: 'Stella Sora Tools',
    };
  }

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)');
    const syncViewport = () => {
      setIsMobile(!desktop.matches);
      if (desktop.matches) setIsMobileOpen(false);
    };
    syncViewport();
    desktop.addEventListener('change', syncViewport);
    return () => desktop.removeEventListener('change', syncViewport);
  }, [setIsMobileOpen]);

  const toggleLabel = isMobile
    ? isMobileOpen ? 'Close navigation menu' : 'Open navigation menu'
    : isCollapsed ? 'Expand sidebar' : 'Collapse sidebar';

  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-12 w-full items-center justify-between border-b border-border-subtle bg-surface-subtle px-3 sm:px-4 select-none transition-transform duration-200',
        isMobileOpen ? 'z-50' : isHidden && '-translate-y-full pointer-events-none'
      )}
    >
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        {/* Mobile Brand Avatar (< md screens) */}
        <Link
          href="/"
          className="md:hidden flex items-center gap-2 shrink-0 press-feedback rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          aria-label="Stella Sora Tools Home"
        >
          <div className="size-7 rounded-md bg-surface-elevated border border-amber-500/30 flex items-center justify-center overflow-hidden shrink-0">
            <img src="/bastelina.png" alt="Bastelina" width={28} height={28} className="size-full object-contain" />
          </div>
        </Link>

        {/* Collapse / Expand Toggle Button with tooltip text bubble */}
        <div className="relative group shrink-0">
          <button
            type="button"
            id="tools-navigation-toggle"
            aria-controls="tools-navigation"
            onClick={isMobile ? toggleMobileOpen : toggleCollapsed}
            className="flex size-7 items-center justify-center rounded-md border border-border-hover bg-surface-hover text-slate-700 hover:text-slate-900 hover:border-amber-500/40 hover:bg-surface-elevated transition-colors cursor-pointer press-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            aria-label={toggleLabel}
            aria-expanded={isMobile ? isMobileOpen : !isCollapsed}
          >
            <PanelLeft className="size-4" aria-hidden="true" />
          </button>

          {/* Text bubble (custom tooltip) */}
          <div aria-hidden="true" className="hidden md:block pointer-events-none absolute left-0 sm:left-full top-full sm:top-1/2 sm:-translate-y-1/2 mt-2 sm:mt-0 sm:ml-2.5 z-50 whitespace-nowrap rounded-md bg-surface-elevated px-2.5 py-1 text-xs font-medium text-slate-800 border border-border-hover shadow-lg opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
            {toggleLabel}
            {/* Left triangle pointer for desktop */}
            <div className="hidden sm:block absolute -left-1 top-1/2 -translate-y-1/2 size-2 rotate-45 border-l border-b border-border-hover bg-surface-elevated" />
          </div>
        </div>

        {/* Vertical divider */}
        <div className="h-4 w-px bg-border shrink-0" />

        {/* Breadcrumb Navigation - Clickable */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm min-w-0 truncate">
          {currentBreadcrumb.category && (
            <>
              <Link
                href={currentBreadcrumb.categoryHref || '/'}
                className="hidden sm:inline font-medium text-slate-600 hover:text-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded shrink-0"
              >
                {currentBreadcrumb.category}
              </Link>

              <ChevronRight className="hidden sm:inline size-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            </>
          )}

          {currentBreadcrumb.items?.map((item) => (
            <div key={item.href} className="flex items-center gap-1.5 sm:gap-2 min-w-0 max-w-1/2 sm:max-w-none">
              <Link
                href={item.href}
                className="font-medium text-slate-600 hover:text-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded truncate"
              >
                {item.name}
              </Link>

              <ChevronRight className="size-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            </div>
          ))}

          <span aria-current="page" className="font-semibold text-slate-900 tracking-tight truncate">
            {currentBreadcrumb.name}
          </span>
        </nav>
      </div>

      {/* Theme Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex size-7 items-center justify-center rounded-md border border-border-hover bg-surface-hover text-slate-700 hover:text-slate-900 hover:border-amber-500/40 hover:bg-surface-elevated transition-colors cursor-pointer press-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          aria-label="Toggle color theme"
          title="Toggle color theme"
        >
          <Sun className="hidden size-4 dark:block" aria-hidden="true" />
          <Moon className="size-4 dark:hidden" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}

export function TopBar() {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-30 flex h-12 w-full items-center justify-between border-b border-border-subtle bg-surface-subtle px-3 sm:px-4 select-none">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <span className="font-semibold text-slate-900 tracking-tight text-xs sm:text-sm">
              Stella Sora Tools
            </span>
          </div>
        </header>
      }
    >
      <TopBarContent />
    </Suspense>
  );
}

