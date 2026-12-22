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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
        Preset Visualizer
      </h1>
      {notices}
      {/* Top Header with Squad Name Input */}
      <section aria-label="Squad workspace" className="kit-panel grid min-w-0 gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-center lg:gap-8">
        <div className="flex min-w-0 flex-col items-start gap-3">
          <label htmlFor="squad-draft-name" className="text-xs font-semibold text-text-muted">Preset name</label>
        <div className="relative flex w-full min-w-0 max-w-md items-center group">
          <input
            id="squad-draft-name"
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
            className="kit-field w-full min-w-0 truncate py-2 pl-3 pr-9 text-base font-semibold sm:text-lg"
          />
          <Edit3 className="pointer-events-none absolute right-3 size-4 text-text-muted" aria-hidden="true" />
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
            className="kit-action kit-action-secondary text-xs"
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
              className="ml-auto flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-slate-600 hover:text-rose-600 transition-colors shrink-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-focus"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Reset Squad</span>
            </button>
          ))}
        </div>
      </div>

      {/* 3 Trekker Selection Area */}
        <div className="kit-well flex min-w-0 flex-col items-center gap-3 px-2.5 py-4 sm:px-4">
          <div className="flex w-full max-w-lg items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold text-text">Squad formation</h2>
            <span className="text-xs tabular-nums text-text-muted">{Object.values(build.slots).filter(slot => slot.characterId).length} / 3 assigned</span>
          </div>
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
              className="kit-action kit-action-secondary text-xs sm:text-sm"
            >
              <span>Change Trekker</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePotentialsSlot(firstAssigned)}
              className="kit-action kit-action-secondary text-xs sm:text-sm"
            >
              <span>Choose Potentials</span>
            </button>
          </div>
        )}
        </div>
      </section>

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
