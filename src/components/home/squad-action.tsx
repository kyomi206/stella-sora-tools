'use client';

import { ArrowRight } from 'lucide-react';
import { useResumeSquad } from './use-resume-squad';

const ACTION_SIZE = 'kit-action min-h-11 shrink-0 gap-2 whitespace-nowrap';

export function SquadAction() {
  const { href, label, mode, pending } = useResumeSquad();
  const description = mode === 'advanced' ? 'Advanced draft' : mode === 'basic' ? 'Basic draft' : 'Squad builder';

  return (
    <section
      aria-label="Squad builder"
      className="home-squad-action"
    >
      {(mode === 'advanced' || mode === 'basic') && !pending && <span className="home-draft-label">{description}</span>}
      {pending ? (
        <span role="status" className={`${ACTION_SIZE} kit-action-secondary text-text-muted`}>
          Checking draft…
        </span>
      ) : (
        // Reopen the persisted draft, not a builder kept mounted by the router.
        <a
          href={href}
          className={`${ACTION_SIZE} kit-action-primary`}
        >
          {label}
          <ArrowRight aria-hidden="true" className="size-4" />
        </a>
      )}
    </section>
  );
}
