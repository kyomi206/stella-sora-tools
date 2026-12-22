'use client';

import { useEffect, useState, type FocusEvent, type MouseEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, MessageSquare } from 'lucide-react';
import { HOME_TOOL_GROUPS } from '@/components/home/tool-directory';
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
          'shell-rail select-none z-40 flex flex-col rail-collapse',
          // Desktop styles: static in flex flow, sticky to viewport height
          'hidden md:flex md:shrink-0 md:h-dvh md:sticky md:top-0',
          isCollapsed ? 'md:w-14' : 'md:w-60',
          // Mobile styles: fixed slide-over drawer below TopBar (h-12)
          isMobileOpen && [
            '!flex fixed left-0 top-12 bottom-0 w-64 shadow-2xl z-50',
            isMobileClosing ? 'sidebar-mobile-exit' : 'sidebar-mobile-enter'
          ]
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            'flex items-center h-12 px-3 shrink-0',
            isRailCollapsed ? 'justify-center' : 'justify-start'
          )}
        >
          <div className="relative group">
            <Link
              href="/"
              aria-label="Stella Sora Tools"
              onClick={() => { if (isMobileOpen) handleCloseMobile(); }}
              {...linkTooltip('Stella Sora Tools')}
              className="flex items-center gap-2.5 overflow-hidden press-feedback rounded-md focus-visible:outline-2 focus-visible:outline-(--color-focus) focus-visible:-outline-offset-2"
            >
              <div className="size-8 rounded-xl bg-surface-card flex items-center justify-center overflow-hidden shrink-0">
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
                className="shell-nav-link"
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

          {HOME_TOOL_GROUPS.map(({title: label, tools}) => (
            <section key={label} aria-label={label}>
              <div className={cn('shell-nav-heading', isRailCollapsed && 'is-compact')} aria-hidden="true">
                {!isRailCollapsed && label}
              </div>
              <div className="flex flex-col gap-0.5">
                {tools.map((tool) => {
                  const { href, icon: Icon } = tool;
                  const name = 'navLabel' in tool ? tool.navLabel : tool.title;
                  const isActive = pathname === href || pathname.startsWith(href + '/');
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-label={name}
                      aria-current={pathname === href ? 'page' : isActive ? 'location' : undefined}
                      {...linkTooltip(name)}
                      onClick={() => { if (isMobileOpen) handleCloseMobile(); }}
                      className="shell-nav-link"
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className={cn('rail-label', isRailCollapsed ? 'rail-label-collapsed' : 'rail-label-expanded')}>{name}</span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Bottom Utility Footer */}
        <div className="p-2 shrink-0">
          <div className="relative group">
            <Link
              href={feedbackHref}
              aria-label="Feedback"
              {...linkTooltip('Feedback')}
              aria-current={isFeedbackActive ? 'page' : undefined}
              onClick={() => { if (isMobileOpen) handleCloseMobile(); }}
              className="shell-nav-link"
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
            className="kit-float absolute left-full z-50 hidden -translate-y-1/2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-text md:block"
            style={{ top: tooltip.top }}
          >
            {tooltip.label}
          </span>
        )}
      </aside>
    </>
  );
}
