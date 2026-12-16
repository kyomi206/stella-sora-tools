'use client';

import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useBuilderDraft } from '@/components/builder/use-builder-draft';
import Link from 'next/link';
import {
  AdvancedTeamBuild,
  SlotType,
  SelectedPotential,
  SSCharacter,
  SSDisc,
  SelectedMainDisc,
  SelectedSupportDisc,
  NoteName,
} from '@/types';
import charactersData from '@/data/characters.json';
import discsData from '@/data/discs.json';
import {
  calculateSupportStartingNotes,
  calculateRequiredHarmonyNotes,
  MUSICAL_NOTES,
} from '@/data/notes';
import { TrekkerCard } from '@/components/builder/trekker-card';
import { TrekkerPickerModal } from '@/components/builder/trekker-picker-modal';
import { PotentialsPickerModal } from '@/components/builder/potentials-picker-modal';
import { DiscPickerModal, DiscSlotRef } from '@/components/builder/disc-picker-modal';
import { DiscsAndNotesSection } from '@/components/builder/discs-and-notes-section';
import { AdvancedBuildCardExport } from '@/components/builder/advanced-build-card-export';
import { PresetCodeBar } from '@/components/builder/preset-code-bar';
import { SavedPresetsControl } from '@/components/builder/saved-presets-drawer';
import { PublishBuildModal } from '@/components/builder/publish-build-modal';
import {
  compressBuild,
  compressAdvancedBuild,
  createEmptyAdvancedBuild,
} from '@/lib/utils';
import { MAX_ENCODED_LENGTH } from '@/lib/share-link';
import { unpackAdvancedPresetCode, unpackPresetCode } from '@/lib/preset-code';
import { MAX_PRESET_NAME_LENGTH, hasAnyBuildContent } from '@/lib/saved-presets';
import { RotateCcw, ArrowLeft, Calculator, Globe } from 'lucide-react';

const AdvancedInvestmentMath = lazy(() => import('./advanced-investment-math'));
const MATH_HASH = '#investment-math';
const readMathView = () => window.location.hash === MATH_HASH;
const readServerMathView = () => false;

function subscribeToHashChange(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

const INITIAL_BUILD = createEmptyAdvancedBuild();

export function AdvancedBuilderClient() {
  const { build, setBuild, requestImport, notices, revision, ready } = useBuilderDraft('advanced', INITIAL_BUILD);
  const showMath = useSyncExternalStore(subscribeToHashChange, readMathView, readServerMathView);
  const builderTitle = useRef<HTMLHeadingElement>(null);
  const mathTitle = useRef<HTMLHeadingElement>(null);
  const previousMathView = useRef(false);

  useEffect(() => {
    if (previousMathView.current === showMath) return;
    previousMathView.current = showMath;
    (showMath ? mathTitle : builderTitle).current?.focus();
  }, [showMath]);
  const hasContent = hasAnyBuildContent(build);
  const firstAssigned = (['vanguard', 'versatile', 'support'] as const).find((key) => build.slots[key].characterId);
  const characters = charactersData as Record<string, SSCharacter>;
  const discs = discsData as Record<string, SSDisc>;

  const [activePickerSlot, setActivePickerSlot] = useState<SlotType | null>(null);
  const [activePotentialsSlot, setActivePotentialsSlot] = useState<SlotType | null>(null);
  const [activeDiscSlot, setActiveDiscSlot] = useState<DiscSlotRef | null>(null);
  const [draggedSlot, setDraggedSlot] = useState<SlotType | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<SlotType | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);

  const handleSelectCharacter = (slot: SlotType, characterId: number) => {
    setBuild((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [slot]: { characterId, potentials: [] },
      },
    }));
  };

  const handleRemoveCharacter = (slot: SlotType) => {
    setBuild((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [slot]: { characterId: null, potentials: [] },
      },
    }));
  };

  const handleSwapSlots = (fromSlot: SlotType, toSlot: SlotType) => {
    if (fromSlot === toSlot || !Object.hasOwn(build.slots, fromSlot) || !Object.hasOwn(build.slots, toSlot)) return;
    setBuild((prev) => {
      const fromData = prev.slots[fromSlot];
      const toData = prev.slots[toSlot];
      return {
        ...prev,
        slots: {
          ...prev.slots,
          [fromSlot]: toData,
          [toSlot]: fromData,
        },
      };
    });
  };

  const handleUpdateSlotPotentials = (
    slot: SlotType,
    potentials: SelectedPotential[]
  ) => {
    setBuild((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [slot]: {
          ...prev.slots[slot],
          potentials,
        },
      },
    }));
  };

  const handleSelectDisc = (slotRef: DiscSlotRef, discId: number) => {
    if (slotRef.kind === 'main') {
      setBuild((prev) => {
        const next = [...prev.mainDiscs] as AdvancedTeamBuild['mainDiscs'];
        next[slotRef.index] = { ...next[slotRef.index], discId };
        return { ...prev, mainDiscs: next };
      });
    } else {
      setBuild((prev) => {
        const next = [...prev.supportDiscs] as AdvancedTeamBuild['supportDiscs'];
        next[slotRef.index] = { ...next[slotRef.index], discId };
        return { ...prev, supportDiscs: next };
      });
    }
  };

  const handleUpdateMainDisc = (
    index: 0 | 1 | 2,
    patch: Partial<SelectedMainDisc>
  ) => {
    setBuild((prev) => {
      const next = [...prev.mainDiscs] as AdvancedTeamBuild['mainDiscs'];
      next[index] = { ...next[index], ...patch };
      return { ...prev, mainDiscs: next };
    });
  };

  const handleUpdateSupportDisc = (
    index: 0 | 1 | 2,
    patch: Partial<SelectedSupportDisc>
  ) => {
    setBuild((prev) => {
      const next = [...prev.supportDiscs] as AdvancedTeamBuild['supportDiscs'];
      next[index] = { ...next[index], ...patch };
      return { ...prev, supportDiscs: next };
    });
  };

  const handleUpdateNoteCount = (noteName: NoteName, count: number) => {
    setBuild((prev) => ({
      ...prev,
      targetNotes: {
        ...prev.targetNotes,
        [noteName]: count,
      },
    }));
  };

  const handleAutoFillHarmonyNotes = (harmonyTier: number) => {
    setBuild((prev) => {
      const startNotes = calculateSupportStartingNotes(prev.supportDiscs, discs);
      const reqNotes = calculateRequiredHarmonyNotes(
        prev.mainDiscs,
        discs,
        harmonyTier
      );
      const nextTarget: Partial<Record<NoteName, number>> = {};
      for (const n of MUSICAL_NOTES) {
        const val = Math.max(startNotes[n.name] || 0, reqNotes[n.name] || 0);
        if (val > 0) nextTarget[n.name] = val;
      }
      return {
        ...prev,
        targetNotes: nextTarget,
      };
    });
  };

  const handleResetNotesToSupport = () => {
    setBuild((prev) => ({
      ...prev,
      targetNotes: {},
    }));
  };

  const handleReset = () => {
    setBuild(createEmptyAdvancedBuild());
    setShowResetConfirm(false);
  };

  const standardHref = (() => {
    if (!firstAssigned) return '/builder';
    const encoded = compressBuild({
      id: build.id,
      name: build.name,
      createdAt: build.createdAt,
      slots: build.slots,
    });
    return encoded ? `/builder?b=${encodeURIComponent(encoded)}` : '/builder';
  })();

  const hasAnyTrekker = Boolean(firstAssigned);
  const encodedDamage = hasAnyTrekker ? compressAdvancedBuild(build) : '';
  const damageHref = encodedDamage ? `/damage?b=${encodeURIComponent(encodedDamage)}` : '/damage';

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto px-4 py-6">
      <h1 id="build" ref={builderTitle} tabIndex={-1} className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
        Advanced Preset Visualizer
      </h1>
      {notices}
      {/* Top Navigation & Mode Switch Bar */}
      <nav aria-label="Visualizer tools" className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={standardHref}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface-card hover:bg-surface-elevated text-xs font-semibold text-slate-700 dark:text-white/80 hover:text-slate-900 dark:hover:text-white transition-colors press-feedback"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Standard Visualizer</span>
        </Link>

        <section aria-label="Theorycraft tools" className="flex flex-wrap items-center gap-2">
          {encodedDamage.length > MAX_ENCODED_LENGTH ? (
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
              This rotation is too long for a link. Save the squad, then select it in <Link href="/damage" className="underline">Damage</Link>.
            </p>
          ) : (
            <Link
              href={damageHref}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface-card hover:bg-surface-elevated text-xs font-semibold text-slate-700 dark:text-white/80 hover:text-slate-900 dark:hover:text-white transition-colors press-feedback"
            >
              <span>Theoretical Damage Calculator</span>
            </Link>
          )}
          <a
            href={showMath ? '#build' : MATH_HASH}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-surface-card px-3 text-xs font-bold text-teal-700 transition-colors hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-teal-300 press-feedback"
          >
            {showMath ? <ArrowLeft className="size-3.5" aria-hidden="true" /> : <Calculator className="size-3.5" aria-hidden="true" />}
            {showMath ? 'Back to Build' : 'Investment Math'}
          </a>
        </section>
      </nav>

      {showMath ? (
        <section aria-labelledby="investment-math" className="space-y-4">
          <header className="space-y-1">
            <h2 id="investment-math" ref={mathTitle} tabIndex={-1} className="text-lg font-bold text-slate-900 dark:text-white">
              Investment Math
            </h2>
            <p className="text-sm text-slate-600 dark:text-white/75">
              Uses your current squad. Rotation edits stay in this draft, not your saved squads.
            </p>
          </header>
          {!ready ? (
            <p role="status" className="text-sm text-slate-600 dark:text-white/75">Loading your draft…</p>
          ) : hasAnyTrekker ? (
            <Suspense fallback={<p role="status" className="text-sm text-slate-600 dark:text-white/75">Loading investment math…</p>}>
              <AdvancedInvestmentMath
                build={build}
                characters={characters}
                discs={discs}
                onRotationChange={(rotation) => {
                  setBuild((prev) => ({ ...prev, rotation: rotation ?? undefined }));
                  return true;
                }}
              />
            </Suspense>
          ) : (
            <p className="rounded-xl border border-border bg-surface-card p-4 text-sm text-slate-600 dark:text-white/75">
              Add a Trekker to your squad to calculate investment math.
            </p>
          )}
        </section>
      ) : (<>
      {/* Header with Squad Name Input */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="w-full sm:flex-1 sm:basis-56 min-w-0 flex items-center max-w-xl text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
          <span className="text-slate-600 dark:text-white/70 font-normal mr-2 select-none text-base sm:text-lg whitespace-nowrap shrink-0">Preset /</span>
          <input
            type="text"
            value={build.name}
            onChange={(e) => setBuild((prev) => ({ ...prev, name: e.target.value }))}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text');
              const advParsed = unpackAdvancedPresetCode(pasted, characters, discs);
              if (advParsed) {
                e.preventDefault();
                requestImport(advParsed);
                return;
              }
              const parsed = unpackPresetCode(pasted, characters);
              if (parsed) {
                e.preventDefault();
                requestImport({ slots: parsed });
              }
            }}
            placeholder="Advanced Preset Name…"
            aria-label="Advanced preset name"
            maxLength={MAX_PRESET_NAME_LENGTH}
            suppressHydrationWarning
            className="w-full bg-transparent border-b border-transparent hover:border-border focus-visible:ring-1 focus-visible:ring-slate-400 text-slate-900 dark:text-white transition-colors py-0.5 px-1 rounded truncate font-semibold text-base sm:text-lg"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <SavedPresetsControl
            key={revision}
            mode="advanced"
            buildId={build.id}
            buildName={build.name}
            slots={build.slots}
            rotation={build.rotation ?? null}
            advancedData={{
              mainDiscs: build.mainDiscs,
              supportDiscs: build.supportDiscs,
              targetNotes: build.targetNotes,
            }}
            characters={characters}
            discs={discs}
            onPresetSaved={(record) =>
              setBuild((prev) => ({ ...prev, id: record.id, name: record.name }))
            }
            onLoadPreset={({ id, name, data }) => requestImport({ ...data, savedId: id, name })}
          />

          {hasAnyTrekker && (
            <button
              type="button"
              onClick={() => setPublishModalOpen(true)}
              title="Publish this squad to Community Builds"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-surface-card hover:bg-surface-hover text-xs font-semibold text-slate-800 dark:text-white transition-colors cursor-pointer press-feedback focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Globe className="size-3.5" aria-hidden="true" />
              Publish
            </button>
          )}

          {hasContent && (showResetConfirm ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rose-500/50 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0 cursor-pointer font-semibold"
              >
                <span>Confirm Reset</span>
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-2.5 py-1.5 rounded-lg border border-border text-xs text-slate-600 hover:text-slate-900 dark:text-white/80 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="ml-auto flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-slate-600 dark:text-white/80 hover:text-rose-600 transition-colors shrink-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Reset Preset</span>
            </button>
          ))}
        </div>
      </div>

      {/* 1. 3 Trekker Selection Area */}
      <div className="flex flex-col items-center gap-3 w-full">
        <div className="grid w-full max-w-lg grid-cols-3 place-items-center gap-2 sm:gap-4">
          {(['vanguard', 'versatile', 'support'] as const).map((slotKey) => (
            <TrekkerCard
              key={slotKey}
              slot={slotKey}
              primary={!hasContent && slotKey === 'vanguard'}
              character={
                build.slots[slotKey].characterId
                  ? characters[String(build.slots[slotKey].characterId)]
                  : null
              }
              onSelectClick={() => setActivePickerSlot(slotKey)}
              onRemoveClick={() => handleRemoveCharacter(slotKey)}
              onDragStart={(s) => setDraggedSlot(s)}
              onDragOver={(s) => setDragOverSlot(s)}
              onDragLeave={() => setDragOverSlot(null)}
              onDrop={(sourceSlot, targetSlot) => {
                const from = sourceSlot || draggedSlot;
                if (from && from !== targetSlot) {
                  handleSwapSlots(from, targetSlot);
                }
                setDraggedSlot(null);
                setDragOverSlot(null);
              }}
              onDragEnd={() => {
                setDraggedSlot(null);
                setDragOverSlot(null);
              }}
              isDragging={draggedSlot === slotKey}
              isDragOver={dragOverSlot === slotKey && draggedSlot !== slotKey}
            />
          ))}
        </div>

        {firstAssigned && (
          <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
            <button
              type="button"
              onClick={() => setActivePickerSlot(firstAssigned)}
              className="px-4 py-2 rounded-lg border border-border bg-surface-card celestial-card hover:bg-surface-elevated hover:border-border-hover text-xs sm:text-sm font-semibold text-slate-900 dark:text-white transition-colors flex items-center justify-center text-center cursor-pointer press-feedback focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <span>Change Trekker</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePotentialsSlot(firstAssigned)}
              className="px-4 py-2 rounded-lg border border-border bg-surface-card celestial-card hover:bg-surface-elevated hover:border-border-hover text-xs sm:text-sm font-semibold text-slate-900 dark:text-white transition-colors flex items-center justify-center text-center cursor-pointer press-feedback focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <span>Choose Potentials</span>
            </button>
          </div>
        )}

        <p className="text-xs text-slate-500 dark:text-white/60 text-center select-none">
          Select a slot to assign a Trekker, or drag cards to swap seats.
        </p>
      </div>

      <PresetCodeBar
        key={revision}
        slots={build.slots}
        onLoadSlots={(slots) => requestImport({ slots })}
        advancedBuild={build}
        onLoadAdvancedBuild={(data) => requestImport(data)}
      />

      {/* 2. Runic Discs (3 Main + 3 Support) & Musical Notes (13 Melodies) */}
      <DiscsAndNotesSection
        build={build}
        discs={discs}
        onOpenDiscPicker={(slotRef) => setActiveDiscSlot(slotRef)}
        onUpdateMainDisc={handleUpdateMainDisc}
        onUpdateSupportDisc={handleUpdateSupportDisc}
        onUpdateNoteCount={handleUpdateNoteCount}
        onAutoFillHarmonyNotes={handleAutoFillHarmonyNotes}
        onResetNotesToSupport={handleResetNotesToSupport}
      />

      {/* 3. Unified Live Preview & Export */}
      {hasContent && (
        <AdvancedBuildCardExport build={build} characters={characters} discs={discs} />
      )}

      {/* Modals */}
      {activePickerSlot && (
        <TrekkerPickerModal
          isOpen={!!activePickerSlot}
          slot={activePickerSlot}
          build={build}
          characters={characters}
          onClose={() => setActivePickerSlot(null)}
          onSelect={(charId) => handleSelectCharacter(activePickerSlot, charId)}
          onSwitchSlot={(slot) => setActivePickerSlot(slot)}
        />
      )}

      {activePotentialsSlot && (
        <PotentialsPickerModal
          isOpen={!!activePotentialsSlot}
          activeSlot={activePotentialsSlot}
          build={build}
          onClose={() => setActivePotentialsSlot(null)}
          onSwitchSlot={(slot) => setActivePotentialsSlot(slot)}
          onUpdateSlotPotentials={handleUpdateSlotPotentials}
          onSwapSlots={handleSwapSlots}
        />
      )}

      <PublishBuildModal
        isOpen={publishModalOpen}
        onClose={() => setPublishModalOpen(false)}
        build={build}
        characters={characters}
        discs={discs}
      />

      {activeDiscSlot && (
        <DiscPickerModal
          isOpen={!!activeDiscSlot}
          activeSlot={activeDiscSlot}
          build={build}
          discs={discs}
          onClose={() => setActiveDiscSlot(null)}
          onSelect={handleSelectDisc}
          onSwitchSlot={(slotRef) => setActiveDiscSlot(slotRef)}
        />
      )}
      </>)}
    </div>
  );
}
