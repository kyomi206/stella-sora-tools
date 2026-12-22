'use client';

import { useState, useMemo, useRef, useEffect, useLayoutEffect, useCallback, useId, memo } from 'react';
import type { RoadmapItem, RoadmapCategoryKey } from '@/lib/roadmap/types';
import { ROADMAP_CATEGORIES } from '@/data/roadmap';
import { getMergedRoadmapItems } from '@/lib/roadmap/data-loader';
import { getRoadmapRangeEnd, getRoadmapSearchResults } from '@/lib/roadmap/timeline';
import { buildRoadmapTimelineEntries } from '@/lib/roadmap/timeline-presentation';
import { RoadmapAgenda } from './roadmap-agenda';
import { RoadmapFeaturedCard } from './roadmap-featured-card';
import { RoadmapPopup } from './roadmap-popup';
import {
  Search,
  Filter,
  Check,
  ZoomIn,
  ZoomOut,
  Move,
  ExternalLink,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const DAY_MS = 24 * 60 * 60 * 1000;
const LANE_HEIGHT = 66;
const HEADER_HEIGHT = 44;
const EMPTY_DAYS: { x: number; dayNum: number; isWeekend: boolean }[] = [];

const DESKTOP_SIDEBAR_WIDTH = 176;
const COMPACT_SIDEBAR_WIDTH = 112;

// Historical timeline range from just before the game's October 2025 launch
const RANGE_START = new Date('2025-10-15T00:00:00Z');

interface LaneAssignment {
  lanes: Map<string, number>;
  laneCount: number;
}

function packIntoLanes(items: RoadmapItem[], isMainStory = false, dayWidth = 32): LaneAssignment {
  const lanes = new Map<string, number>();
  const laneIntervals: { start: number; end: number }[][] = [];

  // Sort items chronologically by start date
  const sorted = [...items].sort((a, b) => {
    const startA = new Date(a.startDate).getTime();
    const startB = new Date(b.startDate).getTime();
    if (startA !== startB) return startA - startB;
    const durA = new Date(a.endDate).getTime() - startA;
    const durB = new Date(b.endDate).getTime() - startB;
    return durB - durA;
  });

  for (const item of sorted) {
    const start = new Date(item.startDate).getTime();
    // For main story, content is permanent (lasts forever).
    // We treat its visual text footprint (~240px wide) as the collision interval for staggering lanes.
    const end = isMainStory
      ? start + Math.max(7 * DAY_MS, (240 / Math.max(16, dayWidth)) * DAY_MS)
      : new Date(item.endDate).getTime();

    let assignedLane = laneIntervals.findIndex((lane) =>
      lane.every((interval) => interval.end <= start || interval.start >= end)
    );

    if (assignedLane === -1) {
      assignedLane = laneIntervals.length;
      laneIntervals.push([]);
    }

    laneIntervals[assignedLane].push({ start, end });
    lanes.set(item.id, assignedLane);
  }

  return {
    lanes,
    laneCount: Math.max(1, laneIntervals.length),
  };
}

export type RoadmapTimezone = 'server' | 'local';
type RoadmapView = 'timeline' | 'agenda';
type TimelineJump = { kind: 'today' } | { kind: 'launch' } | { kind: 'result'; item: RoadmapItem };

// ---------------------------------------------------------------------------
// Module-scope pure helpers & memoized card components. Kept outside the
// component so their identities never change between renders.
// ---------------------------------------------------------------------------

function formatDateRangeShort(startStr: string, endStr: string, timezone: RoadmapTimezone = 'server') {
  const s = new Date(startStr);
  const e = new Date(endStr);
  const tzOpt: Intl.DateTimeFormatOptions = timezone === 'server' ? { timeZone: 'America/Phoenix' } : {};
  const sm = s.toLocaleString('en-US', { month: 'short', ...tzOpt });
  const sd = s.toLocaleString('en-US', { day: 'numeric', ...tzOpt });
  const sy = s.toLocaleString('en-US', { year: 'numeric', ...tzOpt });
  const em = e.toLocaleString('en-US', { month: 'short', ...tzOpt });
  const ed = e.toLocaleString('en-US', { day: 'numeric', ...tzOpt });
  const ey = e.toLocaleString('en-US', { year: 'numeric', ...tzOpt });
  if (sy !== ey) {
    return `${sm} ${sd}, '${sy.slice(2)} – ${em} ${ed}, '${ey.slice(2)}`;
  }
  return `${sm} ${sd} – ${em} ${ed}`;
}

// Format milestone date & time strictly matching lore1.png: "Nov 24, 02:00"
function formatMilestoneDate(dateStr: string, timezone: RoadmapTimezone = 'server') {
  const d = new Date(dateStr);
  const tzOpt: Intl.DateTimeFormatOptions = timezone === 'server' ? { timeZone: 'America/Phoenix' } : {};
  const datePart = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...tzOpt });
  const timePart = d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    ...tzOpt,
  });
  return `${datePart}, ${timePart}`;
}

// Wiki artwork is served as full-size illustrations (2400×1700). The timeline
// only paints a ~112×80 silhouette, and decoding 4 megapixels per card during
// a drag is what caused the remaining stutter. Ask WikiTide for a small
// thumbnail instead (the full-res original is still used by the details modal).
function wikiArtworkThumb(url: string, width = 320): string {
  const match = url.match(
    /^(https:\/\/static\.wikitide\.net\/[^/]+\/)([0-9a-f])\/([0-9a-f]{2})\/([^/?#]+)$/
  );
  if (!match) return url;
  const [, base, a, ab, file] = match;
  return `${base}thumb/${a}/${ab}/${file}/${width}px-${file}`;
}

// Color theme classes (module scope so they are not re-allocated per item per render).
const COLOR_STYLES: Record<string, { card: string; badge: string; badgeText: string }> = {
  purple: {
    card: 'border-teal-300 border-l-[3px] border-l-teal-500 bg-teal-50 text-teal-900 hover:border-teal-400',
    badge: 'bg-teal-100 text-teal-800 border-teal-300',
    badgeText: 'text-teal-700',
  },
  amber: {
    card: 'border-amber-300 border-l-[3px] border-l-amber-500 bg-amber-50 text-amber-900 hover:border-amber-400',
    badge: 'bg-amber-100 text-amber-800 border-amber-300',
    badgeText: 'text-amber-700',
  },
  blue: {
    card: 'border-sky-300 border-l-[3px] border-l-sky-500 bg-sky-50 text-sky-900 hover:border-sky-400',
    badge: 'bg-sky-100 text-sky-800 border-sky-300',
    badgeText: 'text-sky-700',
  },
  rose: {
    card: 'border-rose-300 border-l-[3px] border-l-rose-500 bg-rose-50 text-rose-900 hover:border-rose-400',
    badge: 'bg-rose-100 text-rose-700 border-rose-300',
    badgeText: 'text-rose-600',
  },
  emerald: {
    card: 'border-emerald-300 border-l-[3px] border-l-emerald-500 bg-emerald-50 text-emerald-900 hover:border-emerald-400',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    badgeText: 'text-emerald-700',
  },
  orange: {
    card: 'border-orange-300 border-l-[3px] border-l-orange-500 bg-orange-50 text-orange-900 hover:border-orange-400',
    badge: 'bg-orange-100 text-orange-800 border-orange-300',
    badgeText: 'text-orange-700',
  },
  indigo: {
    card: 'border-slate-300 border-l-[3px] border-l-slate-500 bg-slate-100 text-slate-900 hover:border-slate-400',
    badge: 'bg-slate-200 text-slate-800 border-slate-300',
    badgeText: 'text-slate-700',
  },
};

interface TimelineCardProps {
  item: RoadmapItem;
  left: number;
  width: number;
  top: number;
  isOngoing: boolean;
  isSelected: boolean;
  stickyInset: number;
  timezone: RoadmapTimezone;
}

const TimelineCard = memo(function TimelineCard({
  item,
  left,
  width,
  top,
  isOngoing,
  isSelected,
  stickyInset,
  timezone,
}: TimelineCardProps) {
  const colorStyles = COLOR_STYLES[item.colorTheme];

  return (
    <div
      data-roadmap-item={item.id}
      data-ongoing={isOngoing || undefined}
      role="group"
      aria-label={`${item.title}${isOngoing ? ', active' : ''}`}
      tabIndex={0}
      className={cn(
        // `overflow-clip` (not `overflow-hidden`) is deliberate: it clips the card
        // artwork exactly the same way but does not create a scroll container, so
        // the native `position: sticky` content below still tracks the timeline
        // scrollport instead of the card itself.
        'absolute scroll-mt-20 rounded-xl border px-2.5 py-1 flex items-center overflow-clip group select-none transition-[border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500',
        colorStyles.card,
        isSelected ? 'ring-2 ring-amber-500 ring-inset' : isOngoing && 'ring-1 ring-slate-900/10 dark:ring-white/20'
      )}
      style={{ left: `${left}px`, width: `${width}px`, top: `${top}px`, height: `${LANE_HEIGHT - 6}px` }}
    >
      {/* Background Artwork Silhouette */}
      {(item.artworkUrl || item.imageUrl) && (
        <img
          src={item.artworkUrl ? wikiArtworkThumb(item.artworkUrl) : item.imageUrl}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className={cn(
            "absolute -right-2 -bottom-2 pointer-events-none rounded-xl blur-[0.3px] transition-opacity",
            item.bannerType === 'disc'
              ? "h-20 w-28 object-cover object-center opacity-30 group-hover:opacity-50"
              : "h-20 w-20 object-cover opacity-25 group-hover:opacity-40"
          )}
          style={{ maskImage: 'linear-gradient(to right, transparent, black 60%)' }}
        />
      )}

      {/* Card Content Left (Native sticky avatar/disc, text, and badges).
          CSS `position: sticky` is resolved by the browser alongside the scroll
          offset, so there is no JS/CSS-var lag for the content to vibrate against. */}
      <div
        className="sticky flex items-center gap-2.5 min-w-0 z-10 pointer-events-none"
        style={{ left: stickyInset }}
      >
        {/* Avatar / Disc / Icon */}
        {(item.imageUrl || item.bannerTabUrl) ? (
          item.bannerType === 'disc' ? (
            <div className="relative size-[52px] shrink-0 flex items-center justify-center">
              <img
                src={item.imageUrl || item.bannerTabUrl}
                alt={item.characterName || item.discName || item.title}
                loading="lazy"
                decoding="async"
                draggable={false}
                referrerPolicy="no-referrer"
                className="size-full object-contain drop-shadow"
                onError={(e) => {
                  const img = e.target as HTMLImageElement;
                  if (item.bannerTabUrl && img.src !== item.bannerTabUrl) {
                    img.src = item.bannerTabUrl;
                  } else {
                    img.style.display = 'none';
                  }
                }}
              />
              {item.element && (
                <div className="absolute -bottom-0.5 -right-0.5 size-3.5 drop-shadow">
                  <img
                    src={`/ss-element/${item.element}.webp`}
                    alt={item.element}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="size-full object-contain"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="relative size-10 rounded-lg overflow-hidden border border-white/20 bg-black/40 shrink-0 shadow">
              <img
                src={item.imageUrl}
                alt={item.characterName || item.discName || item.title}
                loading="lazy"
                decoding="async"
                draggable={false}
                className="size-full object-cover"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              {item.element && (
                <div className="absolute top-0.5 left-0.5 size-3">
                  <img
                    src={`/ss-element/${item.element}.webp`}
                    alt={item.element}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="size-full object-contain"
                  />
                </div>
              )}
            </div>
          )
        ) : null}

        {/* Info Text */}
        <div className="flex flex-col min-w-0">
          {/* Badges Row */}
          <div className="flex items-center gap-1.5 flex-nowrap">
            {item.badge && (item.badge !== 'New' || isOngoing) && (
              <span
                className={cn(
                  'text-[11px] font-bold shrink-0',
                  item.category === 'bossBlitz' || item.category === 'events' || item.category === 'cataclysm'
                    ? colorStyles.badgeText
                    : cn('px-1.5 py-0.2 rounded border', colorStyles.badge)
                )}
              >
                {item.badge}
              </span>
            )}
            {isOngoing && (
              <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
            )}
            {item.bossWeakness && item.bossWeakness.length > 0 && width > 180 && (
              <div className="hidden sm:flex items-center gap-1 shrink-0 ml-0.5">
                {item.bossWeakness.map((elem) => (
                  <img
                    key={elem}
                    src={`/ss-element/${elem}.webp`}
                    alt={elem}
                    draggable={false}
                    title={`Weak to ${elem}`}
                    className="size-3.5 object-contain drop-shadow"
                  />
                ))}
              </div>
            )}
          </div>

          {/* Title */}
          <span className="font-bold text-xs truncate leading-tight mt-0.5">
            {item.title}
          </span>

          {/* Date range subtitle */}
          <span className="text-[11px] opacity-80 tabular-nums truncate mt-0.5">
            {formatDateRangeShort(item.startDate, item.endDate, timezone)}
          </span>
        </div>
      </div>
    </div>
  );
});

interface MainStoryPinProps {
  item: RoadmapItem;
  left: number;
  top: number;
  isSelected: boolean;
  timezone: RoadmapTimezone;
}

const MainStoryPin = memo(function MainStoryPin({ item, left, top, timezone, isSelected }: MainStoryPinProps) {
  return (
    <div
      data-roadmap-item={item.id}
      role="group"
      aria-label={item.title}
      tabIndex={0}
      className={cn(
        'absolute scroll-mt-20 flex items-start gap-2.5 select-none transition-colors duration-150 z-10 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500',
        isSelected && 'rounded-sm ring-2 ring-amber-500'
      )}
      style={{ left: `${left}px`, top: `${top}px` }}
    >
      {/* Circle dot marker */}
      <div className="relative mt-0.5 shrink-0">
        <span className="block size-2.5 rounded-full bg-sky-600 dark:bg-sky-400 transition-transform group-hover:scale-125" />
      </div>

      {/* Stacked text */}
      <div className="flex flex-col min-w-0">
        <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 leading-none">
          Story release
        </span>
        <div className="flex items-center gap-1.5 mt-1">
          <span className="text-xs font-bold text-slate-900 whitespace-nowrap leading-snug group-hover:text-sky-800 transition-colors">
            {item.title}
          </span>
          {item.wikiUrl && (
            <a
              href={item.wikiUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-slate-400 hover:text-slate-700 transition-colors shrink-0"
              title="View on Miraheze Wiki"
            >
              <ExternalLink className="size-2.5" />
            </a>
          )}
        </div>
        <span className="text-[11px] text-sky-700/90 tabular-nums whitespace-nowrap leading-none mt-1">
          {formatMilestoneDate(item.startDate, timezone)}
        </span>
      </div>
    </div>
  );
});

export function RoadmapTimeline() {
  const [dayWidth, setDayWidth] = useState<number>(32);
  const [hiddenCategories, setHiddenCategories] = useState<RoadmapCategoryKey[]>([]);
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState<boolean>(false);
  const categoryMenuRef = useRef<HTMLDivElement>(null);
  const categoryTriggerRef = useRef<HTMLButtonElement>(null);
  const menuFocusIndex = useRef(0);
  const categoryMenuId = useId();
  const [compactViewport, setCompactViewport] = useState<boolean | null>(null);
  const [preferredView, setPreferredView] = useState<RoadmapView | null>(null);
  const view = preferredView ?? (compactViewport === null ? null : compactViewport ? 'agenda' : 'timeline');
  const sidebarWidth = compactViewport ? COMPACT_SIDEBAR_WIDTH : DESKTOP_SIDEBAR_WIDTH;
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [jumpRequest, setJumpRequest] = useState<TimelineJump | null>(null);
  const jumpedItemId = jumpRequest?.kind === 'result' ? jumpRequest.item.id : null;

  // Pointer drag-to-pan & viewport virtualization state & refs
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [scrollAnchor, setScrollAnchor] = useState<number>(0);
  const scrollAnchorRef = useRef<number>(0);
  const [viewportWidth, setViewportWidth] = useState<number>(0);
  const activePointerIdRef = useRef<number | null>(null);
  const dragStartXRef = useRef<number>(0);
  const dragScrollLeftRef = useRef<number>(0);
  const dragMaxScrollRef = useRef<number>(0);
  const dragAnchorStepRef = useRef<number>(600);
  const hasDraggedRef = useRef<boolean>(false);

  // Timezone display mode: 'server' (UTC-7) or 'local' (User device local time)
  const [timezone, setTimezone] = useState<RoadmapTimezone>('server');

  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)');
    const updateViewport = () => setCompactViewport(!desktop.matches);
    updateViewport();
    desktop.addEventListener('change', updateViewport);
    try {
      const savedTz = localStorage.getItem('sstt_roadmap_tz') as RoadmapTimezone | null;
      if (savedTz === 'server' || savedTz === 'local') {
        setTimezone(savedTz);
      }
    } catch {}
    return () => desktop.removeEventListener('change', updateViewport);
  }, []);

  const handleTimezoneChange = (tz: RoadmapTimezone) => {
    setTimezone(tz);
    try {
      localStorage.setItem('sstt_roadmap_tz', tz);
    } catch {}
  };

  const allRoadmapItems = useMemo(() => getMergedRoadmapItems(), []);
  const popupId = useId();
  const [popup, setPopup] = useState<{ item: RoadmapItem; shop?: RoadmapItem; anchor: HTMLElement; x?: number } | null>(null);
  const popupMode = useRef<'hover' | 'focus' | 'touch' | null>(null);
  const popupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopPopupTimer = useCallback(() => {
    if (popupTimer.current !== null) clearTimeout(popupTimer.current);
    popupTimer.current = null;
  }, []);
  const hidePopup = useCallback(() => {
    stopPopupTimer();
    popupMode.current = null;
    setPopup(null);
  }, [stopPopupTimer]);
  const delayHidePopup = useCallback(() => {
    if (popupMode.current !== 'hover') return;
    stopPopupTimer();
    popupTimer.current = setTimeout(hidePopup, 150);
  }, [hidePopup, stopPopupTimer]);
  const byPopupId = useMemo(() => new Map(allRoadmapItems.map((item) => [item.id, item])), [allRoadmapItems]);
  const popupShops = useMemo(() => new Map(buildRoadmapTimelineEntries(allRoadmapItems)
    .filter((entry) => entry.shop).map((entry) => [entry.item.id, entry.shop])), [allRoadmapItems]);
  const popupTarget = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return null;
    return target.closest<HTMLElement>('[data-roadmap-portion], [data-roadmap-item]');
  };
  const showPopup = (anchor: HTMLElement, mode: 'hover' | 'focus' | 'touch', x?: number) => {
    const target = popupTarget(anchor);
    const id = target?.dataset.roadmapPortion ?? target?.dataset.roadmapItem;
    const item = id && byPopupId.get(id);
    if (!item) return;
    stopPopupTimer();
    popupMode.current = mode;
    setPopup({ item, shop: popupShops.get(item.id), anchor, x });
  };

  useEffect(() => stopPopupTimer, [stopPopupTimer]);
  useEffect(() => {
    if (!popup) return;
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') hidePopup(); };
    const outside = (e: PointerEvent) => {
      const target = e.target;
      if (!(target instanceof Node) || (!popup.anchor.contains(target) && !document.getElementById(popupId)?.contains(target))) hidePopup();
    };
    window.addEventListener('keydown', escape);
    window.addEventListener('pointerdown', outside, true);
    return () => {
      window.removeEventListener('keydown', escape);
      window.removeEventListener('pointerdown', outside, true);
    };
  }, [popup, popupId, hidePopup]);


  useEffect(() => {
    const transitions = allRoadmapItems.flatMap((item) => [
      Date.parse(item.startDate),
      Date.parse(item.endDate) + 1,
    ]).filter(Number.isFinite).sort((a, b) => a - b);
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      const wallTime = new Date();
      const nowMs = wallTime.getTime();
      const nextTransition = transitions.find((time) => time > nowMs) ?? Infinity;
      setNow(wallTime);
      // Align the clock to minutes, but never wait past a start or inclusive cutoff.
      timer = setTimeout(refresh, Math.min(60_000 - (nowMs % 60_000), nextTransition - nowMs));
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [allRoadmapItems]);

  const lastScheduledEnd = useMemo(() => {
    let latest: number | null = null;
    for (const item of allRoadmapItems) {
      const end = Date.parse(item.endDate);
      if (Number.isFinite(end) && (latest === null || end > latest)) latest = end;
    }
    return latest;
  }, [allRoadmapItems]);
  const rangeStartMs = timezone === 'server'
    ? Date.parse('2025-10-15T00:00:00-07:00')
    : new Date(2025, 9, 15).getTime();
  const nowMs = now?.getTime() ?? RANGE_START.getTime();
  const rangeEndMs = getRoadmapRangeEnd(nowMs, lastScheduledEnd);

  const totalDays = useMemo(() => {
    return Math.ceil((rangeEndMs - rangeStartMs) / DAY_MS);
  }, [rangeStartMs, rangeEndMs]);

  const totalTimelineWidth = totalDays * dayWidth;

  const dateToX = useCallback(
    (date: Date | string): number => {
      const t = typeof date === 'string' ? new Date(date).getTime() : date.getTime();
      return ((t - rangeStartMs) / DAY_MS) * dayWidth;
    },
    [rangeStartMs, dayWidth]
  );

  const todayX = now ? dateToX(now) : null;

  const positionTimeline = useCallback((left: number) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollLeft = Math.max(0, left);
    scrollAnchorRef.current = container.scrollLeft;
    setScrollAnchor(container.scrollLeft);
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    // The sticky content is now handled natively by CSS, so scrolling only has
    // to re-anchor the virtualization window once it drifts far enough. A small
    // step keeps each new batch of mounting cards cheap (short commit, no jank).
    if (Math.abs(el.scrollLeft - scrollAnchorRef.current) > el.clientWidth * 0.5) {
      scrollAnchorRef.current = el.scrollLeft;
      setScrollAnchor(el.scrollLeft);
    }
  }, []);

  const getCategoryOptions = () => Array.from(
    categoryMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemcheckbox"]') ?? []
  );

  useLayoutEffect(() => {
    if (isCategoryMenuOpen) getCategoryOptions().at(menuFocusIndex.current)?.focus();
  }, [isCategoryMenuOpen]);

  // Close category dropdown on outside click or Escape. Only Escape returns focus.
  useEffect(() => {
    if (!isCategoryMenuOpen) return;
    const handlePointerDownOutside = (e: PointerEvent) => {
      if (categoryMenuRef.current && !categoryMenuRef.current.contains(e.target as Node)) {
        setIsCategoryMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      categoryTriggerRef.current?.focus();
      setIsCategoryMenuOpen(false);
    };
    window.addEventListener('pointerdown', handlePointerDownOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDownOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCategoryMenuOpen]);

  const toggleCategoryVisibility = (key: RoadmapCategoryKey) => {
    setHiddenCategories((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
    setJumpRequest(null);
  };

  // Dragging event handlers
  const touchStart = useRef<{ x: number; y: number; anchor: HTMLElement | null } | null>(null);
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.pointerType === 'mouse' && e.button !== 0) || activePointerIdRef.current !== null || !scrollContainerRef.current) return;
    if (e.target instanceof Element && e.target.closest('a, button')) return;
    activePointerIdRef.current = e.pointerId;
    touchStart.current = e.pointerType === 'touch' ? { x: e.clientX, y: e.clientY, anchor: popupTarget(e.target) } : null;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartXRef.current = e.clientX;
    const container = scrollContainerRef.current;
    dragScrollLeftRef.current = container.scrollLeft;
    // Cache the scroll bounds once per gesture: reading them on every
    // pointermove would force a synchronous layout on each frame.
    dragMaxScrollRef.current = Math.max(0, container.scrollWidth - container.clientWidth);
    dragAnchorStepRef.current = container.clientWidth * 0.5;
    hasDraggedRef.current = false;
    container.style.cursor = 'grabbing';
    container.style.userSelect = 'none';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !scrollContainerRef.current) return;
    const deltaX = e.clientX - dragStartXRef.current;
    if (!hasDraggedRef.current && Math.abs(deltaX) > 3) {
      hasDraggedRef.current = true;
    }
    const container = scrollContainerRef.current;
    const nextScroll = Math.min(
      dragMaxScrollRef.current,
      Math.max(0, dragScrollLeftRef.current - deltaX)
    );

    // Write the scroll position directly. The sticky card content is native CSS
    // sticky, so it follows this scroll without a second per-frame style pass.
    container.scrollLeft = nextScroll;

    if (Math.abs(nextScroll - scrollAnchorRef.current) > dragAnchorStepRef.current) {
      scrollAnchorRef.current = nextScroll;
      setScrollAnchor(nextScroll);
    }
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    const tap = touchStart.current;
    touchStart.current = null;
    if (e.type === 'pointerup' && tap?.anchor && !hasDraggedRef.current && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8) {
      showPopup(tap.anchor, 'touch', e.clientX);
    }
    if (scrollContainerRef.current) {
      scrollContainerRef.current.style.cursor = '';
      scrollContainerRef.current.style.userSelect = '';
    }
  };

  // Global mouse up & move listeners to maintain drag gesture across elements
  useEffect(() => {
    const handleWindowBlur = () => {
      activePointerIdRef.current = null;
      if (scrollContainerRef.current) {
        scrollContainerRef.current.style.cursor = '';
        scrollContainerRef.current.style.userSelect = '';
      }
    };
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, []);

  // Jump to today / active
  const handleJumpToToday = () => {
    setSearchQuery('');
    setJumpRequest({ kind: 'today' });
  };

  const handleJumpToResult = (item: RoadmapItem) => {
    setPreferredView('timeline');
    setJumpRequest({ kind: 'result', item });
  };

  const handleJumpToLaunch = () => setJumpRequest({ kind: 'launch' });

  // Zoom in / out while keeping the current focal point centered
  const handleZoom = (delta: number) => {
    const prevDayWidth = dayWidth;
    const nextDayWidth = Math.min(60, Math.max(18, prevDayWidth + delta));
    if (nextDayWidth === prevDayWidth) return;

    const container = scrollContainerRef.current;
    if (container) {
      const currentCenter = container.scrollLeft + (container.clientWidth - sidebarWidth) / 2;
      const centerDay = currentCenter / prevDayWidth;
      pendingZoomCenterRef.current = { centerDay };
    }

    setDayWidth(nextDayWidth);
  };

  // Center only when the visible grid is measured. A hidden phone timeline has no scroll width.
  const hasCenteredOnMountRef = useRef<boolean>(false);
  const appliedJumpRef = useRef<TimelineJump | null>(null);
  const pendingZoomCenterRef = useRef<{ centerDay: number } | null>(null);

  useLayoutEffect(() => {
    if (!pendingZoomCenterRef.current || !scrollContainerRef.current) return;
    const { centerDay } = pendingZoomCenterRef.current;
    pendingZoomCenterRef.current = null;
    const container = scrollContainerRef.current;
    positionTimeline(centerDay * dayWidth - (container.clientWidth - sidebarWidth) / 2);
  }, [dayWidth, positionTimeline, sidebarWidth]);

  useLayoutEffect(() => {
    if (view !== 'timeline') return;
    const el = scrollContainerRef.current;
    if (!el) return;
    const measure = () => setViewportWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view]);

  const virtualViewportWidth = viewportWidth || 1200;
  const windowStart = scrollAnchor - virtualViewportWidth;
  const windowEnd = scrollAnchor + virtualViewportWidth * 2;

  // Precompute the full day grid once per zoom level (no Date allocation per frame).
  const allDays = useMemo(() => {
    const out: { x: number; dayNum: number; isWeekend: boolean }[] = new Array(totalDays);
    for (let i = 0; i < totalDays; i++) {
      let dayNum: number;
      let isWeekend: boolean;
      if (timezone === 'server') {
        const d = new Date(rangeStartMs + i * DAY_MS);
        dayNum = Number(d.toLocaleString('en-US', { day: 'numeric', timeZone: 'America/Phoenix' }));
        const dayStr = d.toLocaleString('en-US', { weekday: 'short', timeZone: 'America/Phoenix' });
        isWeekend = dayStr === 'Sat' || dayStr === 'Sun';
      } else {
        const d = new Date(2025, 9, 15 + i);
        dayNum = d.getDate();
        const dow = d.getDay();
        isWeekend = dow === 0 || dow === 6;
      }
      out[i] = {
        x: i * dayWidth,
        dayNum,
        isWeekend,
      };
    }
    return out;
  }, [rangeStartMs, totalDays, dayWidth, timezone]);

  // Slice of visible calendar days inside the viewport window
  const visibleCalendarDays = useMemo(() => {
    const first = Math.max(0, Math.floor(windowStart / dayWidth));
    const last = Math.min(totalDays, Math.ceil(windowEnd / dayWidth));
    return first >= last ? EMPTY_DAYS : allDays.slice(first, last);
  }, [allDays, windowStart, windowEnd, dayWidth, totalDays]);

  // Generate calendar months for top header
  const calendarMonths = useMemo(() => {
    const list: { key: string; label: string; left: number; width: number }[] = [];
    const tzOpt: Intl.DateTimeFormatOptions = timezone === 'server' ? { timeZone: 'America/Phoenix' } : {};

    let y = 2025;
    let m = 9; // Oct (0-indexed)
    while (true) {
      const curMonthStart =
        timezone === 'server'
          ? new Date(`${y}-${String(m + 1).padStart(2, '0')}-01T00:00:00-07:00`)
          : new Date(y, m, 1, 0, 0, 0, 0);

      const nextM = m === 11 ? 0 : m + 1;
      const nextY = m === 11 ? y + 1 : y;
      const nextMonthStart =
        timezone === 'server'
          ? new Date(`${nextY}-${String(nextM + 1).padStart(2, '0')}-01T00:00:00-07:00`)
          : new Date(nextY, nextM, 1, 0, 0, 0, 0);

      const left = dateToX(curMonthStart);
      if (curMonthStart.getTime() >= rangeEndMs) break;
      const width = dateToX(new Date(Math.min(nextMonthStart.getTime(), rangeEndMs))) - left;

      if (width > 0) {
        list.push({
          key: `${y}-${m}`,
          label: curMonthStart.toLocaleString('en-US', { month: 'long', year: 'numeric', ...tzOpt }),
          left,
          width,
        });
      }

      m = nextM;
      y = nextY;
    }
    return list;
  }, [timezone, dateToX, rangeEndMs]);

  // Filter items
  const filteredItems = useMemo(() => getRoadmapSearchResults(
    allRoadmapItems.filter((item) => !hiddenCategories.includes(item.category)),
    searchQuery,
  ), [allRoadmapItems, hiddenCategories, searchQuery]);
  const isSearching = searchQuery.trim().length > 0;
  const resultDateFormatter = useMemo(() => new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    ...(timezone === 'server' ? { timeZone: 'America/Phoenix' } : {}),
  }), [timezone]);

  // Group items by category and compute lane packing
  const timelineEntries = useMemo(() => buildRoadmapTimelineEntries(filteredItems, allRoadmapItems), [filteredItems, allRoadmapItems]);
  const categoryRows = useMemo(() => {
    return ROADMAP_CATEGORIES.filter((cat) => !hiddenCategories.includes(cat.key)).map((cat) => {
      const entries = timelineEntries.filter(({ item }) => item.category === cat.key);
      const isMainStory = cat.key === 'mainStory';
      const { lanes, laneCount } = packIntoLanes(
        entries.map(({ item, endDate }) => ({ ...item, endDate })), isMainStory, dayWidth,
      );
      const rowHeight = isMainStory
        ? Math.max(1, laneCount) * 54 + 18
        : laneCount * LANE_HEIGHT + 14;

      return {
        category: cat,
        entries,
        count: filteredItems.filter((item) => item.category === cat.key).length,
        lanes,
        rowHeight,
        isMainStory,
      };
    });
  }, [timelineEntries, filteredItems, hiddenCategories, dayWidth]);

  const selectedEntry = useMemo(() => timelineEntries.find(({ item, companion, shop }) =>
    item.id === jumpedItemId || companion?.id === jumpedItemId || shop?.id === jumpedItemId,
  ), [timelineEntries, jumpedItemId]);

  useLayoutEffect(() => {
    const port = scrollContainerRef.current;
    if (view !== 'timeline' || todayX === null || !port || port.clientWidth <= sidebarWidth) return;
    if (port.clientWidth !== viewportWidth) return;
    const centerToday = () => positionTimeline(todayX - (port.clientWidth - sidebarWidth) / 2);

    if (jumpRequest && jumpRequest !== appliedJumpRef.current) {
      if (jumpRequest.kind === 'result') {
        if (!selectedEntry) return;
        const card = port.querySelector<HTMLElement>(`[data-roadmap-item="${CSS.escape(selectedEntry.item.id)}"]`);
        if (!card) return;
        const resultId = jumpRequest.item.id;
        const portion = card.querySelector<HTMLElement>(`[data-roadmap-portion="${CSS.escape(resultId)}"]`);
        const isShopMatch = selectedEntry.shop?.id === resultId;
        const positionDate = isShopMatch ? selectedEntry.item.startDate : jumpRequest.item.startDate;
        const left = dateToX(positionDate) - 10;
        positionTimeline(left);
        const target = portion ?? card;
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        // A long card can make scrollIntoView try to show a different date.
        positionTimeline(left);
        target.focus({ preventScroll: true });
      } else if (jumpRequest.kind === 'launch') {
        positionTimeline(0);
      } else {
        centerToday();
      }
      appliedJumpRef.current = jumpRequest;
      hasCenteredOnMountRef.current = true;
    } else if (!hasCenteredOnMountRef.current) {
      centerToday();
      hasCenteredOnMountRef.current = true;
    }
  }, [dateToX, jumpRequest, positionTimeline, selectedEntry, sidebarWidth, todayX, view, viewportWidth]);

  const categoryLabel = (category: (typeof ROADMAP_CATEGORIES)[number]) =>
    category.key === 'banners' ? 'Recruitment' : category.label.split('(')[0].trim();
  const timelineDisplay = view === 'timeline' ? 'flex' : view === null ? 'hidden md:flex' : 'hidden';

  return (
    <div className="flex flex-col gap-5 w-full">
      {/* Top Toolbar: Filters, Search, Zoom, Jump Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 sm:p-3.5 rounded-xl border border-border bg-surface-card">
        <div className="flex min-w-0 items-center gap-2.5 flex-1 max-w-xl">
          {/* Categories Dropdown Menu (matching exam.png) */}
          <div
            ref={categoryMenuRef}
            className="relative shrink-0"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setIsCategoryMenuOpen(false);
            }}
          >
            <button
              ref={categoryTriggerRef}
              type="button"
              onClick={() => {
                menuFocusIndex.current = 0;
                setIsCategoryMenuOpen((value) => !value);
              }}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
                e.preventDefault();
                menuFocusIndex.current = e.key === 'ArrowUp' ? -1 : 0;
                if (isCategoryMenuOpen) getCategoryOptions().at(menuFocusIndex.current)?.focus();
                else setIsCategoryMenuOpen(true);
              }}
              aria-expanded={isCategoryMenuOpen}
              aria-haspopup="menu"
              aria-controls={isCategoryMenuOpen ? categoryMenuId : undefined}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border border-border bg-base text-slate-900 hover:bg-surface-hover hover:border-border-hover"
            >
              <Filter className="size-3.5 text-slate-700" aria-hidden="true" />
              <span>Categories</span>
              {hiddenCategories.length > 0 && (
                <span className="text-[11px] text-slate-600">
                  ({ROADMAP_CATEGORIES.length - hiddenCategories.length}/{ROADMAP_CATEGORIES.length})
                </span>
              )}
            </button>

            {isCategoryMenuOpen && (
              <div
                id={categoryMenuId}
                role="menu"
                aria-label="Visible roadmap categories"
                onKeyDown={(e) => {
                  const options = getCategoryOptions();
                  const currentIndex = options.indexOf(document.activeElement as HTMLButtonElement);
                  let next: number;
                  if (e.key === 'ArrowDown') next = (currentIndex + 1) % options.length;
                  else if (e.key === 'ArrowUp') next = (currentIndex - 1 + options.length) % options.length;
                  else if (e.key === 'Home') next = 0;
                  else if (e.key === 'End') next = options.length - 1;
                  else return;
                  e.preventDefault();
                  options[next]?.focus();
                }}
                className="absolute left-0 top-full mt-1.5 z-50 min-w-[230px] rounded-xl border border-border bg-surface-card p-1.5 shadow-2xl flex flex-col gap-0.5"
              >
                {ROADMAP_CATEGORIES.map((cat) => {
                  const isChecked = !hiddenCategories.includes(cat.key);
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={isChecked}
                      tabIndex={-1}
                      onClick={() => toggleCategoryVisibility(cat.key)}
                      className="flex items-center gap-2.5 w-full px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-900 hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 transition-colors cursor-pointer text-left"
                    >
                      <span className="size-4 flex items-center justify-center shrink-0">
                        {isChecked && <Check className="size-3.5 text-slate-900 stroke-[2.5]" aria-hidden="true" />}
                      </span>
                      <span className={cn('size-2.5 rounded-full shrink-0', cat.dotColor)} />
                      <span className="truncate">{categoryLabel(cat)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Search Input */}
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-600" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search schedule"
              aria-label="Search banners, bosses, events"
              disabled={compactViewport === null}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setJumpRequest(null);
              }}
              className="w-full bg-base border border-border rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none transition-colors"
            />
          </div>
        </div>

        {/* Right Toolbar Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <div role="group" aria-label="Schedule view" className="flex items-center rounded-md border border-border bg-base p-0.5">
            {(['agenda', 'timeline'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={view === mode}
                onClick={() => setPreferredView(mode)}
                className={cn(
                  'rounded px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-amber-400',
                  view === mode ? 'bg-amber-500 text-slate-950' : 'text-slate-600 hover:text-slate-900',
                  view === null && (mode === 'agenda' ? 'bg-amber-500 text-slate-950 md:bg-transparent md:text-slate-600' : 'md:bg-amber-500 md:text-slate-950'),
                )}
              >
                {mode === 'agenda' ? 'Agenda' : 'Timeline'}
              </button>
            ))}
          </div>

          {/* Timezone Switch: UTC-7 (Server) vs Local */}
          <div role="group" aria-label="Schedule time zone" className="flex items-center rounded-md border border-border bg-base p-[2px] text-[11px]">
            <button
              type="button"
              onClick={() => handleTimezoneChange('server')}
              aria-pressed={timezone === 'server'}
              className={cn(
                'px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer leading-tight',
                timezone === 'server'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
              title="Game Server Time (UTC-7)"
            >
              UTC-7
            </button>
            <button
              type="button"
              onClick={() => handleTimezoneChange('local')}
              aria-pressed={timezone === 'local'}
              className={cn(
                'px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer leading-tight',
                timezone === 'local'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
              title="Your Device Local Time"
            >
              Local
            </button>
          </div>

          <div className={cn('min-w-0 flex-wrap items-center gap-2', timelineDisplay)}>
          {/* Drag Hint */}
          <span className="hidden xl:inline-flex items-center gap-1.5 text-xs text-slate-500 select-none">
            <Move className="size-3 shrink-0" aria-hidden="true" />
            <span>Drag to pan</span>
          </span>

          {/* Zoom controls */}
          <div className="flex items-center rounded-lg border border-border bg-base p-0.5 text-xs">
            <button
              type="button"
              onClick={() => handleZoom(-6)}
              disabled={dayWidth <= 18}
              aria-label="Zoom Out"
              className="p-1.5 rounded text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              title="Zoom Out"
            >
              <ZoomOut className="size-3.5" aria-hidden="true" />
            </button>
            <span className="px-2 tabular-nums text-xs font-semibold text-slate-600">
              {dayWidth}px
            </span>
            <button
              type="button"
              onClick={() => handleZoom(6)}
              disabled={dayWidth >= 60}
              aria-label="Zoom In"
              className="p-1.5 rounded text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              title="Zoom In"
            >
              <ZoomIn className="size-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Jump to Launch (Chitose Debut) */}
          <button
            type="button"
            onClick={handleJumpToLaunch}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-base text-amber-700 border border-amber-500/30 hover:bg-surface-hover text-xs font-semibold transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            title="Jump to Game Launch (Oct 19, 2025)"
          >
            <span>Launch (Oct '25)</span>
          </button>

          {/* Jump to Active / Today */}
          <button
            type="button"
            onClick={handleJumpToToday}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 border border-amber-600 hover:bg-amber-600 text-xs font-semibold transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            title="Jump to Today"
          >
            <span>Jump to Active</span>
          </button>
          </div>
        </div>
      </div>

      {isSearching ? (
        <section aria-label="Schedule search results" className="rounded-xl border border-border bg-surface-card p-3">
          <p role="status" className="text-sm font-medium">
            {filteredItems.length === 0
              ? 'No matching events in the selected categories.'
              : `${filteredItems.length} ${filteredItems.length === 1 ? 'match' : 'matches'} · Select a result to find it on the timeline.`}
          </p>
          {filteredItems.length > 0 && (
            <ul className="mt-2 max-h-40 overflow-y-auto overscroll-contain divide-y divide-border-subtle">
              {filteredItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={jumpedItemId === item.id ? 'true' : undefined}
                    onClick={() => handleJumpToResult(item)}
                    className={cn(
                      'flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-sm px-2 py-2 text-left text-xs hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400',
                      jumpedItemId === item.id && 'bg-amber-500/10',
                    )}
                  >
                    <span className="font-semibold">{item.title}</span>
                    <span className="text-slate-600">
                      {resultDateFormatter.formatRange(new Date(item.startDate), new Date(item.endDate))}
                      <span className="ml-3 font-medium text-amber-700">Jump to date</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : view === 'timeline' && now && (lastScheduledEnd === null || nowMs > lastScheduledEnd) && (
        <p className="rounded-lg border border-border bg-surface-card p-3 text-sm text-slate-600">
          No current or upcoming events are in the roadmap data yet. Past events are still searchable.
        </p>
      )}

      <section className={view === 'timeline' ? 'hidden' : view === null ? 'md:hidden' : undefined}>
        <RoadmapAgenda items={filteredItems} now={now} timezone={timezone} onJumpToItem={handleJumpToResult} />
      </section>

      {popup && view === 'timeline' && (
        <RoadmapPopup key={popup.item.id} popup={popup} timezone={timezone} id={popupId}
          onEnter={stopPopupTimer} onLeave={delayHidePopup} onHide={hidePopup} />
      )}

      {/* Main Timeline Viewport Container */}
      <div className={cn('relative isolate z-10 rounded-xl border border-border bg-base overflow-hidden flex-col', timelineDisplay)}>
        {/* Scrollable Container with Pointer Drag Panning */}
        <div
          ref={scrollContainerRef}
          role="region"
          aria-label="Schedule timeline. Use Left and Right arrow keys to pan."
          tabIndex={0}
          onScroll={handleScroll}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
            e.preventDefault();
            positionTimeline(e.currentTarget.scrollLeft + (e.key === 'ArrowLeft' ? -1 : 1) * dayWidth * 3);
          }}
          data-roadmap-scrollport
          onPointerOver={(e) => {
            if (e.pointerType === 'touch' || e.buttons !== 0) return;
            const target = popupTarget(e.target);
            if (target && (target !== popupTarget(e.relatedTarget) || popupMode.current === null)) {
              showPopup(target, 'hover', e.clientX);
            }
          }}
          onPointerOut={(e) => {
            if (popupTarget(e.target) !== popupTarget(e.relatedTarget)) delayHidePopup();
          }}
          onFocus={(e) => {
            const target = popupTarget(e.target);
            if (target) showPopup(e.target, 'focus');
          }}
          onBlur={(e) => {
            if (popupMode.current === 'focus' && !popupTarget(e.relatedTarget)) hidePopup();
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointerDrag}
          onPointerCancel={finishPointerDrag}
          onLostPointerCapture={finishPointerDrag}
          onDragStart={(e) => e.preventDefault()}
          className="relative overflow-x-auto overflow-y-hidden [overflow-anchor:none] select-none touch-pan-y overscroll-x-contain scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent cursor-grab active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400"
          style={{ minHeight: '480px' }}
        >
          <div
            className="relative flex"
            style={{ width: totalTimelineWidth + sidebarWidth }}
          >
            {/* Sticky Left Sidebar with Category Labels */}
            <div
              className="sticky left-0 top-0 bottom-0 z-30 w-44 shrink-0 bg-surface-subtle border-r border-border flex flex-col"
              style={{ width: sidebarWidth }}
            >
              {/* Top Corner Box (Timezone indicator) */}
              <div
                className="flex items-center justify-between px-2 sm:px-3 border-b border-border bg-surface-card text-xs font-semibold text-slate-600 shrink-0"
                style={{ height: HEADER_HEIGHT }}
              >
                <span>Category</span>
                <span
                  className={cn(
                    'tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded border',
                    timezone === 'server'
                      ? 'text-amber-700 bg-amber-500/10 border-amber-500/30'
                      : 'text-emerald-700 bg-emerald-500/10 border-emerald-500/30'
                  )}
                  title={
                    timezone === 'server'
                      ? 'Displaying in Stella Sora Server Time (UTC-7)'
                      : 'Displaying in Your Browser Local Time'
                  }
                >
                  {timezone === 'server' ? 'UTC-7' : 'Local'}
                </span>
              </div>

              {/* Category Row Labels */}
              {categoryRows.map(({ category, rowHeight, count }) => (
                <div
                  key={category.key}
                  className="flex flex-col justify-start px-2 py-3 sm:px-3 border-b border-border shrink-0 bg-surface-subtle"
                  style={{ height: rowHeight }}
                >
                  <div className="flex items-center gap-2">
                    <span className={cn('size-2.5 rounded-full shrink-0', category.dotColor)} />
                    <span className="text-xs font-bold text-foreground truncate">
                      {categoryLabel(category)}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground mt-1 tabular-nums">
                    {count} {count === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
              ))}
            </div>

            {/* Scrollable Timeline Grid */}
            <div
              className="relative flex-1"
              style={{ width: `${totalTimelineWidth}px` }}
            >
              {/* Timeline Header (Months + Days) */}
              <div
                className="sticky top-0 z-20 flex flex-col border-b border-border bg-surface-subtle select-none"
                style={{ height: HEADER_HEIGHT }}
              >
                {/* Months Bar */}
                <div className="relative h-6 border-b border-border/30 overflow-clip">
                  {calendarMonths.map((m) => (
                    <div
                      key={m.key}
                      className="absolute top-0 bottom-0 flex items-center px-3 border-r border-border/40 text-[11px] font-bold text-foreground overflow-clip bg-card/40 pointer-events-none"
                      style={{ left: m.left, width: m.width }}
                    >
                      <span
                        className="sticky whitespace-nowrap"
                        style={{ left: sidebarWidth + 12 }}
                      >
                        {m.label}
                      </span>
                    </div>
                  ))}
                  {todayX !== null && (
                    <div className="pointer-events-none absolute inset-y-0 z-10 flex items-center border-l border-rose-500" style={{ left: todayX }}>
                      <span className="ml-1 rounded-sm bg-rose-600 px-1.5 py-0.5 text-[11px] leading-none font-bold text-white">Today</span>
                    </div>
                  )}
                </div>

                {/* Days Numbers Bar */}
                <div className="relative h-5 overflow-hidden">
                  {visibleCalendarDays.map((d) => (
                    <div
                      key={d.x}
                      className={cn(
                        'absolute top-0 bottom-0 flex items-center justify-center tabular-nums text-[11px] border-r border-border/20',
                        d.isWeekend
                          ? 'bg-sky-500/[0.08] text-sky-700 font-semibold'
                          : 'text-muted-foreground'
                      )}
                      style={{ left: d.x, width: dayWidth }}
                    >
                      {d.dayNum}
                    </div>
                  ))}
                  {todayX !== null && (
                    <div className="pointer-events-none absolute inset-y-0 border-l border-rose-500/45" style={{ left: todayX }} />
                  )}
                </div>
              </div>

              {/* Day Vertical Grid Lines (CSS background repeat + weekend highlights in viewport) */}
              <div
                className="absolute inset-0 top-[44px] pointer-events-none"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(15, 23, 42, 0.10) 1px, transparent 1px)',
                  backgroundSize: `${dayWidth}px 100%`,
                }}
              >
                {visibleCalendarDays.map((d) =>
                  d.isWeekend ? (
                    <div
                      key={d.x}
                      className="absolute top-0 bottom-0 bg-sky-500/[0.04]"
                      style={{ left: d.x, width: dayWidth }}
                    />
                  ) : null
                )}
              </div>

              {/* Month Vertical Border Separators */}
              <div className="absolute inset-0 top-[44px] pointer-events-none">
                {calendarMonths.map((m) =>
                  m.left > 0 ? (
                    <div
                      key={m.key}
                      className="absolute inset-y-0 border-l border-sky-400/45"
                      style={{ left: m.left }}
                    />
                  ) : null
                )}
              </div>

              {todayX !== null && (
                <div
                  className="pointer-events-none absolute inset-y-0 w-px bg-rose-500/25"
                  style={{ left: todayX }}
                />
              )}

              {/* Category Horizontal Rows */}
              {categoryRows.map(({ category, entries, lanes, rowHeight, isMainStory }) => (
                <div
                  key={category.key}
                  className="relative border-b border-slate-200"
                  style={{ height: rowHeight }}
                >
                  {entries.map((entry) => {
                    const { item } = entry;
                    const laneIndex = lanes.get(item.id) ?? 0;
                    const left = Math.max(0, dateToX(item.startDate));
                    const right = isMainStory ? left + 260 : dateToX(entry.endDate);
                    const isSelected = entry === selectedEntry;

                    // A selected search match must mount before the layout jump can focus it.
                    if (!isSelected && (right < windowStart || left > windowEnd)) {
                      return null;
                    }

                    // MAIN STORY: Render as open milestone pin strictly matching lore1.png (no box/container)
                    if (isMainStory) {
                      return (
                        <MainStoryPin
                          key={item.id}
                          item={item}
                          left={left}
                          top={10 + laneIndex * 54}
                          isSelected={isSelected}
                          timezone={timezone}
                        />
                      );
                    }

                    // OTHER CATEGORIES: Render as bounded duration box cards
                    const top = 7 + laneIndex * LANE_HEIGHT;
                    const width = Math.max(72, right - left);
                    const isOngoing = now !== null && nowMs >= Date.parse(item.startDate) && nowMs <= Date.parse(item.endDate);
                    const stickyInset = sidebarWidth + 10;

                    if (item.category === 'banners' || entry.shop) {
                      return (
                        <RoadmapFeaturedCard
                          key={item.id}
                          entry={entry}
                          eventCardClass={item.category === 'events' ? COLOR_STYLES[item.colorTheme].card : undefined}
                          left={left}
                          width={width}
                          top={top}
                          timezone={timezone}
                          isOngoing={isOngoing}
                          isSelected={isSelected}
                          stickyInset={stickyInset}

                        />
                      );
                    }

                    return (
                      <TimelineCard
                        key={item.id}
                        item={item}
                        left={left}
                        width={width}
                        top={top}
                        isOngoing={isOngoing}
                        isSelected={isSelected}
                        stickyInset={stickyInset}
                        timezone={timezone}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
