'use client';

import { X } from 'lucide-react';
import { PotentialDesc } from '@/components/builder/potential-desc';
import { cn } from '@/lib/utils';

export function PotentialDescriptionPopover({ pot, level, priority, targetRect, pinned, onDismiss }: {
  pot: { name: string; descTemplate: string; params: (string | number)[]; characterId?: number | null };
  level: number;
  priority: string;
  targetRect: DOMRect;
  pinned: boolean;
  onDismiss?: () => void;
}) {
  const cardCenter = targetRect.left + targetRect.width / 2;
  const width = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const half = Math.min(160, (width - 24) / 2);
  const left = Math.max(half + 12, Math.min(width - half - 12, cardCenter));
  const arrow = Math.max(-half + 20, Math.min(half - 20, cardCenter - left));
  const below = targetRect.top < 150;

  return (
    <div
      data-pot-popover="true"
      role="dialog"
      aria-label={`${pot.name} description`}
      className={cn('fixed z-50 transition-opacity duration-100', pinned ? 'pointer-events-auto' : 'pointer-events-none')}
      style={{
        left,
        top: below ? targetRect.bottom + 8 : targetRect.top - 8,
        transform: below ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
      }}
    >
      <div className="relative max-w-[min(280px,calc(100vw-24px))] rounded-xl border border-border bg-surface-card px-4 py-2.5 text-left text-xs leading-snug text-slate-800 shadow-2xl sm:max-w-[320px] dark:text-white/90">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="font-bold text-amber-600 dark:text-amber-400">{pot.name}</span>
          <span className="shrink-0 rounded border border-border-subtle bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:text-white/75">
            {priority} · Lv.{level}
          </span>
          {onDismiss && (
            <button
              ref={el => el?.focus({ preventScroll: true })}
              type="button"
              aria-label="Close description"
              onClick={onDismiss}
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-md hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <p className="font-normal">
          <PotentialDesc descTemplate={pot.descTemplate} params={pot.params} level={level} characterId={pot.characterId} />
        </p>
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute h-0 w-0 -translate-x-1/2 border-x-[6px] border-x-transparent',
            below ? 'bottom-full -mb-px border-b-[6px] border-b-surface-card'
              : 'top-full -mt-px border-t-[6px] border-t-surface-card'
          )}
          style={{ left: `calc(50% + ${arrow}px)` }}
        />
      </div>
    </div>
  );
}
