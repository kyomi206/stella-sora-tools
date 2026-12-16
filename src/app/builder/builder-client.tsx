'use client';

import { useState } from 'react';
import { useBuilderDraft } from '@/components/builder/use-builder-draft';
import Link from 'next/link';
import { TeamBuild, SlotType, SelectedPotential, SSCharacter } from '@/types';
import charactersData from '@/data/characters.json';
import { TrekkerCard } from '@/components/builder/trekker-card';
import { TrekkerPickerModal } from '@/components/builder/trekker-picker-modal';
import { PotentialsPickerModal } from '@/components/builder/potentials-picker-modal';
import { BuildCardExport } from '@/components/builder/build-card-export';
import { PresetCodeBar } from '@/components/builder/preset-code-bar';
import { SavedPresetsControl } from '@/components/builder/saved-presets-drawer';
import { compressBuild } from '@/lib/utils';
import { unpackPresetCode } from '@/lib/preset-code';
import { MAX_PRESET_NAME_LENGTH, hasAnyBuildContent } from '@/lib/saved-presets';
import { RotateCcw, Edit3, ArrowRight } from 'lucide-react';

const INITIAL_BUILD: TeamBuild = {
  id: 'default',
  name: 'New Squad Build',
  createdAt: 0,
  slots: {
    vanguard: { characterId: null, potentials: [] },
    versatile: { characterId: null, potentials: [] },
    support: { characterId: null, potentials: [] },
  },
};

export function BuilderClient() {
  const { build, setBuild, requestImport, notices, revision } = useBuilderDraft('basic', INITIAL_BUILD);
  const hasContent = hasAnyBuildContent(build);
  const firstAssigned = (['vanguard', 'versatile', 'support'] as const).find((key) => build.slots[key].characterId);
  const characters = charactersData as Record<string, SSCharacter>;

  // Modal states
  const [activePickerSlot, setActivePickerSlot] = useState<SlotType | null>(null);
  const [activePotentialsSlot, setActivePotentialsSlot] = useState<SlotType | null>(null);
  const [draggedSlot, setDraggedSlot] = useState<SlotType | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<SlotType | null>(null);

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

  const handleUpdateSlotPotentials = (slot: SlotType, potentials: SelectedPotential[]) => {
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

  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const handleReset = () => {
    setBuild(INITIAL_BUILD);
    setShowResetConfirm(false);
  };

  const advancedHref = (() => {
    if (!firstAssigned) return '/builder/advanced';
    const encoded = compressBuild(build);
    return encoded ? `/builder/advanced?b=${encodeURIComponent(encoded)}` : '/builder/advanced';
  })();

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto px-4 py-6">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
        Preset Visualizer
      </h1>
      {notices}
      {/* Top Header with Squad Name Input */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="w-full sm:flex-1 sm:basis-56 min-w-0 flex items-center gap-2 max-w-xl group">
          <input
            type="text"
            value={build.name}
            onChange={(e) => setBuild((prev) => ({ ...prev, name: e.target.value }))}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text');
              const parsed = unpackPresetCode(pasted, characters);
              if (parsed) {
                e.preventDefault();
                requestImport({ slots: parsed });
              }
            }}
            placeholder="Squad Build Name…"
            aria-label="Squad build name"
            maxLength={MAX_PRESET_NAME_LENGTH}
            suppressHydrationWarning
            className="text-lg sm:text-xl font-semibold bg-transparent border-b border-transparent hover:border-border focus-visible:ring-2 focus-visible:ring-amber-400 text-slate-900 transition-colors py-0.5 px-1 rounded w-full truncate"
          />
          <Edit3 className="size-4.5 text-slate-600 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <SavedPresetsControl
            key={revision}
            mode="basic"
            buildId={build.id}
            buildName={build.name}
            slots={build.slots}
            characters={characters}
            onPresetSaved={(record) =>
              setBuild((prev) => ({ ...prev, id: record.id, name: record.name }))
            }
            onLoadPreset={({ id, name, data }) => requestImport({ ...data, savedId: id, name })}
          />

          <Link
            href={advancedHref}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-card hover:bg-surface-hover border border-border text-xs font-semibold text-slate-800 dark:text-white transition-colors shrink-0 press-feedback focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <span>Advanced Visualizer</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>

          {hasContent && (showResetConfirm ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-xs text-rose-600 hover:bg-rose-500/30 transition-colors shrink-0 cursor-pointer focus-visible:ring-1 focus-visible:ring-rose-400 font-semibold"
              >
                <span>Confirm Reset</span>
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-2.5 py-1.5 rounded-lg border border-border text-xs text-slate-600 hover:text-slate-900 transition-colors shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="ml-auto flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-slate-600 hover:text-rose-600 transition-colors shrink-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Reset Squad</span>
            </button>
          ))}
        </div>
      </div>

      {/* 3 Trekker Selection Area */}
      <div className="flex flex-col items-center gap-4 w-full">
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
              className="px-4 py-2 rounded-lg border border-border bg-surface-card celestial-card hover:bg-surface-elevated hover:border-border-hover text-xs sm:text-sm font-semibold text-slate-900 transition-colors flex items-center justify-center text-center cursor-pointer press-feedback focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <span>Change Trekker</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePotentialsSlot(firstAssigned)}
              className="px-4 py-2 rounded-lg border border-border bg-surface-card celestial-card hover:bg-surface-elevated hover:border-border-hover text-xs sm:text-sm font-semibold text-slate-900 transition-colors flex items-center justify-center text-center cursor-pointer press-feedback focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <span>Choose Potentials</span>
            </button>
          </div>
        )}
      </div>

      <PresetCodeBar
        key={revision}
        slots={build.slots}
        onLoadSlots={(slots) => requestImport({ slots })}
      />

      {/* Build Export & Live Preview */}
      {hasContent && <BuildCardExport build={build} characters={characters} />}

      {/* Trekker Picker Modal */}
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

      {/* Potentials Picker Modal */}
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
    </div>
  );
}
