'use client';

import { useState, useMemo, useLayoutEffect, useRef } from 'react';
import {
  calculateTrekkerCosts,
  getCharacterData,
  SkillRankRange,
} from '@/lib/calculator/resource-engine';
import { TrekkerPortraitButton } from '@/components/calculator/trekker-selector';
import { TrekkerPickerModal } from '@/components/builder/trekker-picker-modal';
import { LevelStepper } from '@/components/calculator/level-stepper';
import { SkillsMatrix } from '@/components/calculator/skills-matrix';
import { MaterialsBill } from '@/components/calculator/materials-bill';
import { FileText, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useOverlayExit } from '@/lib/use-overlay-exit';
import './resource-calculator.css';

export function CalculatorClient() {
  const [selectedCharId, setSelectedCharId] = useState<string>('103'); // Amber by default
  const [startLevel, setStartLevel] = useState<number>(1);
  const [targetLevel, setTargetLevel] = useState<number>(80);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);

  const [skills, setSkills] = useState<{
    combat: SkillRankRange;
    support: SkillRankRange;
    ultimate: SkillRankRange;
    normal: SkillRankRange;
  }>({
    combat: { current: 1, target: 7 },
    support: { current: 1, target: 7 },
    ultimate: { current: 1, target: 5 },
    normal: { current: 1, target: 1 },
  });

  const [pickerOpen, setPickerOpen] = useState(false);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { requestClose: closeDrawer, isClosing: isDrawerClosing } = useOverlayExit(
    () => setIsMobileDrawerOpen(false),
    isMobileDrawerOpen,
    180
  );

  useLayoutEffect(() => {
    const drawer = drawerRef.current;
    if (!isMobileDrawerOpen || !drawer) return;
    const trigger = drawerTriggerRef.current;
    const desktop = window.matchMedia('(min-width: 64rem)');
    const onResize = () => { if (desktop.matches) setIsMobileDrawerOpen(false); };

    drawer.showModal();
    drawerCloseRef.current?.focus({ preventScroll: true });
    desktop.addEventListener('change', onResize);

    return () => {
      desktop.removeEventListener('change', onResize);
      if (drawer.open) drawer.close();
      (trigger?.getClientRects().length ? trigger : headingRef.current)?.focus({ preventScroll: true });
    };
  }, [isMobileDrawerOpen]);

  const activeChar = useMemo(() => getCharacterData(selectedCharId), [selectedCharId]);

  const tally = useMemo(() => {
    return calculateTrekkerCosts({
      characterId: selectedCharId,
      startLevel,
      targetLevel,
      skills,
    });
  }, [selectedCharId, startLevel, targetLevel, skills]);

  const handleLevelChange = (newStart: number, newTarget: number) => {
    setStartLevel(newStart);
    setTargetLevel(newTarget);
  };

  const handleSkillChange = (
    key: 'combat' | 'support' | 'ultimate' | 'normal',
    current: number,
    target: number
  ) => {
    setSkills((prev) => ({
      ...prev,
      [key]: { current, target },
    }));
  };

  const handleBulkSkillSet = (target: number) => {
    setSkills((prev) => ({
      combat: { current: prev.combat.current, target: Math.max(prev.combat.current, target) },
      support: { current: prev.support.current, target: Math.max(prev.support.current, target) },
      ultimate: { current: prev.ultimate.current, target: Math.max(prev.ultimate.current, target) },
      normal: { current: prev.normal.current, target: Math.max(prev.normal.current, target) },
    }));
  };

  const handleResetSkills = () => {
    setSkills((prev) => ({
      combat: { current: prev.combat.current, target: prev.combat.current },
      support: { current: prev.support.current, target: prev.support.current },
      ultimate: { current: prev.ultimate.current, target: prev.ultimate.current },
      normal: { current: prev.normal.current, target: prev.normal.current },
    }));
  };

  const trekkerName = activeChar?.name || 'Trekker';
  const billProps = { tally, trekkerName, startLevel, targetLevel, skills };
  const skillTargets = [
    ['Combat', skills.combat],
    ['Support', skills.support],
    ['Ultimate', skills.ultimate],
    ['Normal', skills.normal],
  ] as const;
  const activeSkillTargets = skillTargets
    .filter(([, range]) => range.target > range.current)
    .map(([label, range]) => `${label} ${range.target}`);
  const format = (value: number) => value.toLocaleString();

  return (
    <div className="resource-calculator mx-auto flex w-full max-w-7xl flex-col gap-3.5 px-3.5 pt-4 sm:px-6 sm:pt-6 lg:gap-5">
      <header>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Resource Calculator
        </h1>
        <p className="mt-1 max-w-2xl text-xs text-slate-600 sm:text-sm">
          Plan Dorra and materials for breakthroughs and skill upgrades.<span className="lg:hidden"> Excludes leveling EXP and ordinary level-up costs.</span>
        </p>
      </header>
      <div className="resource-workspace grid min-w-0 items-start gap-3 lg:gap-4">
        <section data-resource-plan aria-label="Upgrade plan" className="resource-config grid min-w-0 gap-3">
          <div className="resource-setup">
            <section aria-label="Selected Trekker" className="resource-trekker min-w-0 rounded-xl border border-border bg-surface-card p-2.5">
              <div className="resource-portrait-frame">
                <TrekkerPortraitButton selectedId={selectedCharId} onClick={() => setPickerOpen(true)} className="resource-trekker-portrait" />
              </div>
              <div className="resource-trekker-info min-w-0">
                <h2 className="resource-trekker-name min-w-0 break-words text-base font-bold text-slate-900">{trekkerName}</h2>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="resource-switch-trekker mt-1.5 min-h-9 rounded-lg border border-border bg-surface-subtle px-2.5 text-xs font-semibold text-foreground hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-amber-400"
                >Switch Trekker</button>
              </div>
            </section>
            <div className="resource-level-zone min-w-0">
              <h2 className="resource-plan-title hidden">Upgrade plan</h2>
              <LevelStepper startLevel={startLevel} targetLevel={targetLevel} onChange={handleLevelChange} />
            </div>
          </div>
          <SkillsMatrix skills={skills} character={activeChar} onChange={handleSkillChange} onBulkSet={handleBulkSkillSet} onReset={handleResetSkills} />
        </section>

        <aside aria-label="Materials bill" className="hidden min-w-0 lg:sticky lg:top-14 lg:block">
          <MaterialsBill {...billProps} variant="desktop" />
        </aside>
      </div>

      <section aria-label="Plan cost summary" className="resource-dorra-dock fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface-card px-3.5 pt-2 shadow-md lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5">
          <p className="text-xs text-slate-600">
            Total Dorra <strong className="ml-1 text-sm font-bold text-foreground tabular-nums">{format(tally.dorra)}</strong>
          </p>
          <button
            ref={drawerTriggerRef}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isMobileDrawerOpen}
            aria-controls={isMobileDrawerOpen ? 'resource-bill-drawer' : undefined}
            onClick={() => setIsMobileDrawerOpen(true)}
            className="row-span-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-amber-500 px-2.5 text-xs font-bold !text-[#1c1508] hover:bg-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <FileText className="size-3.5" aria-hidden="true" />
            View Bill ({tally.allMaterials.length})
          </button>
          <p className="flex flex-wrap gap-x-2 text-[11px] text-slate-600 tabular-nums">
            <span>Breakthroughs {format(tally.breakthroughDorra)}</span><span>Skills {format(tally.skillDorra)}</span>
          </p>
          <p className="col-span-2 text-[11px] text-slate-600">
            {activeSkillTargets.length ? `Skill targets: ${activeSkillTargets.join(' · ')}` : 'No skill upgrades planned'}
          </p>
        </div>
      </section>

      {isMobileDrawerOpen && (
        <dialog
          id="resource-bill-drawer"
          ref={drawerRef}
          aria-labelledby="resource-bill-drawer-title"
          aria-modal="true"
          className={cn('resource-bill-sheet', isDrawerClosing ? 'drawer-exit' : 'drawer-entrance')}
          onCancel={(event) => { event.preventDefault(); closeDrawer(); }}
          onClick={(event) => {
            if (event.target !== event.currentTarget) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            if (event.clientY < bounds.top || event.clientY > bounds.bottom || event.clientX < bounds.left || event.clientX > bounds.right) closeDrawer();
          }}
        >
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-surface-card px-4 py-2">
            <h2 id="resource-bill-drawer-title" className="text-sm font-bold">Materials Bill</h2>
            <button
              ref={drawerCloseRef}
              type="button"
              aria-label="Close bill drawer"
              onClick={closeDrawer}
              className="grid size-9 place-items-center rounded-lg border border-border text-foreground hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-amber-400"
            ><X className="size-4" aria-hidden="true" /></button>
          </header>
          <div className="resource-bill-scroll min-h-0 overflow-y-auto overscroll-contain px-3 pt-3">
            <MaterialsBill {...billProps} />
          </div>
        </dialog>
      )}

      {pickerOpen && (
        <TrekkerPickerModal
          isOpen={pickerOpen}
          selectedId={Number(selectedCharId)}
          subtitle="Choose a Trekker to plan breakthroughs and skill upgrades."
          onClose={() => setPickerOpen(false)}
          onSelect={(id) => { setSelectedCharId(String(id)); setPickerOpen(false); }}
        />
      )}
    </div>
  );
}
