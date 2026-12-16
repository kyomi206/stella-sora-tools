'use client';

import { useEffect, useState, type FocusEvent, type MouseEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Swords,
  Heart,
  Users,
  Disc,
  Calendar,
  Calculator,
  Layers,
  MessageSquare,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSidebar } from '@/components/layout/sidebar-context';
import { useOverlayExit } from '@/lib/use-overlay-exit';
import { getFeedbackHref } from '@/lib/feedback/validation';

export function SideTab() {
  const pathname = usePathname();
  const { isCollapsed, isMobileOpen, setIsMobileOpen } = useSidebar();

  const { requestClose: handleCloseMobile, isClosing: isMobileClosing } = useOverlayExit(
    () => setIsMobileOpen(false),
    isMobileOpen,
    180
  );

  // Close mobile drawer on route change
  useEffect(() => {
    setIsMobileOpen(false);
  }, [pathname, setIsMobileOpen]);

  const [tooltip, setTooltip] = useState<{ label: string; top: number } | null>(null);

  // Move keyboard users into the drawer even though it precedes the trigger in DOM order.
  useEffect(() => {
    if (!isMobileOpen) return;
    const drawer = document.getElementById('tools-navigation');
    const first = drawer?.querySelector<HTMLElement>('a[aria-current]') ?? drawer?.querySelector<HTMLElement>('a');
    first?.focus({ preventScroll: true });
  }, [isMobileOpen]);

  // Close the rail label or mobile drawer on Escape.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTooltip(null);
        if (isMobileOpen) {
          handleCloseMobile();
          document.getElementById('tools-navigation-toggle')?.focus({ preventScroll: true });
        }
      }
      if (isMobileOpen && e.key === 'Tab') {
        const links = document.querySelectorAll<HTMLAnchorElement>('#tools-navigation a[href]');
        const trigger = document.getElementById('tools-navigation-toggle');
        if (document.activeElement === trigger || (e.shiftKey && document.activeElement === links[0]) ||
            (!e.shiftKey && document.activeElement === links[links.length - 1])) {
          e.preventDefault();
          if (document.activeElement === trigger) {
            links[e.shiftKey ? links.length - 1 : 0]?.focus();
          } else {
            trigger?.focus();
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, handleCloseMobile]);

  const gameplayTools = [
    {
      name: 'Preset Visualizer',
      href: '/builder',
      icon: Swords,
    },
    {
      name: 'Community Builds',
      href: '/builds',
      icon: Layers,
    },
    {
      name: 'Affinity Calculator',
      href: '/bond',
      icon: Heart,
    },
    {
      name: 'Resource Calculator',
      href: '/calculator',
      icon: Calculator,
    },
    {
      name: 'Events Roadmap',
      href: '/roadmap',
      icon: Calendar,
    },
    {
      name: 'Trekker Encyclopedia',
      href: '/trekkers',
      icon: Users,
    },
    {
      name: 'Runic Discs',
      href: '/discs',
      icon: Disc,
    },
  ];

  const feedbackHref = getFeedbackHref(pathname);
  const isFeedbackActive =
    pathname === '/feedback' || pathname.startsWith('/feedback/');
  const isRailCollapsed = isCollapsed && !isMobileOpen;
  const linkTooltip = (label: string) => {
    if (!isRailCollapsed) return {};
    const show = (e: FocusEvent<HTMLAnchorElement> | MouseEvent<HTMLAnchorElement>) => {
      const { top, height } = e.currentTarget.getBoundingClientRect();
      setTooltip({ label, top: top + height / 2 });
    };
    return {
      onMouseEnter: show,
      onMouseLeave: (e: MouseEvent<HTMLAnchorElement>) => {
        if (!e.currentTarget.matches(':focus-visible')) setTooltip(null);
      },
      onFocus: (e: FocusEvent<HTMLAnchorElement>) => {
        if (e.currentTarget.matches(':focus-visible')) show(e);
      },
      onBlur: () => setTooltip(null),
    };
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isMobileOpen && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Dismiss navigation backdrop"
          className={cn(
            'md:hidden fixed inset-0 z-40 bg-black/40 backdrop-blur-sm w-full h-full border-0 cursor-default',
            isMobileClosing ? 'backdrop-exit' : 'overlay-backdrop'
          )}
          onClick={handleCloseMobile}
        />
      )}

      {/* Main Sidebar (Docked on desktop, drawer on mobile) */}
      <aside
        id="tools-navigation"
        aria-label="Tools Navigation Sidebar"
        className={cn(
          'border-r border-border-subtle select-none z-40 flex flex-col rail-collapse',
          // Desktop styles: static in flex flow, sticky to viewport height
          'hidden md:flex md:shrink-0 md:h-dvh md:sticky md:top-0',
          isCollapsed ? 'md:w-14' : 'md:w-60',
          // Mobile styles: fixed slide-over drawer below TopBar (h-12)
          isMobileOpen && [
            'game-gradient-bg !flex fixed left-0 top-12 bottom-0 w-64 shadow-2xl z-50',
            isMobileClosing ? 'sidebar-mobile-exit' : 'sidebar-mobile-enter'
          ]
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            'flex items-center border-b border-border-subtle h-12 px-3 shrink-0',
            isRailCollapsed ? 'justify-center' : 'justify-start'
          )}
        >
          <div className="relative group">
            <Link
              href="/"
              aria-label="Stella Sora Tools"
              onClick={() => { if (isMobileOpen) handleCloseMobile(); }}
              {...linkTooltip('Stella Sora Tools')}
              className="flex items-center gap-2.5 overflow-hidden press-feedback rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <div className="size-7 rounded-md bg-surface-elevated border border-amber-500/30 shadow-xs flex items-center justify-center overflow-hidden shrink-0">
                <img src="/bastelina.png" alt="Bastelina" width={28} height={28} className="size-full object-contain" />
              </div>
              <span
                className={cn(
                  'font-bold text-sm tracking-tight text-slate-900 leading-tight rail-label',
                  isRailCollapsed ? 'rail-label-collapsed' : 'rail-label-expanded'
                )}
              >
                Stella Sora Tools
              </span>
            </Link>
          </div>
        </div>

        {/* Scrollable Navigation Body */}
        <div
          className="flex-1 overflow-y-auto py-3 px-2 flex flex-col gap-4 overflow-x-hidden"
          onScroll={() => setTooltip(null)}
        >
          {/* 1. Overview */}
          <div>
            <div className="relative group">
              <Link
                href="/"
                aria-label="Home"
                aria-current={pathname === '/' ? 'page' : undefined}
                {...linkTooltip('Home')}
                onClick={() => { if (isMobileOpen) handleCloseMobile(); }}
                className={cn(
                  'flex items-center rounded-lg transition-colors text-sm press-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 h-10 px-2.5 gap-3',
                  pathname === '/'
                    ? 'bg-surface-elevated text-slate-900 dark:text-white font-semibold border border-border-subtle'
                    : 'text-slate-600 hover:text-slate-900 focus-visible:text-slate-900 hover:bg-surface-hover focus-visible:bg-surface-hover border border-transparent'
                )}
              >
                <Home className="size-4 shrink-0" aria-hidden="true" />
                <span
                  className={cn(
                    'rail-label',
                    isRailCollapsed ? 'rail-label-collapsed' : 'rail-label-expanded'
                  )}
                >
                  Home
                </span>
              </Link>
            </div>
          </div>

          {/* 2. Gameplay Tools */}
          <div>
            <div className="h-5 flex items-center px-2.5 mb-1 overflow-hidden">
              <span
                className={cn(
                  'text-xs font-medium text-slate-500 dark:text-slate-400 rail-label',
                  isRailCollapsed ? 'rail-label-collapsed' : 'rail-label-expanded'
                )}
              >
                Tools
              </span>
              <div
                className={cn(
                  'w-5 h-px bg-border-subtle mx-auto transition-opacity duration-200',
                  isRailCollapsed ? 'opacity-100' : 'opacity-0 hidden'
                )}
              />
            </div>

            <div className="flex flex-col gap-0.5">
              {gameplayTools.map((tool) => {
                const isActive =
                  pathname === tool.href ||
                  (tool.href !== '/' && pathname.startsWith(tool.href + '/'));
                const Icon = tool.icon;

                return (
                  <div key={tool.href} className="relative group">
                    <Link
                      href={tool.href}
                      aria-label={tool.name}
                      aria-current={pathname === tool.href ? 'page' : isActive ? 'location' : undefined}
                      {...linkTooltip(tool.name)}
                      onClick={() => { if (isMobileOpen) handleCloseMobile(); }}
                      className={cn(
                        'flex items-center rounded-lg transition-colors text-sm press-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 h-10 px-2.5 gap-3',
                        isActive
                          ? 'bg-surface-elevated text-slate-900 dark:text-white font-semibold border border-border-subtle'
                          : 'text-slate-600 hover:text-slate-900 focus-visible:text-slate-900 hover:bg-surface-hover focus-visible:bg-surface-hover border border-transparent'
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span
                        className={cn(
                          'rail-label',
                          isRailCollapsed ? 'rail-label-collapsed' : 'rail-label-expanded'
                        )}
                      >
                        {tool.name}
                      </span>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Utility Footer */}
        <div className="border-t border-border-subtle p-2 shrink-0">
          <div className="relative group">
            <Link
              href={feedbackHref}
              aria-label="Feedback"
              {...linkTooltip('Feedback')}
              aria-current={isFeedbackActive ? 'page' : undefined}
              onClick={() => { if (isMobileOpen) handleCloseMobile(); }}
              className={cn(
                'flex items-center rounded-lg transition-colors text-sm press-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 h-10 px-2.5 gap-3',
                isFeedbackActive
                  ? 'bg-surface-elevated text-slate-900 dark:text-white font-semibold border border-border-subtle'
                  : 'text-slate-600 hover:text-slate-900 focus-visible:text-slate-900 hover:bg-surface-hover focus-visible:bg-surface-hover border border-transparent'
              )}
            >
              <MessageSquare className="size-4 shrink-0" aria-hidden="true" />
              <span
                className={cn(
                  'rail-label',
                  isRailCollapsed ? 'rail-label-collapsed' : 'rail-label-expanded'
                )}
              >
                Feedback
              </span>
            </Link>
          </div>
        </div>
        {isRailCollapsed && tooltip && (
          <span
            aria-hidden="true"
            className="absolute left-full z-50 hidden -translate-y-1/2 whitespace-nowrap rounded-md border border-border-hover bg-surface-elevated px-2.5 py-1 text-xs font-medium text-slate-800 shadow-lg md:block"
            style={{ top: tooltip.top }}
          >
            {tooltip.label}
          </span>
        )}
      </aside>
    </>
  );
}
