'use client';

import { useEffect, useMemo, useState } from 'react';
import { BuildAnalyticsSection, type BuildAnalyticsSectionProps } from '@/components/builds/build-analytics-section';
import { PotentialDescriptionPopover } from '@/components/builds/potential-description-popover';
import combatData from '@/data/character-combat.json';
import potentialData from '@/data/potentials-db.json';
import type { BuildRotation } from '@/lib/calculator/build-rotation';
import { buildDiscRankingContext, inferSquadElement } from '@/lib/calculator/disc-rankings';
import type { CharacterCombatEntry } from '@/lib/calculator/fighter-calc';
import type { AdvancedTeamBuild, SSCharacter, SSDisc, SSPotentialFull } from '@/types';

const combat = combatData as unknown as Record<string, CharacterCombatEntry>;
const potentials = potentialData as unknown as Record<string, SSPotentialFull[]>;

export default function AdvancedInvestmentMath({ build, characters, discs, onRotationChange }: {
  build: AdvancedTeamBuild;
  characters: Record<string, SSCharacter>;
  discs: Record<string, SSDisc>;
  onRotationChange: (next: BuildRotation | null) => boolean;
}) {
  const { id, name, slots, mainDiscs, supportDiscs, targetNotes, rotation } = build;
  const discRankingContext = useMemo(() => {
    const advData = { slots, mainDiscs, supportDiscs, targetNotes };
    const allDiscIds = [...mainDiscs, ...supportDiscs].flatMap(({ discId }) => discId ? [discId] : []);
    // Analytics applies the live rotation on top of this auto-estimated baseline.
    return buildDiscRankingContext({
      id,
      title: name,
      advData,
      allDiscIds,
      element: inferSquadElement(advData, characters, discs),
      archetype: 'Draft Squad',
      combatRotation: null,
    }, characters, combat, discs, potentials);
  }, [id, name, slots, mainDiscs, supportDiscs, targetNotes, characters, discs]);

  const [inspected, setInspected] = useState<{
    pot: SSPotentialFull;
    level: number;
    priority: string;
    trigger: HTMLButtonElement;
    targetRect: DOMRect;
    row: 'rank' | 'upgrade';
  } | null>(null);
  const openPotential: NonNullable<BuildAnalyticsSectionProps['onInspectPotential']> = (id, level, trigger, row) => {
    for (const { characterId, potentials: picks } of Object.values(slots)) {
      const pick = picks.find(p => p.id === id);
      const pot = pick && potentials[String(characterId)]?.find(p => p.id === id);
      if (!pick || !pot) continue;
      const priority = pick.priority ?? (pot.isCore ? 'Core' : 'Medium');
      setInspected(current => current?.trigger === trigger
        ? null : { pot, level, priority, trigger, row, targetRect: trigger.getBoundingClientRect() });
      break;
    }
  };

  useEffect(() => {
    if (!inspected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      inspected.trigger.focus({ preventScroll: true });
      setInspected(null);
    };
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest('[data-pot-tile], [data-pot-popover]')) {
        setInspected(null);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onOutside);
    };
  }, [inspected]);

  return (
    <>
      <BuildAnalyticsSection
        discRankingContext={discRankingContext}
        activeRotation={rotation ?? null}
        rotationOrigin={rotation ? 'local' : 'auto'}
        canEditRotation
        onRotationChange={onRotationChange}
        activeInspectedPotentialId={inspected?.pot.id}
        activeInspectedPotentialRow={inspected?.row}
        onInspectPotential={openPotential}
      />
      {inspected && (
        <PotentialDescriptionPopover
          {...inspected}
          pinned
          onDismiss={() => {
            inspected.trigger.focus({ preventScroll: true });
            setInspected(null);
          }}
        />
      )}
    </>
  );
}
