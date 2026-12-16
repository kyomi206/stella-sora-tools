'use client';

import { ArrowRight } from 'lucide-react';
import { useResumeSquad } from './use-resume-squad';

const ACTION_SIZE = 'inline-flex min-h-11 w-36 shrink-0 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold';

export function SquadAction() {
  const { href, label, mode, pending } = useResumeSquad();
  const description = mode === 'advanced' ? 'Advanced draft' : mode === 'basic' ? 'Basic draft' : 'Squad builder';

  return (
    <section
      aria-label="Squad builder"
      className="flex items-center justify-between gap-3 border-t border-border px-3 py-1.5 sm:col-span-2 sm:px-4 sm:py-2.5 lg:col-span-1 lg:flex-col lg:items-start lg:justify-center lg:gap-1.5 lg:border-l lg:border-t-0"
    >
      <p className="text-sm font-medium text-slate-600">{description}</p>
      {pending ? (
        <span role="status" className={`${ACTION_SIZE} bg-surface-elevated text-slate-600`}>
          Checking draft…
        </span>
      ) : (
        // Reopen the persisted draft, not a builder kept mounted by the router.
        <a
          href={href}
          className={`${ACTION_SIZE} bg-amber-500 text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card`}
        >
          {label}
          <ArrowRight aria-hidden="true" className="size-4" />
        </a>
      )}
    </section>
  );
}
